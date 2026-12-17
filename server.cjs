// Static game server and ephemeral, room-based WebSocket relay.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { WebSocketServer, WebSocket } = require('ws');
const root = __dirname;
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.ttf':'font/ttf','.png':'image/png','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server = http.createServer((req,res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  let name;
  try { name = decodeURIComponent(pathname === '/' ? '/index.html' : pathname); } catch { res.writeHead(400); return res.end(); }
  const file = path.resolve(root, '.' + name);
  // Only game assets are public, never repository internals or server code.
  if (!file.startsWith(root + path.sep) || !(/^\/(index\.html|game\.js|multiplayer-config\.js|multiplayer-client\.js|styles\.css|favicon\.svg|fonts\/[^/]+|images\/[^/]+|audio\/[^/]+)$/.test(name))) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (err,data) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'X-Content-Type-Options':'nosniff'}); res.end(data);
  });
});
const wss = new WebSocketServer({ server, path: '/multiplayer', maxPayload: 1024 });
const rooms = new Map();
function cleanAvatar(data) {
  const bounds = {skin:5,hair:6,shirt:6,style:4,eyes:3,mouth:3,glasses:2};
  return Object.fromEntries(Object.entries(bounds).map(([key,max]) => [key, Number.isInteger(data?.[key]) && data[key] >= 0 && data[key] < max ? data[key] : 0]));
}
function send(ws, obj) { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj)); }
function broadcast(room, obj, except) { for (const peer of room) if (peer !== except) send(peer, obj); }
wss.on('connection', ws => {
  ws.id = crypto.randomUUID(); ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('message', data => {
    let msg; try { msg = JSON.parse(data.toString()); } catch { return; }
    if (!ws.room) {
      if (msg.type !== 'join' || typeof msg.track !== 'string' || !/^[a-z0-9_-]{1,32}$/i.test(msg.track)) return ws.close();
      if (msg.room !== undefined && (typeof msg.room !== 'string' || (msg.room !== '' && !/^[A-Z0-9]{6,10}$/.test(msg.room)))) return ws.close();
      const roomKey = msg.track.toLowerCase() + ':' + (msg.room || '');
      const room = rooms.get(roomKey) || new Set();
      if (room.size >= 16) return ws.close(1008, 'Sala cheia');
      rooms.set(roomKey, room); ws.room = room; ws.roomKey = roomKey; room.add(ws);
      for (const peer of room) if (peer !== ws && peer.state) send(ws, {type:'state', id:peer.id, ...peer.state});
      return;
    }
    const now = Date.now();
    if (msg.type === 'duel') {
      if (!['invite','accept','decline','start','result','cancel'].includes(msg.action) || typeof msg.target !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(msg.target) || typeof msg.duelId !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(msg.duelId)) return;
      ws.lastDuel ||= Object.create(null);
      if (now - (ws.lastDuel[msg.action] || 0) < 100) return;
      ws.lastDuel[msg.action] = now;
      const target = [...ws.room].find(peer => peer.id === msg.target);
      if (target) send(target, {type:'duel', id:ws.id, action:msg.action, duelId:msg.duelId, mode:msg.mode, startAt:msg.startAt, score:msg.score});
      return;
    }
    if (msg.type === 'chat') {
      if (now - (ws.lastChat || 0) < 900 || typeof msg.text !== 'string') return;
      const text = Array.from(msg.text.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim()).slice(0, 160).join('');
      if (!text) return;
      ws.lastChat = now;
      broadcast(ws.room, {type:'chat', id:ws.id, name:typeof msg.name === 'string' ? msg.name.slice(0, 40) : '', text}, ws);
      return;
    }
    if (msg.type !== 'state' || now - (ws.last || 0) < 45) return;
    const p = msg.p, q = msg.q;
    if (!Array.isArray(p) || p.length !== 3 || !p.every(n => Number.isFinite(n) && Math.abs(n) < 100000) || !Array.isArray(q) || q.length !== 4 || !q.every(n => Number.isFinite(n) && Math.abs(n) <= 1.01) || Math.abs(Math.hypot(...q) - 1) > .05) return;
    const v = Array.isArray(msg.v) && msg.v.length === 2 && msg.v.every(n => Number.isFinite(n) && Math.abs(n) <= 100) ? msg.v : [0, 0];
    const yaw = Number.isFinite(msg.yaw) && Math.abs(msg.yaw) < 100000 ? msg.yaw : 0;
    const steer = Number.isFinite(msg.steer) ? Math.max(-.8, Math.min(.8, msg.steer)) : 0;
    const lookYaw = Number.isFinite(msg.lookYaw) ? Math.max(-Math.PI, Math.min(Math.PI, msg.lookYaw)) : 0;
    const lookPitch = Number.isFinite(msg.lookPitch) ? Math.max(-.5, Math.min(.85, msg.lookPitch)) : 0;
    ws.last = now; ws.state = {p, q, v, yaw, steer, lookYaw, lookPitch, model:msg.model === 'gtr' ? 'gtr' : 'ae86', avatar:cleanAvatar(msg.avatar), collisions:msg.collisions !== false, secondPaint:typeof msg.secondPaint === 'string' ? msg.secondPaint.slice(0,32) : '', livery:typeof msg.livery === 'string' ? msg.livery.slice(0,16) : '', name: typeof msg.name === 'string' ? msg.name.slice(0, 40) : '', paint: typeof msg.paint === 'string' ? msg.paint.slice(0, 32) : '', lamps: msg.lamps === true, brake: msg.brake === true};
    broadcast(ws.room, {type:'state', id:ws.id, ...ws.state}, ws);
  });
  ws.on('close', () => { if (!ws.room) return; ws.room.delete(ws); broadcast(ws.room, {type:'leave', id:ws.id}); if (!ws.room.size) rooms.delete(ws.roomKey); });
});
const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 15000);
wss.on('close', () => clearInterval(heartbeat));
server.listen(Number(process.env.PORT) || 8000, '0.0.0.0', () => console.log('Touge Drift listening on port ' + (process.env.PORT || 8000)));

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { WebSocket } = require('ws');
const port = 18371;
const server = spawn(process.execPath, ['server.cjs'], {env: {...process.env, PORT: String(port)}, stdio: ['ignore', 'pipe', 'inherit']});
function open() { return new Promise((resolve,reject) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/multiplayer`); ws.once('open', () => resolve(ws)); ws.once('error', reject); }); }
function message(ws) { return new Promise((resolve,reject) => { const timer = setTimeout(() => reject(Error('message timeout')), 2000); ws.once('message', data => { clearTimeout(timer); resolve(JSON.parse(data)); }); }); }
(async () => {
  await new Promise((resolve,reject) => { server.stdout.once('data', resolve); server.once('exit', () => reject(Error('server exited'))); });
  const [a,b,c] = await Promise.all([open(),open(),open()]);
  a.send(JSON.stringify({type:'join', track:'akina'})); b.send(JSON.stringify({type:'join', track:'akina'})); c.send(JSON.stringify({type:'join', track:'city'}));
  await new Promise(resolve => setTimeout(resolve, 50));
  let otherRoomReceived = false; c.on('message', () => { otherRoomReceived = true; });
  const received = message(b);
  a.send(JSON.stringify({type:'state',model:'gtr',avatar:{skin:2,hair:999},p:[1,2,3],q:[0,0,0,1],v:[3,4],yaw:1.2,lamps:true,name:'Rin',paint:'#ff0011'}));
  const state = await received; assert.equal(state.type,'state'); assert.equal(state.model,'gtr'); assert.equal(state.avatar.skin,2); assert.equal(state.avatar.hair,0); assert.deepEqual(state.p,[1,2,3]); assert.equal(state.lamps,true); assert.deepEqual(state.v,[3,4]); assert.equal(state.yaw,1.2); assert.equal(state.name,'Rin'); assert.equal(state.paint,'#ff0011');
  const chatReceived = message(b);
  a.send(JSON.stringify({type:'chat',name:'Rin',text:'Ola pessoal!'}));
  const chat = await chatReceived; assert.equal(chat.type,'chat'); assert.equal(chat.name,'Rin'); assert.equal(chat.text,'Ola pessoal!');
  await new Promise(resolve => setTimeout(resolve, 100)); assert.equal(otherRoomReceived,false);
  const late = await open(); const snapshot = message(late); late.send(JSON.stringify({type:'join',track:'akina'})); assert.equal((await snapshot).id,state.id);
  const left = message(b); a.close(); assert.deepEqual(await left,{type:'leave',id:state.id});
  for (const ws of [b,c,late]) ws.close();
  console.log('multiplayer relay: ok');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.kill());

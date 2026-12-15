const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
let listener, subscribe, sent, removed = 0, disconnected = 0, topic;
const channel = {
  on(type, filter, callback) { assert.equal(type, 'broadcast'); assert.equal(filter.event, 'car'); listener = callback; return this; },
  subscribe(callback) { subscribe = callback; return this; },
  send(data) { sent = data; return Promise.resolve(); }
};
const client = {channel(name) {topic = name; return channel;}, removeChannel() {removed++; return Promise.resolve();}, realtime:{disconnect(){disconnected++;}}};
const source = fs.readFileSync('src/multiplayer-client.js', 'utf8').replace("import { createClient } from '@supabase/supabase-js';", 'const createClient = globalThis.fakeCreateClient;');
const window = {TOUGE_SUPABASE:{url:'https://example.test',anonKey:'public'}};
vm.runInNewContext(source, {window, crypto:webcrypto, WebSocket:{CONNECTING:0, OPEN:1, CLOSED:3}, fakeCreateClient:()=>client, Uint8Array, JSON, Array});
const socket = new window.TougeRealtime('akina');
assert.equal(topic,'touge-free-v1-akina');
let opened = 0, closed = 0, received;
socket.onopen = () => opened++; socket.onclose = () => closed++; socket.onmessage = event => received = JSON.parse(event.data);
subscribe('SUBSCRIBED'); assert.equal(opened,1);
socket.send(JSON.stringify({type:'join'})); assert.equal(sent,undefined);
socket.send(JSON.stringify({type:'state',p:[1,2,3]})); assert.equal(sent.payload.id,socket.id);
listener({payload:{type:'state',id:'peer',p:[4,5,6]}}); assert.equal(received.id,'peer');
listener({payload:{type:'state',id:socket.id}}); assert.equal(received.id,'peer');
listener({payload:{type:'state',id:'old-connection',owner:sent.payload.owner}}); assert.equal(received.id,'peer');
listener({payload:{type:'state',id:'new-peer',owner:'other-page'}}); assert.equal(received.id,'new-peer');
socket.send(JSON.stringify({type:'chat',text:'oi'})); assert.equal(sent.payload.type,'chat'); assert.equal(sent.payload.text,'oi');
socket.send(JSON.stringify({type:'duel',action:'invite',target:'peer',duelId:'abc'})); assert.equal(sent.payload.type,'duel');
listener({payload:{type:'duel',id:'peer',target:'another'}}); assert.equal(received.id,'new-peer');
listener({payload:{type:'duel',id:'peer',target:socket.id}}); assert.equal(received.type,'duel');
const privateSocket = new window.TougeRealtime('akina','ABCD23'); assert.equal(topic,'touge-free-v1-akina-room-ABCD23'); privateSocket.close();
socket.close(); socket.close(); assert.equal(closed,1); assert.equal(removed,2); assert.equal(disconnected,2);
console.log('realtime adapter: ok');

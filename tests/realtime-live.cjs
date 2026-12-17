// Integration against the configured public Realtime service, with two isolated
// page contexts and an ephemeral topic. No profile or persistent data is written.
const {createClient} = require('@supabase/supabase-js');
const {webcrypto} = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const configWindow = {};
vm.runInNewContext(fs.readFileSync('multiplayer-config.js','utf8'), {window:configWindow});
const source = fs.readFileSync('src/multiplayer-client.js','utf8').replace("import { createClient } from '@supabase/supabase-js';", 'const createClient = globalThis.fakeCreateClient;');
function context() {
  const window = {TOUGE_SUPABASE:configWindow.TOUGE_SUPABASE};
  vm.runInNewContext(source, {window, crypto:webcrypto, WebSocket:globalThis.WebSocket, fakeCreateClient:createClient, Uint8Array, JSON, Array});
  return window;
}
function waitOpen(socket) {
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Realtime subscription timeout')),20000);
    socket.onopen=()=>{clearTimeout(timeout);resolve()};
    socket.onclose=()=>{clearTimeout(timeout);reject(Error('Realtime connection closed'))};
  });
}
function waitMessage(socket, type) {
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error(`Realtime ${type} timeout`)),12000);
    socket.onmessage=event=>{const message=JSON.parse(event.data);if(message.type===type){clearTimeout(timeout);resolve(message)}};
  });
}
(async()=>{
  const room=webcrypto.randomUUID().replaceAll('-','').slice(0,8).toUpperCase();
  const a=new (context().TougeRealtime)('akina',room), b=new (context().TougeRealtime)('akina',room);
  try {
    await Promise.all([waitOpen(a),waitOpen(b)]);
    let received=waitMessage(b,'state'); a.send(JSON.stringify({type:'state',model:'gtr',p:[1,2,3],q:[0,0,0,1]}));
    let msg=await received; assert.equal(msg.id,a.id); assert.equal(msg.model,'gtr');
    received=waitMessage(a,'chat'); b.send(JSON.stringify({type:'chat',text:'teste'}));
    msg=await received; assert.equal(msg.id,b.id); assert.equal(msg.text,'teste');
    received=waitMessage(b,'duel'); a.send(JSON.stringify({type:'duel',action:'invite',target:b.id,duelId:'test',mode:'sprint'}));
    msg=await received; assert.equal(msg.target,b.id); assert.equal(msg.action,'invite');
    const config=configWindow.TOUGE_SUPABASE, headers={'Content-Type':'application/json',apikey:config.anonKey,Authorization:`Bearer ${config.anonKey}`};
    const list=await fetch(`${config.url}/rest/v1/rpc/touge_list_records`,{method:'POST',headers,body:JSON.stringify({p_offset:0})});
    assert.equal(list.ok,true,`ranking query returned ${list.status}`); assert.ok(Array.isArray(await list.json()));
    const invalid=await fetch(`${config.url}/rest/v1/rpc/touge_submit_record`,{method:'POST',headers,body:JSON.stringify({p_player_id:webcrypto.randomUUID(),p_secret:'invalid',p_name:'Teste',p_score:-1})});
    assert.equal(invalid.ok,false,'invalid ranking submissions must be rejected');
    const trackList=await fetch(`${config.url}/rest/v1/rpc/touge_list_track_records`,{method:'POST',headers,body:JSON.stringify({p_track:'akina',p_offset:0})});
    assert.equal(trackList.ok,true,`track ranking query returned ${trackList.status}`); assert.ok(Array.isArray(await trackList.json()));
    const badRun=await fetch(`${config.url}/rest/v1/rpc/touge_start_track_run`,{method:'POST',headers,body:JSON.stringify({p_player_id:webcrypto.randomUUID(),p_secret:'bad',p_track:'akina'})});
    assert.equal(badRun.ok,false,'invalid run identity must be rejected');
    const fakeFinish=await fetch(`${config.url}/rest/v1/rpc/touge_finish_track_run`,{method:'POST',headers,body:JSON.stringify({p_run_id:webcrypto.randomUUID(),p_player_id:webcrypto.randomUUID(),p_secret:'a'.repeat(64),p_name:'Teste',p_score:100})});
    assert.equal(fakeFinish.ok,false,'a nonexistent run cannot post a track score');
    console.log('live Supabase Realtime and ranking API: ok');
  } finally { a.close(); b.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});

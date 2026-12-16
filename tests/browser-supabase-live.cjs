// Two actual Chromium contexts with the production Supabase adapter.
const {chromium}=require('playwright-core');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const fs=require('node:fs');
let browser;
(async()=>{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const room=randomBytes(4).toString('hex').toUpperCase(), contexts=[], errors=[];
  async function player(name, model, x) {
    const context=await browser.newContext();contexts.push(context); const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/game.js',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync('game.js','utf8')+'\nwindow.__liveTest={FreeRoamPeers,ni,RS};'}));
    await page.addInitScript(()=>{localStorage.setItem('touge-mode-chosen-v1','yes');localStorage.setItem('touge-settings',JSON.stringify({pilotName:'Teste',sound:false}));});
    await page.goto(process.env.BASE_URL||'http://127.0.0.1:8000/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__liveTest && window.TougeRealtime);
    await page.evaluate(({name,model,x,room})=>{
      document.getElementById('root')?.remove();const {FreeRoamPeers,ni,RS}=window.__liveTest;
      const host=document.createElement('div');document.body.appendChild(host);const group=new ni();group.position.set(x,0,0);
      const engine={host,scene:new RS(),activeTrackId:'akina',car:{group},settings:{pilotName:name,selectedCar:model,avatar:{skin:3,hair:2},paint:'panda'},controls:{},night:false,x,y:0,z:0,yaw:0,vx:0,vz:0,collisionCooldown:0,audio:{impact(){}}};
      const peers=new FreeRoamPeers(engine);peers.changeRoom(room);window.__peers=peers;window.__engine=engine;window.__timer=setInterval(()=>peers.update(performance.now(),.1),100);
    },{name,model,x,room});
    return page;
  }
  try {
    const a=await player('PilotoA','gtr',0),b=await player('PilotoB','ae86',12);
    await Promise.all([a.waitForFunction(()=>window.__peers.peers.size===1,null,{timeout:40000}),b.waitForFunction(()=>window.__peers.peers.size===1,null,{timeout:40000})]);
    assert.equal(await b.evaluate(()=>[...window.__peers.peers.values()][0].model),'gtr');
    assert.equal(await a.evaluate(()=>[...window.__peers.peers.values()][0].model),'ae86');
    const receivedAvatar=await b.evaluate(()=>JSON.parse([...window.__peers.peers.values()][0].avatarKey));
    assert.equal(receivedAvatar.skin,3);assert.equal(receivedAvatar.hair,2);
    await a.evaluate(()=>window.__peers.socket.send(JSON.stringify({type:'chat',name:'PilotoA',text:'Teste privado'})));
    await b.waitForFunction(()=>document.querySelector('.online-chat-log')?.textContent.includes('Teste privado'),null,{timeout:20000});
    await a.evaluate(()=>window.__peers.inviteDuel([...window.__peers.peers.keys()][0],'sprint'));
    await b.waitForFunction(()=>window.__peers.duel?.phase==='incoming',null,{timeout:20000});
    await b.evaluate(()=>window.__peers.acceptDuel());
    await Promise.all([a.waitForFunction(()=>window.__peers.duel?.phase==='running',null,{timeout:20000}),b.waitForFunction(()=>window.__peers.duel?.phase==='running',null,{timeout:20000})]);
    assert.deepEqual(errors,[]);console.log('live browser multiplayer: models, portraits, chat and duel invitation ok');
    for(const context of contexts) await context.close();
  } finally { await browser.close(); }
})().catch(async error=>{console.error(error);process.exitCode=1;if(browser)await browser.close()});

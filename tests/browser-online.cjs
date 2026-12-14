// Integration test: two real browser contexts over the local WebSocket relay.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const contexts = [];
  try {
    const url = process.env.BASE_URL || 'http://127.0.0.1:8000/';
    const errors = [];
    async function player(name, x) {
      const context = await browser.newContext(); contexts.push(context);
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/game.js', route => route.fulfill({contentType:'text/javascript',body:fs.readFileSync('game.js','utf8')+'\nwindow.__onlineTest={FreeRoamPeers,ni,RS};'}));
      await page.addInitScript(ws => { window.TOUGE_MULTIPLAYER_URL=ws; }, new URL('/multiplayer',url).href.replace(/^http/,'ws'));
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__onlineTest);
      await page.evaluate(()=>document.getElementById('root').remove());
      await page.evaluate(({name,x})=>{
        const {FreeRoamPeers,ni,RS}=window.__onlineTest, host=document.createElement('div'); host.id='test-online-host'; document.body.appendChild(host);
        const group=new ni(); group.position.set(x,0,0);
        const engine={host,scene:new RS(),activeTrackId:'akina',car:{group},settings:{pilotName:name,paint:'panda'},controls:{},night:false,x,y:0,z:0,yaw:0,vx:0,vz:0,collisionCooldown:0,audio:{impact(){}}};
        const peers=new FreeRoamPeers(engine); window.__peers=peers; window.__engine=engine;
        window.__timer=setInterval(()=>peers.update(performance.now(),.2),200);
      },{name,x});
      return page;
    }
    const a=await player('Takumi',0), b=await player('Rin',10);
    await Promise.all([a.waitForFunction(()=>window.__peers.peers.size===1,{timeout:30000}),b.waitForFunction(()=>window.__peers.peers.size===1,{timeout:30000})]);
    assert.equal(await a.evaluate(()=>[...window.__peers.peers.values()][0].name),'Rin');
    assert.equal(await b.evaluate(()=>[...window.__peers.peers.values()][0].name),'Takumi');
    const remote = await a.evaluate(()=>{const peer=[...window.__peers.peers.values()][0]; return {height:peer.label.sprite.position.y,opacity:peer.car.body.opacity,transparent:peer.car.body.transparent};});
    assert.equal(remote.height,3.25); assert.ok(remote.transparent && remote.opacity < 1);
    await a.locator('#test-online-host input').fill('Olá, Rin!');
    await a.locator('#test-online-host button').click();
    await b.waitForFunction(()=>document.querySelector('#test-online-host .online-chat-log')?.textContent.includes('Olá, Rin!'));
    assert.match(await b.locator('#test-online-host .online-chat-log').innerText(),/Takumi: Olá, Rin!/);
    await a.evaluate(()=>{const p=[...window.__peers.peers.values()][0]; p.position.set(1.5,0,0); p.collisionArmed=true; p.seen=performance.now(); window.__engine.vx=8; window.__peers.resolveCollisions();});
    assert.ok(await a.evaluate(()=>window.__engine.x < 0 && window.__engine.vx < 8));
    assert.deepEqual(errors,[]);
    console.log('two browser multiplayer: ok');
  } finally { for (const c of contexts) await c.close(); await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

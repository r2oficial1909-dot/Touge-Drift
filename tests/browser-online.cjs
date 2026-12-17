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
      await page.route('**/game.js', route => route.fulfill({contentType:'text/javascript',body:fs.readFileSync('game.js','utf8')+'\nwindow.__onlineTest={FreeRoamPeers,CityCrowd,ni,RS,M0,hM,Engine:_D};'}));
      await page.addInitScript(ws => { window.TOUGE_MULTIPLAYER_URL=ws; }, new URL('/multiplayer',url).href.replace(/^http/,'ws'));
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.__onlineTest);
      await page.evaluate(()=>document.getElementById('root').remove());
      await page.evaluate(({name,x})=>{
        const {FreeRoamPeers,ni,RS}=window.__onlineTest, host=document.createElement('div'); host.id='test-online-host'; document.body.appendChild(host);
        const canvas=document.createElement('canvas'); canvas.width=400; canvas.height=200; canvas.id='test-game-canvas'; host.appendChild(canvas);
        const group=new ni(); group.position.set(x,0,0);
        const engine={host,renderer:{domElement:canvas},scene:new RS(),activeTrackId:'akina',car:{group},settings:{pilotName:name,paint:name==='Rin'?'#e22a33':'panda',secondPaint:'#117733',livery:'drift'},controls:{},night:false,x,y:0,z:0,yaw:0,vx:0,vz:0,collisionCooldown:0,audio:{impact(){}}};
        const peers=new FreeRoamPeers(engine); window.__peers=peers; window.__engine=engine;
        window.__timer=setInterval(()=>peers.update(performance.now(),.2),200);
      },{name,x});
      return page;
    }
    const a=await player('Takumi',0), b=await player('Rin',10);
    await Promise.all([a.waitForFunction(()=>window.__peers.peers.size===1,{timeout:30000}),b.waitForFunction(()=>window.__peers.peers.size===1,{timeout:30000})]);
    assert.equal(await a.evaluate(()=>[...window.__peers.peers.values()][0].name),'Rin');
    assert.equal(await b.evaluate(()=>[...window.__peers.peers.values()][0].name),'Takumi');
    assert.deepEqual(await a.evaluate(()=>window.__peers.markers().map(p=>({name:p.name,x:p.x,z:p.z}))),[{name:'Rin',x:10,z:0}]);
    const city = await a.evaluate(()=>{
      const {CityCrowd,RS,M0,hM,Engine}=window.__onlineTest;
      M0('city'); const scene=new RS(), crowd=new CityCrowd(scene,'low'); crowd.update(.2,'Rin');
      const marker=hM({x:0,z:0,players:[{id:'other',name:'Rin',x:10,z:0}],trackId:'city'});
      const result={count:crowd.count,sign:crowd.signName,attached:scene.children.includes(crowd.group),hasMarker:JSON.stringify(marker).includes('player-marker')};
      crowd.dispose(); result.removed=!scene.children.includes(crowd.group);
      const tune={engine:2,turbo:1,exhaust:2};
      const e={mode:'free',dynamics:{setUpgrades(value){this.value=value}}}; Engine.prototype.setUpgrades.call(e,tune);
      result.freeTurbo=e.dynamics.value.turbo; result.freeExhaust=e.exhaustStage;
      e.mode='campaign'; Engine.prototype.setUpgrades.call(e,tune); result.campaignTurbo=e.dynamics.value.turbo;
      return result;
    });
    assert.deepEqual(city,{count:16,sign:'RIN',attached:true,hasMarker:true,removed:true,freeTurbo:1,freeExhaust:2,campaignTurbo:1});
    await b.evaluate(()=>{window.__engine.settings.camera='cockpit'; window.__engine.cameraOrbitYaw=.4; window.__engine.cockpitDriftLook=0; window.__engine.cameraOrbitPitch=.2;});
    await a.waitForFunction(()=>{const head=[...window.__peers.peers.values()][0]?.car.cabin.driverHead; return head && Math.abs(head.rotation.y+.4)<.001 && Math.abs(head.rotation.x-.2)<.001});
    const remote = await a.evaluate(()=>{const peer=[...window.__peers.peers.values()][0]; return {height:peer.label.sprite.position.y,opacity:peer.car.body.opacity,transparent:peer.car.body.transparent,paint:peer.car.body.color.getHexString(),helmet:peer.car.cabin.helmetMaterial.color.getHexString(),livery:peer.car.decalGroup.visible};});
    assert.equal(remote.height,3.25); assert.ok(remote.transparent && remote.opacity < 1); assert.equal(remote.paint,'e22a33'); assert.equal(remote.helmet,'e22a33'); assert.equal(remote.livery,true);
    await b.evaluate(()=>{window.__engine.settings.selectedCar='gtr'});
    await a.waitForFunction(()=>[...window.__peers.peers.values()][0]?.car.group.userData.vehicleId==='gtr');
    const remoteGtr=await a.evaluate(()=>{const p=[...window.__peers.peers.values()][0],lights=p.car.model.getObjectByName('GTR lanternas circulares');return {id:p.model,lights:lights.children.filter(n=>n.name==='GTR circular taillight').length,opacity:p.car.body.opacity}});
    assert.deepEqual(remoteGtr,{id:'gtr',lights:4,opacity:.78});
    const input = a.locator('#test-online-host .online-chat input'), canvas = a.locator('#test-game-canvas');
    await input.fill('Mensagem parcial');
    assert.equal(await input.evaluate(el=>document.activeElement===el),true);
    await canvas.click({position:{x:30,y:30}});
    assert.equal(await canvas.evaluate(el=>document.activeElement===el),true);
    assert.equal(await input.inputValue(),'Mensagem parcial');
    await input.fill('Olá, Rin!');
    await input.press('Enter');
    assert.equal(await canvas.evaluate(el=>document.activeElement===el),true);
    assert.equal(await input.inputValue(),'');
    await a.evaluate(()=>{window.__lastDrivingKey=''; window.addEventListener('keydown',e=>window.__lastDrivingKey=e.code,{once:true});});
    await a.keyboard.press('w');
    assert.equal(await a.evaluate(()=>window.__lastDrivingKey),'KeyW');
    await b.waitForFunction(()=>document.querySelector('#test-online-host .online-chat-log')?.textContent.includes('Olá, Rin!'));
    assert.match(await b.locator('#test-online-host .online-chat-log').innerText(),/Takumi: Olá, Rin!/);
    await a.waitForTimeout(1100);
    await input.fill('Até logo!');
    await a.locator('#test-online-host .online-chat button').click();
    assert.equal(await canvas.evaluate(el=>document.activeElement===el),true);
    await b.waitForFunction(()=>document.querySelector('#test-online-host .online-chat-log')?.textContent.includes('Até logo!'));
    await a.evaluate(()=>{const p=[...window.__peers.peers.values()][0]; p.position.set(1.5,0,0); p.collisionArmed=true; p.seen=performance.now(); window.__engine.vx=8; window.__peers.resolveCollisions();});
    assert.ok(await a.evaluate(()=>window.__engine.x < 0 && window.__engine.vx < 8));
    // Switching to a private code separates both cars and chat from the public room.
    await a.evaluate(()=>window.__peers.changeRoom('TESTROOM'));
    await b.waitForFunction(()=>window.__peers.peers.size===0);
    await b.evaluate(()=>window.__peers.changeRoom('TESTROOM'));
    await Promise.all([a.waitForFunction(()=>window.__peers.peers.size===1),b.waitForFunction(()=>window.__peers.peers.size===1)]);
    const c=await player('Public',20);
    await c.waitForTimeout(1200); assert.equal(await c.evaluate(()=>window.__peers.peers.size),0);
    assert.equal(await a.evaluate(()=>window.__peers.peers.size),1);
    await a.evaluate(()=>window.__peers.socket.send(JSON.stringify({type:'chat',name:'Takumi',text:'Somente privada'})));
    await b.waitForFunction(()=>document.querySelector('.online-chat-log').textContent.includes('Somente privada'));
    await c.waitForTimeout(500); assert.doesNotMatch(await c.locator('.online-chat-log').textContent(),/Somente privada/);
    // Invite, accept, alternate roles and exchange results over the relay.
    await a.evaluate(()=>window.__peers.inviteDuel([...window.__peers.peers.keys()][0],'sprint'));
    await b.waitForFunction(()=>window.__peers.duel?.phase==='incoming');
    await b.evaluate(()=>window.__peers.acceptDuel());
    await Promise.all([a.waitForFunction(()=>window.__peers.duel?.phase==='running'),b.waitForFunction(()=>window.__peers.duel?.phase==='running')]);
    for (const page of [a,b]) await page.evaluate(()=>{window.__engine.stats={drifting:true,speed:80,driftAngle:40}; window.__peers.duel.startAt=Date.now()-1000; window.__peers.updateDuel(.1);});
    assert.match(await a.locator('.online-duel-message').textContent(),/LÍDER/);
    assert.match(await b.locator('.online-duel-message').textContent(),/PERSEGUIDOR/);
    for (const page of [a,b]) await page.evaluate(()=>{window.__peers.duel.startAt=Date.now()-16000; window.__peers.updateDuel(.1);});
    assert.match(await a.locator('.online-duel-message').textContent(),/PERSEGUIDOR/);
    assert.match(await b.locator('.online-duel-message').textContent(),/LÍDER/);
    for (const page of [a,b]) await page.evaluate(()=>{window.__peers.duel.startAt=Date.now()-31000; window.__peers.updateDuel(.1);});
    await Promise.all([a.waitForFunction(()=>window.__peers.duel?.remoteScore!==undefined),b.waitForFunction(()=>window.__peers.duel?.remoteScore!==undefined)]);
    await a.waitForFunction(()=>document.querySelector('.online-duel-message').textContent.includes('Resultado:'));
    await b.evaluate(()=>window.__peers.changeRoom(''));
    await a.waitForFunction(()=>window.__peers.duel===null);
    assert.deepEqual(errors,[]);
    console.log('two browser multiplayer: ok');
  } finally { for (const c of contexts) await c.close(); await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const fs=require('node:fs');
let browser;
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/game.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('game.js','utf8').replace('v.current = j, E(!0)','v.current = window.__testEngine = j, E(!0)')+'\nwindow.__cityRoads=()=>[dirtRoad,...extraDirtRoads];window.__connector=()=>interchangeRoad;'}));
 await page.addInitScript(()=>{localStorage.setItem('touge-mode-chosen-v1','yes');localStorage.setItem('touge-settings',JSON.stringify({pilotName:'Takumi',sound:false,quality:'low',track:'city',camera:'chase'}));});
 await page.goto(process.env.BASE_URL||'http://127.0.0.1:8014/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'INICIAR MODO LIVRE'}).click();
 await page.waitForFunction(()=>window.__testEngine?.world?.group?.name==='Bay City',null,{timeout:120000});
 const city=await page.evaluate(()=>{
   const e=window.__testEngine,roads=window.__cityRoads(), meshes=[];
   e.scene.traverse(n=>{if(n.name.startsWith('Avenida alternativa ')) meshes.push(n.geometry.index.count)});
   const point=roads[0][64]; e.x=point.x; e.z=point.z; e.vx=e.vz=0;
   const before={x:e.x,z:e.z}; e.resolveGuardrail(1,0,100);
   return {routes:roads.length,meshes,stayed:Math.hypot(e.x-before.x,e.z-before.z),terrain:e.world.group.getObjectByName('Terreno cidade').geometry.attributes.position.count};
 });
 assert.equal(city.routes,7);assert.equal(city.meshes.length,7);assert.ok(city.meshes.every(n=>n>0));assert.ok(city.stayed<.01,JSON.stringify(city));assert.equal(city.terrain,121*121);
 // C cycles through all four views, and top-down looks at the car from above.
 for (const expected of ['close','cockpit','top','chase']) {
   await page.keyboard.press('c');
   await page.waitForFunction(value=>window.__testEngine.settings.camera===value,expected);
   if(expected==='top') {
     const view=await page.evaluate(()=>{const e=window.__testEngine;e.updateCamera(.1,true);return {height:e.camera.position.y-e.y,dx:e.camera.position.x-e.x,dz:e.camera.position.z-e.z}});
     assert.ok(view.height>20 && Math.abs(view.dx)<.01 && Math.abs(view.dz)<.01,JSON.stringify(view));
   }
 }
 // Drive the end of the signposted connector: the other region loads and
 // the car arrives facing inward on its connector rather than at the menu spawn.
 await page.evaluate(()=>{const e=window.__testEngine,road=window.__connector(),p=road[99],end=road[100],prev=road[98],dx=end.x-prev.x,dz=end.z-prev.z,len=Math.hypot(dx,dz);e.setPaused(true);e.multiplayer.changeRoom('ABC123');e.x=p.x;e.z=p.z;e.y=p.y;e.vx=dx/len*8;e.vz=dz/len*8;e.updatePhysics(0,false);});
 await page.waitForFunction(()=>window.__testEngine.activeTrackId==='akina' && window.__testEngine.pendingRegion===null,null,{timeout:120000});
 const arrival=await page.evaluate(()=>{const e=window.__testEngine,p=window.__connector()[92];return {x:e.x,z:e.z,px:p.x,pz:p.z,room:e.multiplayer.room,track:JSON.parse(localStorage.getItem('touge-settings')).track,sign:!!e.world.group.getObjectByName('Placa de ligação entre regiões')}});
 assert.ok(Math.hypot(arrival.x-arrival.px,arrival.z-arrival.pz)<3,JSON.stringify(arrival));
 assert.equal(arrival.room,'ABC123');assert.equal(arrival.track,'akina');assert.ok(arrival.sign);
 const quality=await page.evaluate(()=>{
   const e=window.__testEngine, before={x:e.x,y:e.y,z:e.z}, low=e.world.group.getObjectByName('Terreno Akina').geometry.attributes.position.count;
   e.setSettings({...e.settings,quality:'high'}); const high=e.world.group.getObjectByName('Terreno Akina').geometry.attributes.position.count;
   const after={x:e.x,y:e.y,z:e.z};e.setSettings({...e.settings,quality:'low'});
   let trees=0;e.world.group.traverse(n=>{if(n.isInstancedMesh && n.geometry.type==='ConeGeometry' && n.count>=1000)trees++});
   return {low,high,before,after,trees};
 });
 assert.equal(quality.low,181*181);assert.equal(quality.high,quality.low);assert.deepEqual(quality.before,quality.after);assert.ok(quality.trees>=3,JSON.stringify(quality));
 await page.evaluate(()=>{const e=window.__testEngine,road=window.__connector(),p=road[99],end=road[100],prev=road[98],dx=end.x-prev.x,dz=end.z-prev.z,len=Math.hypot(dx,dz);e.x=p.x;e.z=p.z;e.y=p.y;e.vx=dx/len*8;e.vz=dz/len*8;e.updatePhysics(0,false);});
 await page.waitForFunction(()=>window.__testEngine.activeTrackId==='city' && window.__testEngine.pendingRegion===null,null,{timeout:120000});
 const returned=await page.evaluate(()=>{const e=window.__testEngine,p=window.__connector()[92];return {distance:Math.hypot(e.x-p.x,e.z-p.z),room:e.multiplayer.room}});
 assert.ok(returned.distance<3);assert.equal(returned.room,'ABC123');
 assert.deepEqual(errors,[]);console.log('city branches, performance terrain, four cameras and region transition: ok');
 await browser.close();
})().catch(async e=>{console.error(e);process.exitCode=1;if(browser) await browser.close()});

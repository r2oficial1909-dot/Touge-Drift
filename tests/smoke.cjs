const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  // Expose internals to the test only, without shipping a debug global.
  await page.route('**/game.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: fs.readFileSync('game.js', 'utf8') + '\nwindow.__test = {RM, ag, dy, kl, Ra, HEADLIGHT_COLORS, FLAME_COLORS, FlameSystem: mD, SparkSystem, Engine: _D, Dynamics: TM, weatherGrip, applyWaterResistance, dirtContact, Xi, co, S0, stepVehicleGravity, menuMusic, applyMechanicalUpgrades, getNormals: () => Zn, getDirt: () => dirtRoad}; const testOriginalRM = RM; RM = (...args) => {const car = testOriginalRM(...args); window.__lastCar = car; return car}; const testLookAt = Wi.prototype.lookAt; Wi.prototype.lookAt = function(...args) {if (document.querySelector(".workshop-visual canvas")) window.__workshopCamera = this; return testLookAt.apply(this,args)};'
  }));
  // Avoid an OS-native picker blocking automation while still verifying the user gesture opens it.
  await page.addInitScript(() => { window.__pickerOpens=0; HTMLInputElement.prototype.showPicker=function(){ if(this.type==='color') window.__pickerOpens++; }; });
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8000/', { waitUntil: 'networkidle' });
  const welcome = page.getByRole('dialog', {name: 'Sua pista começa aqui.'});
  assert.ok(await welcome.isVisible());
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement.textContent.includes('MODO DESKTOP')), true);
  await welcome.getByRole('button', {name:/MODO DESKTOP/}).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).mobile === false);
  const nameDialog = page.getByRole('dialog', {name:'Como podemos chamar você?'});
  assert.ok(await nameDialog.isVisible());
  await nameDialog.getByLabel('Nome do piloto').fill('A');
  assert.ok(await nameDialog.getByRole('button', {name:'CONTINUAR'}).isDisabled());
  await nameDialog.getByLabel('Nome do piloto').fill('Takumi');
  await nameDialog.getByRole('button', {name:'CONTINUAR'}).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).pilotName === 'Takumi');
  await page.evaluate(() => localStorage.setItem('touge-career-v1', JSON.stringify({balance:100000,earned:100000})));
  await page.reload({waitUntil: 'networkidle'});
  assert.equal(await welcome.count(), 0);
  await page.getByRole('button', {name: 'Concessionária'}).click();
  assert.ok(await page.getByRole('dialog', {name:'EM BREVE'}).isVisible());
  await page.waitForFunction(() => window.__test.menuMusic.timer !== null && window.__test.menuMusic.menu);
  await page.waitForFunction(() => window.__test.menuMusic.context.state === 'running');
  const menuAudio = await page.evaluate(async () => {
    const music = window.__test.menuMusic, volume = music.volume * 100;
    music.configure(true, true, 20);
    await new Promise(resolve => setTimeout(resolve, 800));
    const quieter = music.master.gain.value;
    music.configure(true, false, 20);
    await new Promise(resolve => setTimeout(resolve, 80));
    const muted = music.timer === null && music.context.state === 'suspended';
    music.configure(true, true, volume);
    return {quieter, muted};
  });
  assert.ok(menuAudio.quieter > 0 && menuAudio.quieter < .08 && menuAudio.muted, JSON.stringify(menuAudio));
  await page.getByRole('button', {name:'VOLTAR AO MENU'}).click();
  await page.getByRole('button', {name:'Configurações'}).click();
  await page.getByLabel('Nome do piloto').fill('Rin');
  await page.getByRole('button', {name:'SALVAR', exact:true}).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).pilotName === 'Rin');
  await page.getByLabel('Clima').selectOption('snow');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).weather === 'snow');
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('button', {name:'Configurações'}).click();
  assert.equal(await page.getByLabel('Clima').inputValue(), 'snow');
  await page.getByLabel('Clima').selectOption('clear');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).weather === 'clear');
  await page.getByRole('dialog', {name:'DO SEU JEITO.'}).getByRole('button', {name:'Fechar'}).click();
  await page.getByRole('button', { name: 'Garagem', exact: true }).click();
  assert.equal(await page.getByRole('button', {name: 'Pintura Azul horizonte'}).count(), 0);
  assert.equal(await page.getByRole('button', {name: 'Testar suspensão'}).count(), 0);
  assert.ok(await page.getByRole('dialog', {name:'UMA LENDA SUA'}).isVisible());
  await page.locator('.garage-preview canvas').waitFor({state:'visible'});
  await page.waitForFunction(() => window.__lastCar?.lampProgress === 0);
  assert.ok(await page.evaluate(() => window.__lastCar.popupPods.every(p => !p.lens.visible && !p.housing.visible) && window.__lastCar.headlight.emissiveIntensity === 0));
  await page.getByRole('button', {name:'UPGRADES E CUST', exact:true}).click();
  assert.ok(await page.getByRole('dialog', {name:'UPGRADES E CUST'}).isVisible());
  await page.waitForFunction(() => window.__lastCar?.hood.rotation.x > .5, {timeout:30000});
  assert.ok(await page.locator('.workshop-visual canvas').isVisible());
  assert.equal(await page.locator('.workshop-visual').getAttribute('data-focus'), 'engine');
  assert.equal(await page.evaluate(() => window.__lastCar.engine2jz.group.name), 'Motor 2JZ seis cilindros');
  assert.equal(await page.evaluate(() => window.__lastCar.engine2jz.group.visible), true);
  await page.getByRole('button', {name:'Selecionar Turbo'}).click();
  await page.waitForFunction(() => window.__workshopCamera?.position.x > 1.35 && window.__workshopCamera.position.x < 1.75 && window.__workshopCamera.position.z > -2.7 && window.__workshopCamera.position.z < -2.3);
  assert.equal(await page.evaluate(() => window.__lastCar.lampBrightness), 0);
  assert.match(await page.locator('.workshop-preview-caption').innerText(), /NÃO INSTALADO/);
  assert.equal(await page.evaluate(() => window.__lastCar.engine2jz.variants.turbo[1].visible), false);
  await page.getByRole('button', {name:/Comprar Turbo nível 1/}).click();
  await page.getByRole('button', {name:/Confirmar Turbo nível 1/}).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('touge-career-v1')).upgrades.turbo === 1 && window.__lastCar.engine2jz.variants.turbo[1].visible);
  await page.getByRole('button', {name:'Selecionar Entrada de ar'}).click();
  await page.waitForFunction(() => window.__workshopCamera?.position.x < -1.3 && window.__workshopCamera.position.z > -2.7);
  for (let stage=1;stage<=3;stage++) {
    await page.getByRole('button', {name:new RegExp(`Comprar Entrada de ar nível ${stage}`)}).click();
    await page.getByRole('button', {name:new RegExp(`Confirmar Entrada de ar nível ${stage}`)}).click();
    await page.waitForFunction(n => window.__lastCar.engine2jz.variants.intake[n].visible,stage);
  }
  if (process.env.SCREENSHOT_DIR) { fs.mkdirSync(process.env.SCREENSHOT_DIR, {recursive:true}); await page.screenshot({path:process.env.SCREENSHOT_DIR+'/workshop-engine.png'}); }
  await page.getByRole('button', {name:'Selecionar Pistões'}).click();
  await page.waitForFunction(() => window.__lastCar.engine2jz.parts.pistons.visible && window.__lastCar.engine2jz.parts.internals.visible);
  await page.getByRole('button', {name:'Selecionar Escapamento'}).click();
  await page.waitForFunction(() => window.__lastCar.hood.rotation.x < .1 && window.__lastCar.exhaustHighlight.visible, {timeout:30000});
  assert.match(await page.locator('.workshop-preview-caption').innerText(), /TRASEIRA/);
  await page.waitForFunction(() => !window.__lastCar.engine2jz.group.visible, null, {timeout:30000});
  await page.getByRole('button', {name:'Selecionar Pneus'}).click();
  await page.waitForFunction(() => window.__lastCar.tireHighlights.every(r => r.visible));
  assert.match(await page.locator('.workshop-preview-caption').innerText(), /LATERAL/);
  await page.getByRole('button', {name:'Selecionar Transmissão'}).click();
  await page.waitForFunction(() => window.__lastCar.upgradeGearbox.position.x === .84);
  assert.match(await page.locator('.workshop-preview-caption').innerText(), /TRANSMISSÃO EM CORTE/);
  await page.getByRole('button', {name: /PINTURA/, exact: false}).click();
  assert.ok(await page.getByRole('dialog', {name:'PINTURA E CORES'}).isVisible());
  assert.equal(await page.locator('.paint-option').count(), 0);
  await page.getByRole('button', {name:'PANDA', exact:true}).click();
  const customize = async (section, value) => {
    const button = page.getByRole('button', {name:`Personalizar ${section}`});
    assert.ok(await button.locator('svg').count());
    await button.click();
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    await page.getByLabel(`Paleta ${section}`, {exact:true}).fill(value);
    await page.getByRole('button', {name:`Fechar paleta ${section}`}).click();
  };
  await customize('segunda cor', '#128a9b');
  await page.waitForFunction(() => {const s=JSON.parse(localStorage.getItem('touge-settings')); return s.livery==='panda' && s.secondPaint==='#128a9b'});
  await customize('cor da pintura', '#3178bd');
  await customize('cor do farol', '#3456e1');
  await customize('cor do fogo', '#ff3399');
  assert.equal(await page.evaluate(() => window.__pickerOpens), 4);
  await page.getByRole('button', {name:'DRIFT / PATROCÍNIOS'}).click();
  await page.getByRole('slider', { name: 'Intensidade do fogo' }).fill('175');
  await page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('touge-settings')); return s && s.flameColor === '#ff3399' && s.flameIntensity === 175; });
  await page.getByRole('button', { name: /ESTÉTICA/ }).click();
  assert.ok(await page.getByRole('dialog', {name:'A SUA ASSINATURA'}).isVisible());
  const sliders = page.locator('.stance-controls input');
  await sliders.nth(0).fill('25');
  await sliders.nth(1).fill('-6');
  await page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('touge-settings')); return s && s.wheelOffset === 25 && s.camber === -6; });
  assert.match(await page.locator('.stance-controls').innerText(), /25 mm/);
  await sliders.nth(0).fill('150');
  await sliders.nth(1).fill('30');
  await page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('touge-settings')); return s && s.wheelOffset === 150 && s.camber === 30; });
  await page.reload({waitUntil: 'networkidle'});
  await page.getByRole('button', {name: 'Garagem', exact: true}).click();
  await page.getByRole('button', {name: /PINTURA/}).click();
  await page.getByRole('button', {name:'PANDA', exact:true}).click();
  for (const [section, color] of [['cor da pintura','#3178bd'], ['segunda cor','#128a9b'], ['cor do farol','#3456e1'], ['cor do fogo','#ff3399']]) assert.equal(await page.getByLabel(`Paleta ${section}`, {exact:true}).inputValue(), color);
  await page.getByRole('button', {name:'DRIFT / PATROCÍNIOS'}).click();
  await page.getByRole('button', {name: /ESTÉTICA/}).click();
  assert.equal(await page.locator('.stance-controls input').nth(0).inputValue(), '150');
  assert.equal(await page.locator('.stance-controls input').nth(1).inputValue(), '30');
  await page.locator('.stance-controls input').nth(0).fill('-150');
  await page.locator('.stance-controls input').nth(1).fill('-30');
  await page.waitForFunction(() => { const s = JSON.parse(localStorage.getItem('touge-settings')); return s && s.wheelOffset === -150 && s.camber === -30; });
  await page.reload({waitUntil: 'networkidle'});
  await page.getByRole('button', {name: 'Garagem', exact: true}).click();
  await page.getByRole('button', {name: /ESTÉTICA/}).click();
  assert.equal(await page.locator('.stance-controls input').nth(0).inputValue(), '-150');
  assert.equal(await page.locator('.stance-controls input').nth(1).inputValue(), '-30');
  const savedMechanical = await page.evaluate(() => JSON.parse(localStorage.getItem('touge-career-v1')).upgrades);
  assert.equal(savedMechanical.turbo, 1); assert.equal(savedMechanical.intake, 3);
  const savedEffects = await page.evaluate(() => JSON.parse(localStorage.getItem('touge-settings')));
  assert.equal(savedEffects.flameColor, '#ff3399');
  assert.equal(savedEffects.paint, '#3178bd');
  assert.equal(savedEffects.secondPaint, '#128a9b');
  assert.equal(savedEffects.headlight, '#3456e1');
  assert.equal(savedEffects.flameIntensity, 175);
  const newFeatures = await page.evaluate(() => {
    const {RM, ag, kl, applyMechanicalUpgrades, applyWaterResistance, weatherGrip} = window.__test;
    const car=RM('blue',kl,'stock','low');
    const cabin=car.cabin;
    const names=['Painel completo','Console central','Pedal Embreagem','Pedal Freio','Pedal Acelerador',
      'Banco de corrida piloto - costas','Banco de corrida passageiro - costas','Câmbio sequencial','Freio de mão hidráulico de drift'];
    const present=names.map(name=>!!cabin.group.getObjectByName(name));
    cabin.animateDriver(.1,0,2,1,1,1);
    const pedals=cabin.pedals.map(p=>p.rotation.x), levers={shift:cabin.shiftLever.rotation.x,brake:cabin.brakeLever.rotation.x};
    const styles=[];
    for (const style of ['stock','street','race']) for (const level of [0,1,2,3]) {
      ag(car,{...kl,rearBumper:style});applyMechanicalUpgrades(car,{exhaust:level},'exhaust');
      car.group.position.set(2,3,4);car.chassis.rotation.x=.12;car.chassis.position.y=.55;
      const world=car.exhaustTip.getWorldPosition(car.exhaustTip.position.clone());
      const expected=car.exhaustAssembly.localToWorld(car.exhaustTip.position.clone());
      let outlets=car.exhaustTip.visible?1:0;
      styles.push({style,level,outlets,visible:car.upgradeExhaust.visible,top:car.exhaustAssembly.position.y+.075*car.upgradeExhaust.scale.x,worldError:world.distanceTo(expected), parent:car.exhaustTip.parent===car.exhaustAssembly, highlighted:car.exhaustHighlight.visible});
    }
    const sim=(weather,airborne,vx,vz,dt=1)=>{const v={vx,vz,airborne};applyWaterResistance(v,dt,weather);return v};
    return {present,pedals,levers,styles,grip:['clear','rain','snow'].map(weatherGrip), wet:sim('rain',false,18,-24), dry:sim('clear',false,18,-24),snow:sim('snow',false,18,-24),air:sim('rain',true,18,-24), slow:sim('rain',false,.00001,0,10000)};
  });
  assert.ok(newFeatures.present.every(Boolean), JSON.stringify(newFeatures.present));
  assert.ok(newFeatures.pedals.every(v=>v<-.1) && newFeatures.levers.shift>.1 && newFeatures.levers.brake<-.4, JSON.stringify(newFeatures));
  assert.ok(newFeatures.styles.every(x=>x.visible && x.top<.339 && x.worldError<1e-8 && x.parent && x.highlighted && x.outlets===1),JSON.stringify(newFeatures.styles));
  assert.deepEqual(newFeatures.grip,[1,.78,.48]);
  assert.ok(Math.hypot(newFeatures.wet.vx,newFeatures.wet.vz)<30 && newFeatures.wet.vx>0 && newFeatures.wet.vz<0);
  assert.equal(newFeatures.dry.vx,18);assert.equal(newFeatures.snow.vz,-24);assert.equal(newFeatures.air.vx,18);
  assert.ok(newFeatures.slow.vx>=0);
  const result = await page.evaluate(() => {
    const { RM, ag, dy, kl, FlameSystem, SparkSystem, Engine, getDirt, Xi, co, S0, stepVehicleGravity } = window.__test;
    const car = RM('blue', kl, 'stock', 'low', {offset:25, camber:-6}, 'blue');
    const angle = car.wheels[0].rotation.z, offset = car.wheels[0].position.x;
    const names = []; car.chassis.traverse(o => { if (o.name && /cladding|bumper/i.test(o.name)) names.push(o.material === car.body); });
    const light = car.headlight.color.getHexString();
    const sides = [-1, 1].map(sign => {
      const mesh = dy(sign, [[-2,0],[-2,1],[2,1],[2,0]], 1, car.body);
      const p = mesh.geometry.attributes.position, idx = mesh.geometry.index;
      const a=idx.getX(0), b=idx.getX(1), c=idx.getX(2);
      const face = (p.getY(b)-p.getY(a))*(p.getZ(c)-p.getZ(a)) - (p.getZ(b)-p.getZ(a))*(p.getY(c)-p.getY(a));
      return {face: Math.sign(face), normal: Math.sign(mesh.geometry.attributes.normal.getX(a))};
    });
    const extreme = RM('blue', kl, 'stock', 'low', {offset: 150, camber: 30}, 'blue');
    const extremeWheels = extreme.wheels.map(w => ({x:w.position.x, z:w.rotation.z}));
    const initial = {progress:car.lampProgress, light:car.headlight.emissiveIntensity, closed:car.popupPods.every(p=>!p.lens.visible && !p.housing.visible)};
    car.setLamps(true, false); car.updateLamps(.325);
    const halfway = {progress:car.lampProgress, cap:car.popupPods[0].cap.position.y, light:car.headlight.emissiveIntensity};
    car.updateLamps(.325);
    const hood = car.popupPods.map(pod => ({height:pod.group.position.y, cap:pod.cap.position.y, housing:pod.housing.visible, lens:pod.lens.visible}));
    car.setLamps(false, false); car.updateLamps(.325);
    const lowering = {progress:car.lampProgress, cap:car.popupPods[0].cap.position.y, light:car.headlight.emissiveIntensity};
    car.updateLamps(.325);
    const closed = car.popupPods.map(pod => ({capVisible:pod.group.visible, housing:pod.housing.visible, cap:pod.cap.position.y}));
    const flame = new FlameSystem();
    flame.setAppearance('blue', 175);
    const blue = flame.flames[0].material.color.getHexString();
    const origin = car.group.position.clone(), direction = origin.clone().set(0, 0, 1), up = origin.clone().set(0, 1, 0);
    flame.burst(origin, direction, up, 1);
    const burst = flame.cursor;
    flame.setAppearance('blue', 0);
    flame.burst(origin, direction, up, 1);
    const disabled = flame.cursor === burst && !flame.flames.some(f => f.mesh.visible);
    flame.dispose();
    const cabin = {wheel: car.cabin.wheel.name, panel: car.cabin.panel.name};
    const glass = {transparent:car.glass.transparent, opacity:car.glass.opacity, depthWrite:car.glass.depthWrite};
    const road = getDirt(), p = road.reduce((best, pt) => Xi(pt.x,pt.z).distance > Xi(best.x,best.z).distance ? pt : best, road[0]);
    const near = Xi(p.x,p.z), ground = co(p.x,p.z,near.index,S0());
    const roadCheck = {samples:road.length, distance:near.distance, model:p.y, ground:ground.height,
      relief: Math.max(...road.map(pt => pt.y)) - Math.min(...road.map(pt => pt.y))};
    let maxJoinError = 0;
    for (const point of road) {
      const n = Xi(point.x,point.z);
      if (n.distance < 12) maxJoinError = Math.max(maxJoinError, Math.abs(co(point.x,point.z,n.index,S0()).height - point.y));
    }
    roadCheck.maxJoinError = maxJoinError;
    roadCheck.maxGrade = Math.max(...road.slice(1).map((pt,i) => Math.abs(pt.y-road[i].y)/Math.hypot(pt.x-road[i].x,pt.z-road[i].z)));
    const stationary = {y:0, verticalSpeed:0, airborne:false};
    for (let i = 0; i < 240; i++) stepVehicleGravity(stationary,0,0,1/120);
    const jumper = {y:0, verticalSpeed:0, airborne:false};
    for (let i = 1; i <= 120; i++) stepVehicleGravity(jumper, 2*i/120, 2, 1/120);
    let maxAir = 0, airFrames = 0;
    for (let i = 0; i < 180; i++) { stepVehicleGravity(jumper,2,0,1/120); maxAir = Math.max(maxAir,jumper.y-2); if (jumper.airborne) airFrames++; }
    const gravity = {stationaryY:stationary.y, maxAir, airFrames, finalY:jumper.y, finalAir:jumper.airborne};
    let calls = 0;
    const scrape = {kind:'city', x:0,z:0,y:0, surface:{height:0},vx:0,vz:10,yaw:0, dynamics:{yawRate:0,impact(){}}, sparks:{spawn(){calls++}},guardrailSparkCooldown:0,collisionCooldown:100};
    for (let i=0; i<120; i++) {scrape.guardrailSparkCooldown = Math.max(0,scrape.guardrailSparkCooldown-1/120); Engine.prototype.resolveGuardrail.call(scrape,1,0,6.485)}
    const movingCalls = calls; scrape.vz = 0;
    for (let i=0; i<30; i++) {scrape.guardrailSparkCooldown = Math.max(0,scrape.guardrailSparkCooldown-1/120); Engine.prototype.resolveGuardrail.call(scrape,1,0,6.485)}
    const stationaryCalls = calls-movingCalls;
    scrape.vz = .1; scrape.guardrailSparkCooldown = 0; Engine.prototype.resolveGuardrail.call(scrape,1,0,6.485);
    const scraping = {movingCalls, stationaryCalls, slowCalls:calls-movingCalls-stationaryCalls};
    const sparks = new SparkSystem(100); sparks.spawn(0,0,0,1,1,0,.1); const small = sparks.cursor; sparks.spawn(0,0,0,1,1,0,1); const big = sparks.cursor-small; const reflection = {visible:sparks.reflections.some(r => r.mesh.visible), count:sparks.reflections.length}; sparks.dispose();
    const mock = {mode:'campaign', stats:{driftPoints:100, cleanBonus:0, cleanSeconds:0}, basePoints:100, driftGrace:0};
    Engine.prototype.penalizeImpact.call(mock, 'minus', 'plain');
    return {angle,offset,light,small,big,sides,extremeWheels,hood,closed,initial,halfway,lowering,blue,burst,disabled,cabin,glass,roadCheck,gravity,scraping,reflection,points:mock.stats.driftPoints, message:mock.stats.message};
  });
  assert.ok(result.offset < 0 && Math.abs(result.offset + .025) < 1e-6);
  assert.ok(result.angle < 0);
  assert.equal(result.points, 50);
  assert.equal(result.message, 'minus');
  assert.ok(result.big > result.small);
  assert.equal(result.blue, '65aaff');
  assert.ok(result.burst > 0 && result.disabled);
  assert.ok(result.initial.closed && result.initial.progress === 0 && result.initial.light === 0);
  assert.ok(result.halfway.progress > .49 && result.halfway.progress < .51 && result.halfway.cap > .01 && result.halfway.cap < .158 && result.halfway.light > 0);
  assert.ok(result.lowering.progress > .49 && result.lowering.progress < .51 && result.lowering.light === 0);
  assert.ok(result.hood.every(p => p.height < .99 && p.housing && p.lens && Math.abs(p.cap-.158)<1e-6));
  assert.ok(result.closed.every(p => p.capVisible && !p.housing));
  assert.equal(result.cabin.wheel, 'Volante de corrida');
  assert.ok(result.glass.transparent && result.glass.opacity < .3 && !result.glass.depthWrite);
  assert.ok(result.reflection.visible && result.reflection.count > 0);
  assert.ok(result.roadCheck.samples > 100 && result.roadCheck.distance > 10 && result.roadCheck.relief > 2);
  assert.ok(Math.abs(result.roadCheck.ground - result.roadCheck.model) < .1, JSON.stringify(result.roadCheck));
  assert.ok(result.roadCheck.maxJoinError < .7 && result.roadCheck.maxGrade < .3, JSON.stringify(result.roadCheck));
  assert.equal(result.gravity.stationaryY, 0);
  assert.ok(result.gravity.maxAir > .08 && result.gravity.airFrames > 5 && !result.gravity.finalAir && Math.abs(result.gravity.finalY - 2) < .001, JSON.stringify(result.gravity));
  assert.ok(result.scraping.movingCalls >= 0 && result.scraping.stationaryCalls === 0 && result.scraping.slowCalls >= 0, JSON.stringify(result.scraping));
  assert.equal(result.cabin.panel, 'Painel de instrumentos funcional');
  assert.deepEqual(result.sides, [{face:-1,normal:-1},{face:1,normal:1}]);
  assert.ok(Math.abs(result.extremeWheels[0].x + .15) < 1e-6);
  assert.ok(Math.abs(result.extremeWheels[1].x - .15) < 1e-6);
  assert.ok(result.extremeWheels[0].z > 0 && result.extremeWheels[1].z < 0);
  console.log('Core mechanics:', result);
  await page.getByRole('button', { name: /CONCLUIR PERSONALIZAÇÃO/ }).click();
  await page.evaluate(() => {
    const original = window.__test.Engine.prototype.updateCamera;
    window.__test.Engine.prototype.updateCamera = function (...args) { window.__engine = this; return original.apply(this,args); };
  });
  await page.getByRole('button', { name: /INICIAR MODO LIVRE/ }).click();
  const conj = page.locator('.vehicle-lights').getByRole('button', {name:'Seta conjugada'});
  await conj.waitFor({ state:'visible', timeout: 90000 });
  await page.waitForFunction(() => window.__test.menuMusic.menu === false && window.__test.menuMusic.timer === null);
  await page.waitForFunction(() => window.__test.menuMusic.context.state === 'suspended');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__engine && window.__engine.paused);
  await page.keyboard.press('Tab');
  await page.getByRole('dialog', {name: 'MISSÕES'}).waitFor({state:'visible'});
  assert.equal(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText().includes('EM BREVE'), false);
  assert.equal(await page.locator('.mission-item').count(), 3);
  assert.match(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText(), /FAÇA 2\.500 PTS DE DRIFT/);
  assert.match(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText(), /RECOMPENSA ¥ 1\.000/);
  assert.match(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText(), /FAÇA 10\.000 PTS DE DRIFT/);
  assert.match(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText(), /RECOMPENSA ¥ 5\.000/);
  assert.match(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText(), /FAÇA 50\.000 PTS DE DRIFT/);
  assert.match(await page.getByRole('dialog', {name: 'MISSÕES'}).innerText(), /RECOMPENSA ¥ 10\.000/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__engine && !window.__engine.paused);
  await page.waitForFunction(() => window.__engine && !window.__engine.paused);
  const mechanicalGame = await page.evaluate(() => {
    const e=window.__engine, upgrades=JSON.parse(localStorage.getItem('touge-career-v1')).upgrades;
    e.mode='campaign'; e.setUpgrades(upgrades);
    const installed={turbo:e.car.engine2jz.variants.turbo[1].visible,intake:e.car.engine2jz.variants.intake[3].visible};
    e.mode='free'; e.setUpgrades(upgrades);
    return {installed,freeTurbo:e.car.engine2jz.variants.turbo[1].visible,freeIntake:e.car.engine2jz.variants.intake[0].visible};
  });
  assert.deepEqual(mechanicalGame,{installed:{turbo:true,intake:true},freeTurbo:false,freeIntake:true});
  const beams = await page.evaluate(() => {
    const e=window.__engine; e.setPaused(true); const oldNight=e.night;
    e.night=true; e.lampsOn=false; e.car.setLamps(false,true); e.car.updateLamps(1); e.updateHeadlightBeams();
    const off=e.headlights[0].intensity;
    e.toggleLamps(); e.car.updateLamps(.325); e.updateHeadlightBeams(); const half=e.headlights[0].intensity;
    e.car.updateLamps(.325); e.updateHeadlightBeams(); const full=e.headlights[0].intensity;
    e.toggleLamps(); e.car.updateLamps(.325); const closing=e.car.lampProgress;
    e.night=oldNight; e.lampsOn=true; e.car.setLamps(true,oldNight); e.setPaused(false);
    return {off,half,full,closing};
  });
  assert.ok(beams.off===0 && beams.half>0 && beams.half<beams.full && beams.full===46 && beams.closing>.49 && beams.closing<.51, JSON.stringify(beams));
  const terrainTest = await page.evaluate(() => {
    const {getDirt, Xi, co, S0, Engine, getNormals} = window.__test, engine = window.__engine;
    const road = getDirt(), p = road.reduce((best, pt) => Xi(pt.x,pt.z).distance > Xi(best.x,best.z).distance ? pt : best, road[0]);
    engine.x = p.x; engine.z = p.z; engine.y = p.y; engine.nearestIndex = Xi(p.x,p.z).index;
    engine.vx = engine.vz = 0; engine.updatePhysics(1/120, false); engine.updateCar(0);
    const normals = getNormals();
    let maxBlocked = 0, maxStep = 0, prior = null;
    const crossHeight = [];
    for (let i=0; i<road.length; i++) {
      const point = road[i], near = Xi(point.x,point.z), norm = normals[near.index], lateral = (point.x-near.point.x)*norm.x + (point.z-near.point.z)*norm.z;
      const next = road[Math.min(i+1,road.length-1)], prev = road[Math.max(i-1,0)], yaw = Math.atan2(-(next.x-prev.x),-(next.z-prev.z));
      const mock = {kind:'mountain',x:point.x,z:point.z,y:point.y,surface:{height:point.y}, vx:0,vz:0,yaw,dynamics:{yawRate:0,impact(){}},sparks:{spawn(){}},audio:{impact(){}},guardrailSparkCooldown:0,collisionCooldown:0,penalizeGuardrail(){}};
      Engine.prototype.resolveGuardrail.call(mock,norm.x,norm.z,lateral);
      maxBlocked = Math.max(maxBlocked,Math.hypot(mock.x-point.x,mock.z-point.z));
      const height = co(point.x,point.z,near.index,S0()).height;
      if (prior !== null) maxStep = Math.max(maxStep,Math.abs(height-prior)); prior = height;
      if (i%20 === 0) crossHeight.push(height);
    }
    const dirtMesh = engine.world.group.getObjectByName('Estrada de terra Akina'), dirtPos = dirtMesh.geometry.attributes.position;
    let maxVisualMismatch = 0;
    for (let i=0; i<dirtPos.count; i++) {
      const x=dirtPos.getX(i),z=dirtPos.getZ(i),near=Xi(x,z),ground=co(x,z,near.index,S0()).height;
      maxVisualMismatch=Math.max(maxVisualMismatch,Math.abs(dirtPos.getY(i)-ground-.016));
    }
    const geometry = engine.world.group.getObjectByName('Terreno Akina').geometry;
    const positions = geometry.attributes.position, indices = geometry.index;
    let maxTerrainAboveRoad = -Infinity, samples = 0;
    for (let i=0; i<road.length; i+=8) {
      const point = road[i];
      for (let j=0; j<indices.count; j+=3) {
        const a=indices.getX(j), b=indices.getX(j+1), c=indices.getX(j+2);
        const ax=positions.getX(a), az=positions.getZ(a), bx=positions.getX(b), bz=positions.getZ(b), cx=positions.getX(c), cz=positions.getZ(c);
        const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
        const wa=((bz-cz)*(point.x-cx)+(cx-bx)*(point.z-cz))/det;
        const wb=((cz-az)*(point.x-cx)+(ax-cx)*(point.z-cz))/det, wc=1-wa-wb;
        if (wa >= -1e-6 && wb >= -1e-6 && wc >= -1e-6) {
          const h=wa*positions.getY(a)+wb*positions.getY(b)+wc*positions.getY(c);
          maxTerrainAboveRoad=Math.max(maxTerrainAboveRoad,h-point.y); samples++; break;
        }
      }
    }
    return {distance:Math.hypot(engine.x-p.x,engine.z-p.z), height:engine.y-p.y, mesh:!!engine.world.group.getObjectByName('Estrada de terra Akina'), maxTerrainAboveRoad, samples, maxBlocked, maxStep, maxVisualMismatch};
  });
  assert.ok(terrainTest.distance < 1 && Math.abs(terrainTest.height) < .5 && terrainTest.mesh && terrainTest.samples > 10 && terrainTest.maxTerrainAboveRoad < .03 && terrainTest.maxBlocked < .2 && terrainTest.maxStep < .6 && terrainTest.maxVisualMismatch < .01, JSON.stringify(terrainTest));
  const effectsTest = await page.evaluate(() => {
    const engine = window.__engine, marks = engine.tireMarks;
    engine.audio.start();
    engine.audio.update(15,true,true,{sound:true,volume:50},false,4000,0,30);
    const active = engine.audio.active;
    engine.audio.update(15,true,true,{sound:false,volume:50},false,4000,0,30);
    const muted = !engine.audio.active;
    engine.audio.update(15,true,true,{sound:true,volume:0},false,4000,0,30);
    const zeroVolume = !engine.audio.active;
    marks.clear(); const contacts = engine.wheelContacts.map(v => v.clone());
    const normal = engine.roadUp.clone().normalize();
    marks.update(contacts,normal,true,.8);
    contacts[2].x += .5; contacts[3].x += .5; marks.update(contacts,normal,true,.8);
    const made = marks.cursor, textured = !!marks.mesh.material.map;
    marks.update(contacts,normal,false,0);
    contacts[2].x += 30; contacts[3].x += 30; marks.update(contacts,normal,true,.8);
    const withoutBridge = marks.cursor === made;
    let collisions = 0, bonuses = [];
    const hit = {kind:'city', x:0,z:0,y:0, surface:{height:0},vx:5,vz:0,yaw:0,dynamics:{yawRate:0,impact(){}},sparks:{spawn(){}},audio:{impact(){collisions++}},guardrailSparkCooldown:0,collisionCooldown:0,penalizeGuardrail(){}};
    window.__test.Engine.prototype.resolveGuardrail.call(hit,1,0,7.1);
    const rewards = {mode:'campaign',dynamics:{yawRate:0},driftTime:1.99,driftGrace:0,basePoints:0,stats:{multiplier:1,maxMultiplier:1,cleanSeconds:0,cleanBonus:0,driftPoints:0,linkRemaining:0}, audio:{multiplier(level){bonuses.push(level)}}};
    window.__test.Engine.prototype.updateRewards.call(rewards,.02,15,25,true);
    window.__test.Engine.prototype.updateRewards.call(rewards,.02,15,25,true);
    return {made,textured,withoutBridge,collisions,bonuses,active,muted,zeroVolume};
  });
  assert.ok(effectsTest.made === 2 && effectsTest.textured && effectsTest.withoutBridge && effectsTest.collisions === 1 && effectsTest.active && effectsTest.muted && effectsTest.zeroVolume, JSON.stringify(effectsTest));
  assert.deepEqual(effectsTest.bonuses,[2]);
  await page.waitForFunction(() => !!window.__engine.audio.engineWorklet, {timeout:30000});
  const engineAudio = await page.evaluate(async () => {
    const audio = window.__engine.audio, analyser = audio.context.createAnalyser();
    audio.engineWorklet.connect(analyser, 0);
    const originalUpdate = audio.update;
    audio.update = () => {}; // Keep the animation loop from replacing the test RPM.
    originalUpdate.call(audio,20,true,false,{sound:true,volume:50},false,4000);
    await new Promise(resolve => setTimeout(resolve, 500));
    const data = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(data);
    analyser.disconnect();
    const rpm = audio.engineWorklet.parameters.get('rpm').value;
    audio.update = originalUpdate;
    return {peak:Math.max(...data.map(Math.abs)), rpm};
  });
  assert.ok(engineAudio.peak > .0001 && engineAudio.rpm > 1000, JSON.stringify(engineAudio));
  const airborneTest = await page.evaluate(() => {
    const engine = window.__engine, ground = engine.surface.height;
    engine.y = ground + 1; engine.verticalSpeed = 0; engine.airborne = true;
    engine.updatePhysics(1/120, false); engine.updateCar(1/60);
    return {height:engine.y-ground, group:engine.car.group.position.y-ground, airborne:engine.airborne};
  });
  assert.ok(airborneTest.airborne && airborneTest.height > .9 && airborneTest.group > .9, JSON.stringify(airborneTest));
  await page.keyboard.down('z'); await page.keyboard.press('x'); await page.keyboard.up('z');
  assert.equal(await conj.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('x');
  assert.equal(await conj.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.vehicle-lights').getByRole('button', {name:'Pisca-alerta'}).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('c');
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.__engine?.settings.camera === 'cockpit' && window.__engine.camera.near === .05 && !window.__engine.car.cabin.driverHead.visible);
  // Isolate camera response from the moving physics simulation.
  const driftLook = await page.evaluate(() => {
    const e=window.__engine; e.setPaused(true); e.resetCameraOrbit(); e.yaw=0; e.updateCar(0);
    const sample = (vx,vz,steer) => {e.vx=vx;e.vz=vz;e.dynamics.steerAngle=steer;e.updateCamera(1,true);return {angle:e.cockpitDriftLook, target:e.car.model.worldToLocal(e.lookTarget.clone()).toArray(), head:e.car.cabin.driverHead.visible}};
    const straight=sample(0,-12,0), wheel=sample(0,-12,.5), right=sample(8,-12,0), left=sample(-8,-12,0), reverse=sample(8,4,0), low=sample(1,-1,0);
    e.vx=e.vz=0; e.updateCamera(1,true);
    return {straight,wheel,right,left,reverse,low};
  });
  assert.ok(Math.abs(driftLook.wheel.angle)<.001 && Math.abs(driftLook.straight.angle)<.001, JSON.stringify(driftLook));
  assert.ok(driftLook.right.angle>.1 && driftLook.left.angle<-.1 && driftLook.right.target[0]>driftLook.straight.target[0] && driftLook.left.target[0]<driftLook.straight.target[0], JSON.stringify(driftLook));
  assert.ok(Math.abs(driftLook.reverse.angle)<.001 && Math.abs(driftLook.low.angle)<.001 && !driftLook.right.head, JSON.stringify(driftLook));
  const dragCamera = async () => {
    await page.mouse.move(650, 380); await page.mouse.down(); await page.mouse.move(750, 430, {steps:5}); await page.mouse.up();
    return page.evaluate(() => {const e=window.__engine;e.updateCamera(1,true);return {yaw:e.cameraOrbitYaw,pitch:e.cameraOrbitPitch, target:e.car.model.worldToLocal(e.lookTarget.clone()).toArray(),position:e.camera.position.toArray(), head:e.car.cabin.driverHead.visible}});
  };
  const cockpitOrbit = await dragCamera();
  assert.ok(cockpitOrbit.yaw>.5 && cockpitOrbit.pitch<-.1 && !cockpitOrbit.head, JSON.stringify(cockpitOrbit));
  await page.keyboard.press('v');
  assert.deepEqual(await page.evaluate(() => [window.__engine.cameraOrbitYaw,window.__engine.cameraOrbitPitch]), [0,0]);
  await page.evaluate(() => window.__engine.setPaused(false));
  const after = await page.evaluate(() => ({near:window.__engine.camera.near, flame:window.__engine.flames.flameColor, intensity:window.__engine.flames.intensity}));
  assert.equal(after.near, .05);
  const pilot = await page.evaluate(() => ({name:window.__engine.car.decalName, decals:window.__engine.car.decalGroup.visible, head:window.__engine.car.cabin.driverHead.visible, driver:!!window.__engine.car.model.getObjectByName('Piloto')}));
  assert.deepEqual(pilot, {name:'Rin', decals:true, head:false, driver:true});
  assert.equal(after.flame, '#ff3399');
  const customColors = await page.evaluate(() => ({body:window.__engine.car.body.color.getHexString(), headlight:window.__engine.car.headlight.color.getHexString(), flame:window.__engine.flames.light.color.getHexString()}));
  assert.deepEqual(customColors, {body:'3178bd', headlight:'3456e1', flame:'ff3399'});
  assert.equal(after.intensity, 1.75);
  await page.keyboard.press('c');
  await page.waitForFunction(() => window.__engine?.settings.camera === 'chase' && window.__engine.camera.near === .15 && window.__engine.car.cabin.driverHead.visible);
  for (const mode of ['chase','close']) {
    if (mode === 'close') { await page.keyboard.press('c'); await page.waitForFunction(() => window.__engine?.settings.camera === 'close'); }
    const baseline = await page.evaluate(() => {const e=window.__engine;e.setPaused(true);e.updateCamera(1,true);return e.camera.position.toArray()});
    const orbit=await dragCamera();
    assert.ok(orbit.yaw>.5 && orbit.pitch<-.1 && orbit.head && orbit.position.some((n,i)=>Math.abs(n-baseline[i])>.2), JSON.stringify({mode,baseline,orbit}));
    await page.keyboard.press('v');
    assert.deepEqual(await page.evaluate(() => [window.__engine.cameraOrbitYaw,window.__engine.cameraOrbitPitch]), [0,0]);
    await page.evaluate(() => window.__engine.setPaused(false));
  }
  const climate = await page.evaluate(() => {
    const engine=window.__engine, {Dynamics,weatherGrip}=window.__test, cabin=engine.car.cabin;
    engine.setPaused(true);
    cabin.animateDriver(1,0,1,0);
    const rest=cabin.hands.map(part => part.hand.position.clone());
    cabin.animateDriver(.01,.3,1,0);
    const steering=cabin.hands.map((part,i) => part.hand.position.distanceTo(rest[i]));
    cabin.animateDriver(.2,0,2,0);
    const shift=cabin.hands[0].hand.position.distanceTo(rest[0]);
    cabin.animateDriver(.1,0,2,1);
    const handbrake=cabin.hands[0].hand.position.distanceTo(rest[0]), lever=cabin.brakeLever.rotation.x;
    const grip = (weather) => { const d=new Dynamics(); d.step(1/60,{left:true,right:false,throttle:false,brake:false,drift:false},20,7,0,0,1,weatherGrip(weather)); return Math.abs(d.rearCornerForce) };
    const dryGrip=grip('clear'), snowGrip=grip('snow');
    let houses=0; engine.world.group.traverse(obj => {if(obj.name==='Casinha na floresta') houses++});
    const posts=engine.world.group.getObjectByName('Cerca de madeira - postes'), rails=engine.world.group.getObjectByName('Cerca de madeira - tábuas');
    const orig={...engine.settings}, road=engine.world.group.getObjectByName('Asfalto Akina'), dryColor=road.material.color.getHexString();
    engine.setSettings({...orig,weather:'rain'}); const rain=engine.weatherSystem;
    const rainBefore=rain.particles[0].y; rain.update(.1,engine.x,engine.y,engine.z);
    const rainResult={visible:rain.rain.visible, water:rain.water.visible, puddles:rain.puddles.visible, count:rain.puddles.count, moving:rain.particles[0].y!==rainBefore, textureVersion:rain.texture.version, dark:road.material.color.getHexString()!==dryColor};
    engine.setSettings({...orig,weather:'snow'});
    const snowResult={visible:rain.snow.visible,rain:rain.rain.visible,puddles:rain.puddles.visible,color:road.material.color.getHexString(),grip:snowGrip};
    engine.setSettings({...orig,weather:'fog'}); const fog=engine.scene.fog.density;
    engine.setSettings({...orig,weather:'clear'}); const clear={fog:engine.scene.fog.density,color:road.material.color.getHexString(),water:rain.water.visible};
    engine.setSettings({...orig,weather:'rain'}); engine.setTrack('city');
    const city={rain:rain.rain.visible,puddles:rain.puddles.count,road:!!engine.world.group.getObjectByName('Asfalto cidade')};
    engine.setTrack('akina'); engine.setSettings(orig); engine.setPaused(false);
    return {steering,shift,handbrake,lever,dryGrip,snowGrip,houses,posts:posts.count,rails:rails.count,rainResult,snowResult,fog,clear,city,dryColor};
  });
  assert.ok(climate.steering.every(v => v>.05) && climate.shift>.08 && climate.handbrake>.08 && climate.lever<-.4, JSON.stringify(climate));
  assert.ok(climate.houses===3 && climate.posts>20 && climate.rails>20 && climate.snowGrip < climate.dryGrip*.6, JSON.stringify(climate));
  assert.ok(climate.rainResult.visible && climate.rainResult.water && climate.rainResult.puddles && climate.rainResult.count>20 && climate.rainResult.moving && climate.rainResult.textureVersion>0 && climate.rainResult.dark, JSON.stringify(climate));
  assert.ok(climate.snowResult.visible && !climate.snowResult.rain && !climate.snowResult.puddles && climate.fog>climate.clear.fog*3 && climate.clear.color===climate.dryColor && !climate.clear.water && climate.city.rain && climate.city.road && climate.city.puddles>20, JSON.stringify(climate));
  console.log('Weather, driver hands and forest details:', climate);
  if (process.env.SCREENSHOT_DIR) {
    fs.mkdirSync(process.env.SCREENSHOT_DIR, {recursive:true});
    await page.evaluate(() => { const e=window.__engine; e.setPaused(true); e.setSettings({...e.settings, weather:'rain',camera:'cockpit'}); e.weatherSystem.update(.2,e.x,e.y,e.z); e.updateCar(0); e.updateCamera(1,true); e.renderer.render(e.scene,e.camera); });
    await page.screenshot({path:process.env.SCREENSHOT_DIR+'/rain-cockpit.png'});
    await page.evaluate(() => { const e=window.__engine; const road=window.__test.getDirt(), p=road[75], n=road[76]; e.setSettings({...e.settings, weather:'snow',camera:'chase'}); e.x=p.x;e.z=p.z;e.y=p.y;e.yaw=Math.atan2(-(n.x-p.x),-(n.z-p.z));e.nearestIndex=window.__test.Xi(p.x,p.z).index;e.updateCar(0);e.updateCamera(1,true);e.weatherSystem.update(.2,e.x,e.y,e.z);e.renderer.render(e.scene,e.camera); });
    await page.screenshot({path:process.env.SCREENSHOT_DIR+'/snow-forest.png'});
    await page.evaluate(() => { const e=window.__engine; e.setSettings({...e.settings,weather:'clear',camera:'chase'}); e.setPaused(false); });
  }
  await page.waitForTimeout(1000);
  assert.deepEqual(errors, []);
  console.log('Garage, settings, driving and lights: OK');
  const mobileContext = await browser.newContext({viewport:{width:844,height:390}, isMobile:true, hasTouch:true});
  await mobileContext.route('**/game.js', route => route.fulfill({contentType:'text/javascript', body:fs.readFileSync('game.js','utf8') + '\nconst originalTestCamera = _D.prototype.updateCamera; _D.prototype.updateCamera = function(...args) {window.__mobileEngine=this; return originalTestCamera.apply(this,args)};'}));
  const mobile = await mobileContext.newPage();
  const mobileErrors = [];
  mobile.on('pageerror', error => mobileErrors.push(error.message));
  await mobile.goto(process.env.BASE_URL || 'http://127.0.0.1:8000/', {waitUntil:'networkidle'});
  await mobile.getByRole('dialog', {name:'Sua pista começa aqui.'}).getByRole('button', {name:/MODO MOBILE/}).click();
  await mobile.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).mobile === true);
  const mobileName = mobile.getByRole('dialog', {name:'Como podemos chamar você?'});
  await mobileName.getByLabel('Nome do piloto').fill('Kai');
  await mobileName.getByRole('button', {name:'CONTINUAR'}).tap();
  await mobile.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).pilotName === 'Kai');
  await mobile.reload({waitUntil:'networkidle'});
  assert.equal(await mobile.getByRole('dialog', {name:'Sua pista começa aqui.'}).count(), 0);
  await mobile.getByRole('button', {name:/INICIAR MODO LIVRE/}).click();
  await mobile.locator('.mobile-mode .touch-controls').waitFor({state:'visible',timeout:90000});
  for (const name of ['Virar à esquerda','Virar à direita','Frear ou dar ré','Acelerar','Mais controles','Pausar jogo']) assert.ok(await mobile.getByRole('button',{name,exact:true}).isVisible(), name);
  assert.equal(await mobile.locator('.vehicle-lights').isVisible(), false);
  assert.equal(await mobile.locator('.session-clock').isVisible(), false);
  assert.equal(await mobile.locator('.game-minimap').isVisible(), false);
  assert.equal(await mobile.getByRole('button',{name:'Faróis'}).count(), 0);
  const left = await mobile.getByRole('button',{name:'Virar à esquerda'}).boundingBox();
  const right = await mobile.getByRole('button',{name:'Acelerar'}).boundingBox();
  const more = await mobile.getByRole('button',{name:'Mais controles'}).boundingBox();
  assert.ok(left.x+left.width < more.x && more.x+more.width < right.x, JSON.stringify({left,right,more}));
  // Drag on the clear canvas while a second finger holds the accelerator.
  const cdp = await mobileContext.newCDPSession(mobile);
  const accel = await mobile.getByRole('button',{name:'Acelerar'}).boundingBox();
  const pedal = {x:Math.round(accel.x+accel.width/2),y:Math.round(accel.y+accel.height/2),id:1};
  assert.equal(await mobile.evaluate(() => document.elementFromPoint(500,200).tagName), 'CANVAS');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pedal]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pedal,{x:500,y:200,id:2}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pedal,{x:580,y:230,id:2}]});
  const touchCamera = await mobile.evaluate(() => ({yaw:window.__mobileEngine.cameraOrbitYaw,throttle:window.__mobileEngine.controls.throttle}));
  assert.ok(touchCamera.yaw>.4 && touchCamera.throttle, JSON.stringify(touchCamera));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await mobile.getByRole('button',{name:'Mais controles'}).tap();
  await mobile.getByRole('button',{name:'Centralizar câmera'}).tap();
  assert.equal(await mobile.evaluate(() => window.__mobileEngine.cameraOrbitYaw), 0);
  await mobile.getByRole('button',{name:'Alternar mapa'}).tap();
  assert.ok(await mobile.locator('.game-minimap').isVisible());
  await mobile.getByRole('button',{name:'Trocar câmera'}).tap();
  await mobile.waitForFunction(() => JSON.parse(localStorage.getItem('touge-settings')).camera === 'close');
  await mobile.getByRole('button',{name:'Faróis'}).tap();
  assert.equal(await mobile.getByRole('button',{name:'Faróis'}).getAttribute('aria-pressed'), 'false');
  await mobile.getByRole('button',{name:'Reposicionar carro'}).tap();
  await mobile.getByRole('button',{name:'Mais controles'}).tap();
  await mobile.setViewportSize({width:390,height:844});
  for (const name of ['Virar à esquerda','Acelerar','Mais controles','Pausar jogo']) {
    const box = await mobile.getByRole('button',{name,exact:true}).boundingBox();
    assert.ok(box && box.x >= 0 && box.y >= 0 && box.x+box.width <= 390 && box.y+box.height <= 844, JSON.stringify({name,box}));
  }
  assert.deepEqual(mobileErrors, []);
  await mobileContext.close();
  console.log('Welcome choice, mobile HUD and controls: OK');
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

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
    body: fs.readFileSync('game.js', 'utf8') + '\nwindow.__test = {RM, ag, dy, kl, Ra, HEADLIGHT_COLORS, SparkSystem, Engine: _D};'
  }));
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:8000/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Garagem', exact: true }).click();
  await page.getByRole('button', { name: 'Pintura Azul horizonte' }).click();
  await page.getByRole('button', { name: 'Farol Azul gelo' }).click();
  assert.equal(await page.getByRole('button', { name: 'Pintura Azul horizonte' }).getAttribute('aria-pressed'), 'true');
  assert.equal(await page.getByRole('button', { name: 'Farol Azul gelo' }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: /ESTÉTICA/ }).click();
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
  const result = await page.evaluate(() => {
    const { RM, ag, dy, kl, SparkSystem, Engine } = window.__test;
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
    const sparks = new SparkSystem(100); sparks.spawn(0,0,0,1,1,0,.1); const small = sparks.cursor; sparks.spawn(0,0,0,1,1,0,1); const big = sparks.cursor-small; sparks.dispose();
    const mock = {mode:'campaign', stats:{driftPoints:100, cleanBonus:0, cleanSeconds:0}, basePoints:100, driftGrace:0};
    Engine.prototype.penalizeImpact.call(mock, 'minus', 'plain');
    return {angle,offset,light,small,big,sides,extremeWheels,points:mock.stats.driftPoints, message:mock.stats.message};
  });
  assert.ok(result.offset < 0 && Math.abs(result.offset + .025) < 1e-6);
  assert.ok(result.angle < 0);
  assert.equal(result.points, 50);
  assert.equal(result.message, 'minus');
  assert.ok(result.big > result.small);
  assert.deepEqual(result.sides, [{face:-1,normal:-1},{face:1,normal:1}]);
  assert.ok(Math.abs(result.extremeWheels[0].x + .15) < 1e-6);
  assert.ok(Math.abs(result.extremeWheels[1].x - .15) < 1e-6);
  assert.ok(result.extremeWheels[0].z > 0 && result.extremeWheels[1].z < 0);
  console.log('Core mechanics:', result);
  await page.getByRole('button', { name: /CONCLUIR PERSONALIZAÇÃO/ }).click();
  await page.getByRole('button', { name: /INICIAR MODO LIVRE/ }).click();
  const conj = page.locator('.vehicle-lights').getByRole('button', {name:'Seta conjugada'});
  await conj.waitFor({ state:'visible', timeout: 60000 });
  await page.keyboard.down('z'); await page.keyboard.press('x'); await page.keyboard.up('z');
  assert.equal(await conj.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('x');
  assert.equal(await conj.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('.vehicle-lights').getByRole('button', {name:'Pisca-alerta'}).getAttribute('aria-pressed'), 'true');
  await page.waitForTimeout(1000);
  assert.deepEqual(errors, []);
  console.log('Garage, settings, driving and lights: OK');
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
let browser;
(async()=>{
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:800}}), errors=[], submissions=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{if(sessionStorage.getItem('seed'))return;sessionStorage.setItem('seed','1');localStorage.setItem('touge-mode-chosen-v1','yes');localStorage.setItem('touge-settings',JSON.stringify({pilotName:'Takumi',sound:false}));localStorage.setItem('touge-records',JSON.stringify([{id:'old',score:1234,duration:120,maxMultiplier:2,date:'2026-01-01T00:00:00Z',mode:'campaign'}]));});
  await page.route('**/rest/v1/rpc/**',async route=>{
    const request=route.request(), headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST, OPTIONS'};
    if(request.method()==='OPTIONS') return route.fulfill({status:204,headers});
    if(request.url().endsWith('/touge_submit_record')) {submissions.push(request.postDataJSON());return route.fulfill({status:200,headers,contentType:'application/json',body:'null'});}
    return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify([{pilot_name:'Rin',best_score:9000,updated_at:'2026-01-01T00:00:00Z'},{pilot_name:'Takumi',best_score:1234,updated_at:'2026-01-01T00:00:00Z'}])});
  });
  await page.goto(process.env.BASE_URL||'http://127.0.0.1:8013/',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Configurações'}).click();
  await page.getByLabel('Pele',{exact:true}).selectOption('3');
  await page.getByLabel('Cabelo',{exact:true}).selectOption('2');
  await page.getByLabel('Óculos',{exact:true}).selectOption('1');
  await page.waitForFunction(()=>{const a=JSON.parse(localStorage.getItem('touge-settings')).avatar;return a.skin===3&&a.style===2&&a.glasses===1});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Configurações'}).click();
  assert.equal(await page.getByLabel('Pele',{exact:true}).inputValue(),'3');
  assert.equal(await page.getByLabel('Cabelo',{exact:true}).inputValue(),'2');
  await page.getByRole('dialog',{name:'DO SEU JEITO.'}).getByRole('button',{name:'Fechar'}).click();
  await page.getByRole('button',{name:'Recordes'}).click();
  const ranking=page.getByRole('region',{name:'Ranking online'});
  await ranking.getByText('Rin').waitFor();
  assert.match(await ranking.innerText(),/9\.000/);
  assert.ok(submissions.some(x=>x.p_name==='Takumi'&&x.p_score===1234));
  assert.deepEqual(errors,[]);
  console.log('character editor and online leaderboard: ok');
  await browser.close();
})().catch(async e=>{console.error(e);process.exitCode=1;if(browser)await browser.close()});

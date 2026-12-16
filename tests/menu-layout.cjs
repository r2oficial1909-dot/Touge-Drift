const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
let browser;
(async()=>{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const page=await browser.newPage();
 await page.addInitScript(()=>{localStorage.setItem('touge-mode-chosen-v1','yes');localStorage.setItem('touge-settings',JSON.stringify({pilotName:'Takumi',sound:false}));});
 for (const [width,height] of [[1568,768],[1280,800],[615,825],[390,844],[360,640],[320,568],[844,390],[640,360]]) {
  await page.setViewportSize({width,height});await page.goto(process.env.BASE_URL||'http://127.0.0.1:8013/',{waitUntil:'domcontentloaded'});await page.locator('.track-selector').waitFor();
  await page.emulateMedia({reducedMotion:'reduce'}); await page.waitForTimeout(1200);
  const report=await page.evaluate(()=>{
   const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}};
   return {scrollH:document.documentElement.scrollHeight,scrollW:document.documentElement.scrollWidth,menu:rect('.menu-screen'),header:rect('.site-header'),hero:rect('.hero-content'),track:rect('.track-selector'),start:rect('.start-button'),footer:rect('.menu-footer')};
  });
  const label=`${width}x${height}: ${JSON.stringify(report)}`;
  assert.ok(report.scrollH<=height+1&&report.scrollW<=width+1,label);
  for(const key of ['header','track','start']) {const r=report[key];assert.ok(r.top>=-1&&r.bottom<=height+1&&r.left>=-1&&r.right<=width+1,label)}
  assert.ok(report.track.top>=report.start.bottom-1 || report.track.left>=report.start.right-1,label);
 }
 console.log('main menu fits without scroll at desktop, mobile and landscape sizes');
 await browser.close();
})().catch(async e=>{console.error(e);process.exitCode=1;if(browser)await browser.close()});

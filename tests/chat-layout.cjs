const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    for (const [width,height] of [[1568,882],[1280,800],[900,500]]) {
      const page = await browser.newPage({viewport:{width,height}});
      await page.setContent('<style>'+fs.readFileSync('styles.css','utf8')+'</style><div class="game-view"><div class="game-canvas"><details class="online-chat" open><summary>CHAT DA PISTA</summary><div class="online-chat-log"></div><form class="online-chat-form"><input><button>ENVIAR</button></form></details></div><div class="speedometer">000</div></div>');
      const chat = await page.locator('.online-chat').boundingBox(), speed = await page.locator('.speedometer').boundingBox();
      assert.ok(chat.y + chat.height < speed.y, `${width}x${height}: chat overlaps speedometer`);
      await page.close();
    }
    console.log('chat layout: ok');
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});

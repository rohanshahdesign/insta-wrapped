const { chromium } = require('playwright');
const fs = require('fs');
const R = __dirname;
(async () => {
  fs.rmSync(R + '/frames', { recursive: true, force: true }); fs.mkdirSync(R + '/frames');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('file://' + R + '/reel.html');
  await p.evaluate(() => window.ready);
  const D = await p.evaluate(() => window.DURATION);
  const N = Math.round(D * 30);
  for (let i = 0; i < N; i++) {
    await p.evaluate(t => window.render(t), i / 30);
    await p.screenshot({ path: `${R}/frames/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 });
  }
  await b.close();
  console.log('frames', N);
})();

// Motion-blur render: S sub-frames per output frame across a 180° shutter, blended by ffmpeg tmix.
// Usage: node render-mb.cjs <comp.html> <framesdir> [fps=30] [S=4]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const [html, dir, fpsA, SA] = process.argv.slice(2); const fps = Number(fpsA || 30), S = Number(SA || 4), shutter = 0.5;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('file://' + path.resolve(html)); await p.evaluate(() => window.ready);
  const N = Math.round((await p.evaluate(() => window.DURATION)) * fps);
  const t0 = Date.now();
  for (let f = 0; f < N; f++) for (let k = 0; k < S; k++) {
    await p.evaluate((t) => window.render(t), f / fps + (k / S) * (shutter / fps));
    await p.screenshot({ path: `${dir}/${String(f * S + k).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 92 });
    if (k === 0 && f % 150 === 0) console.log(`frame ${f}/${N}  ${Math.round((Date.now() - t0) / 1000)}s`);
  }
  await b.close(); console.log('DONE', N, 'frames x', S);
})();

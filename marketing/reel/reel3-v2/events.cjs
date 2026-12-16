// dump event times from the composition so the sound timeline matches the animation exactly
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.resolve('reel4.html'));
  const ev = await p.evaluate(() => {
    const { L, W } = window.EVENTS;
    return { L, T: window.DURATION,
      one: W('one', 1), likes: W('likes', 2), circle: W('circle', 2), doom: W('doomscrolls', 2), pers: W('personality', 2),
      menu: W('menu', 3), account: W('account', 3), perms: W('permissions', 4), export4: W('export', 4), export5: W('export', 5), json: W('json', 5),
      ready: W('ready', 6), download: W('download', 6), drop: W('drop', 6), wrapped: W('wrapped', 6), safe: W('safe', 7), leaves: W('leaves', 8),
      browser: W('browser', 8), server: W('server', 9), login: W('login', 9), never: W('never', 9), airplane: W('airplane', 10), works: W('works', 10), bio: W('bio', 11) };
  });
  console.log(JSON.stringify(ev)); await b.close();
})();

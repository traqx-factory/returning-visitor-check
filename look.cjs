const { chromium } = require('playwright');
const SITE = 'https://ledger-errands-site.traqxsoftware.pages.dev';
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1280, 900], [768, 1024], [375, 812], [320, 640]].map(async ([w, h]) => {
    // Our counter ignores a browser that says it's a bot.
    const p = await b.newPage({ viewport: { width: w, height: h }, userAgent: 'Mozilla/5.0 HeadlessCheck/1.0 monitor bot' });
    p.on('pageerror', e => console.log(w, 'page error', e.message));
    p.on('console', m => { if (m.type() === 'error') console.log(w, 'console', m.text()); });
    p.on('response', r => { if (r.status() >= 400) console.log(w, r.status(), r.url()); });
    await p.goto(SITE + '/#test'); await p.waitForTimeout(400);
    await p.screenshot({ path: `shots/top-${w}.png` });
    for (const i of await p.locator('img').all()) { await i.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
    const link = p.locator('a[data-buy]');
    const box = await link.boundingBox();
    console.log(w, 'sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), '| pictures loaded', await p.evaluate(() => [...document.images].every(i => i.naturalWidth)), '| font', await p.evaluate(() => document.fonts.check('16px Jakarta')), '| link', await link.count(), await link.innerText(), 'height', box.height);
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(700);
    console.log(w, 'link top', (await link.boundingBox()).y, 'of', h);
    await p.screenshot({ path: `shots/full-${w}.png`, fullPage: true });
    if (w === 375) { await p.goto(SITE + '/nothing-here'); await p.screenshot({ path: 'shots/missing-375.png' }); }
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

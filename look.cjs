const { chromium } = require('playwright');
const SITE = 'https://aaf73dc4.traqxsoftware.pages.dev';
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1280, 900], [375, 812]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, userAgent: 'Mozilla/5.0 HeadlessCheck/1.0 monitor bot' });
    p.on('pageerror', e => console.log(w, 'page error', e.message));
    p.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/count')) console.log(w, r.status(), r.url()); });
    await p.goto(SITE + '/'); await p.waitForTimeout(500);
    console.log(w, 'sideways scroll:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'ticked in advance:', await p.isChecked('#sign-up input[type=checkbox]'));
    await p.screenshot({ path: 'shots/top-' + w + '.png' });
    await p.locator('#emails').screenshot({ path: 'shots/form-' + w + '.png' });
    await p.locator('#sign-up button').click(); await p.waitForTimeout(300);
    console.log(w, 'empty form says:', await p.innerText('#sign-up-says'));
    await p.locator('#emails').screenshot({ path: 'shots/error-' + w + '.png' });
    await p.goto(SITE + '/privacy#emails'); await p.waitForTimeout(300); await p.screenshot({ path: 'shots/privacy-' + w + '.png' });
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

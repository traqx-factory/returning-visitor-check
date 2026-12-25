const { chromium } = require('playwright');
const SITE = 'https://305a5b66.traqxsoftware.pages.dev';
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1280, 900], [375, 812]].map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, userAgent: 'Mozilla/5.0 HeadlessCheck/1.0 monitor bot' });
    p.on('pageerror', e => console.log(w, 'page error', e.message));
    p.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/count')) console.log(w, r.status(), r.url()); });
    for (const path of ['/', '/smartsheet-desktop-app-replacement']) {
      await p.goto(SITE + path); await p.waitForTimeout(500);
      const link = p.locator(path === '/' ? 'a[data-buy][href$="/uk-subscription-notices"], a[href$="/uk-subscription-notices"]' : 'a[data-buy][href$="/own-window"]').first();
      console.log(w, path, 'sideways scroll:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'link shown:', await link.isVisible(), await link.innerText());
      await link.scrollIntoViewIfNeeded();
      await link.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
      await p.screenshot({ path: 'shots/' + (path === '/' ? 'home' : 'smartsheet') + '-' + w + '.png' });
    }
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

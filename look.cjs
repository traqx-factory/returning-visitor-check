const { chromium } = require('playwright');
const SITE = 'https://f44c7f30.traqxsoftware.pages.dev';
const PAGES = [['/', 'home', ['ledger-errands', 'wireframe-keeper']], ['/xero-separate-emails', 'xero', ['ledger-errands']], ['/balsamiq-for-desktop-end-of-life', 'balsamiq', ['wireframe-keeper']]];
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1280, 900], [375, 812]].map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, userAgent: 'Mozilla/5.0 HeadlessCheck/1.0 monitor bot' });
    p.on('pageerror', e => console.log(w, 'page error', e.message));
    p.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/count')) console.log(w, r.status(), r.url()); });
    for (const [path, name, links] of PAGES) {
      await p.goto(SITE + path); await p.waitForTimeout(400);
      for (const l of links) {
        const a = p.locator('a[href$="/l/' + l + '"]').first();
        await a.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(400);
        console.log(w, path, l, 'sideways', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'visible', await a.isVisible(), await a.innerText());
        await p.screenshot({ path: 'shots/' + name + '-' + l + '-' + w + '.png' });
      }
    }
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

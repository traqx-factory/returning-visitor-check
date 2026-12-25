// Opens our own public shop pages, signed out, at phone and computer width, and saves pictures of them.
const { chromium, devices } = require('playwright'); const fs = require('fs')
const pages = { shop: 'https://traqxuser.gumroad.com/' }
const sizes = { phone: devices['iPhone 13'], computer: { viewport: { width: 1366, height: 900 } } };
(async () => {
  fs.mkdirSync('out', { recursive: true })
  const b = await chromium.launch({ channel: 'chrome' })   // already on GitHub's machines
  const jobs = Object.entries(pages).flatMap(([p, url]) => Object.entries(sizes).map(async ([s, o]) => {
    const { defaultBrowserType, ...opts } = o
    const page = await (await b.newContext(opts)).newPage()
    const r = await page.goto(url, { waitUntil: 'load', timeout: 45000 })
    await page.waitForTimeout(4000)
    await page.screenshot({ path: `out/${p}-${s}-top.png` })
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 150)) } scrollTo(0, 0) })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `out/${p}-${s}-full.png`, fullPage: true })
    console.log(p, s, 'ORDER', JSON.stringify(await page.$$eval('article', a => a.map(x => (x.querySelector('h2,h3,h4')||x).textContent.trim())), null, 1))
    console.log(p, s, 'LOAD MORE BUTTONS', await page.getByRole('button', { name: /load more/i }).count())
    const imgs = await page.$$eval('img', a => a.map(i => { const q = i.getBoundingClientRect(); return [i.currentSrc.slice(0, 90), i.naturalWidth + 'x' + i.naturalHeight, Math.round(q.width) + 'x' + Math.round(q.height), getComputedStyle(i).objectFit] }))
    console.log(p, s, r.status(), JSON.stringify(imgs, null, 1))
    if (r.status() !== 200) process.exitCode = 1
  }))
  await Promise.all(jobs); await b.close()
})().catch(e => { console.error(e); process.exit(1) })

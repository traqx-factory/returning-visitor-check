// Does someone who has visited before see the new site as it should be? A fresh browser can't show this fault.
//   node check.cjs rehearse OLD NEW   opens every page of OLD, swaps in NEW at the same address, and opens them again in the same browser
//   node check.cjs before             opens every page of the live site and keeps the browser's saved files
//   node check.cjs wait PREVIEW       waits until every live page is the version at PREVIEW
//   node check.cjs after              opens every live page again with those saved files
// The second visit must look the same, and use the same files, as a browser that has never been here.
const pw = require('playwright'), http = require('http'), fs = require('fs'), crypto = require('crypto');
const LIVE = 'https://traqxsoftware.com', kind = process.env.BROWSER || 'chromium', saved = `/tmp/profile-${kind}`;
const skip = (process.env.SKIP || '').split(',').filter(Boolean), plainAllowed = process.env.PLAIN_NAMES === 'yes';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const opts = { viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 15) HeadlessCheck/1.0 monitor bot' }; // our visitor counts leave bots out
const list = async site => {
  const map = await (await fetch(site + '/sitemap.xml')).text(), home = await (await fetch(site + '/')).text();
  const all = [...map.matchAll(/<loc>([^<]+)/g)].map(m => new URL(m[1]).pathname).concat([...home.matchAll(/<a [^>]*href="(\/[\w-]*)["#]/g)].map(m => m[1]), '/no-such-page');
  return [...new Set(all)].filter(p => !skip.includes(p));
};
const look = async (ctx, url) => {
  const p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  try {
    await p.goto(url, { waitUntil: 'load', timeout: 30000 }); await p.waitForTimeout(400);
    return { errors, ...await p.evaluate(async () => {
      await document.fonts.ready;
      const files = {}, hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
      const used = new Set([...performance.getEntriesByType('resource').map(e => e.name), ...[...document.querySelectorAll('link[rel=stylesheet],script[src]')].map(e => e.href || e.src)].filter(u => u.startsWith(location.origin) && /\.(css|js|woff2)$/.test(u)));
      // force-cache gives back the copy this browser holds, however old it is.
      for (const u of used) { const t = await (await fetch(u, { cache: 'force-cache' })).arrayBuffer(); let h; if (crypto.subtle) h = hex(await crypto.subtle.digest('SHA-256', t)); files[new URL(u).pathname] = h; }
      const parts = [...document.querySelectorAll('body, body *')].map(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.tagName, s.color, s.backgroundColor, s.fontFamily, s.fontSize, s.display, Math.round(r.width), Math.round(r.height)].join('|'); });
      return { files, parts };
    }) };
  } finally { await p.close(); }
};
const each = async (items, f) => { const q = [...items], out = {}; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const x = q.shift(); out[x] = await f(x); } })); return out; };
const compare = async (site, pages, back) => {
  const b = await pw[kind].launch(), clean = await b.newContext(opts), bad = [];
  const was = await each(pages, p => look(back, site + p)), want = await each(pages, p => look(clean, site + p));
  for (const p of pages) {
    const a = was[p], c = want[p], say = t => bad.push(`${p}: ${t}`);
    for (const e of a.errors) say('script error: ' + e);
    if (!Object.keys(a.files).length) say('no style or script found');
    for (const f of new Set([...Object.keys(a.files), ...Object.keys(c.files)])) {
      if (a.files[f] !== c.files[f]) say(`${f} is not the copy a new visitor gets`);
      const v = f.match(/\/v\/([0-9a-f]{12})\//);
      if (!v) { if (!plainAllowed) say(`${f} has an address that never changes`); } else if (a.files[f] && a.files[f].slice(0, 12) !== v[1]) say(`${f} doesn't match its own fingerprint`);
    }
    const n = a.parts.length === c.parts.length ? a.parts.filter((x, i) => x !== c.parts[i]).length : 'a different number of'; if (n) say(`looks wrong: ${n} parts differ`);
  }
  fs.mkdirSync('shots', { recursive: true });
  for (const [n, x] of [['returning', back], ['new-visitor', clean]]) { const p = await x.newPage(); await p.goto(site + '/'); await p.waitForTimeout(500); await p.screenshot({ path: `shots/${kind}-${process.env.NAME || 'live'}-${n}.png` }); }
  await b.close();
  console.log(`${kind}: ${pages.length} pages, ${bad.length} problems`); bad.slice(0, 40).forEach(x => console.log('  ' + x));
  return bad.length;
};
(async () => {
  const [mode, a, z] = process.argv.slice(2);
  if (mode === 'wait') {
    // Cloudflare hands out a new version over some seconds, page by page. Wait until every page loads the preview's files, three times running.
    const files = async u => [...(await (await fetch(u, { cache: 'no-store' })).text()).matchAll(/<(?:link|script)\b[^>]*\s(?:href|src)="([^"]+\.(?:css|js))"/g)].map(m => m[1]).join();
    const pages = await list(a); let good = 0;
    for (const end = Date.now() + 12 * 60e3; Date.now() < end; await sleep(4000)) {
      // The preview is read each time too, because its notices page is the live one and changes with it.
      const [now, want] = await Promise.all([LIVE, a].map(x => each(pages, p => files(x + p).catch(() => x)))), old = pages.filter(p => now[p] !== want[p]);
      good = old.length ? 0 : good + 1; console.log(new Date().toISOString(), old.length, 'pages still old', old.length < 9 ? old.join(' ') : '');
      if (good === 3) return;
    }
    throw new Error('The new version never reached every page');
  }
  if (mode === 'rehearse') {
    let from = a; const pages = await list(z);
    // Stands in for the live site: pages are always fresh, and everything else may be kept for four hours, as it was when this went wrong.
    const s = http.createServer(async (q, r) => {
      if (q.method !== 'GET') { r.writeHead(204); return r.end(); }
      try {
        const x = await fetch(from + q.url), h = {}; for (const k of ['content-type', 'content-security-policy']) if (x.headers.get(k)) h[k] = x.headers.get(k);
        h['cache-control'] = /html/.test(h['content-type']) || !x.ok ? 'public, max-age=0, must-revalidate' : 'public, max-age=14400, must-revalidate';
        const body = Buffer.from(await x.arrayBuffer()); r.writeHead(x.status, h); r.end(body);
      } catch (e) { r.writeHead(502); r.end(); }
    }).listen(8123);
    const b = await pw[kind].launch(), back = await b.newContext(opts), site = 'http://localhost:8123';
    await each(pages, p => look(back, site + p)); from = z;
    const n = await compare(site, pages, back); await b.close(); s.close(); s.closeAllConnections();
    if (process.env.EXPECT === 'broken') { if (!n) throw new Error('The old fault should have shown, so this check proves nothing'); return console.log('As expected, the check catches the old fault'); }
    process.exit(n ? 1 : 0);
  }
  const back = await pw[kind].launchPersistentContext(saved, opts), pages = await list(LIVE);
  if (mode === 'before') { const r = await each(pages, p => look(back, LIVE + p)); await back.close(); return console.log(`${kind}: opened ${Object.keys(r).length} pages`); }
  const n = await compare(LIVE, pages, back); await back.close(); process.exit(n ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

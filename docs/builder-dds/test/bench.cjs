// Opens the test page (dist/tests) through a small local server, with real touch events, and gives a hand inside the design's frame.
// db: 'memory' puts a stand-in for the page's database in place (what is written can be read back with h.store()), 'none' leaves it out, 'late' answers after 3 s, 'fails' refuses writes.
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright'); const DIR = path.join(__dirname, '../dist/tests'), { fallThrough } = require('./hand.cjs');
const serve = () => new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(DIR, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/$/, 'index.html')); if (!f.startsWith(DIR) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(0, '127.0.0.1', () => ok(s)); });
function standIn(mode, seed) {
  const docs = new Map(Object.entries(seed || {})); window.__docs = docs; window.__writes = 0; const snap = (id, d) => ({ id, exists: d !== undefined, data: () => d === undefined ? undefined : Object.freeze(JSON.parse(d)) });
  const db = { doc: p => ({ get: async () => snap(p.split('/').pop(), docs.get(p)), set: async v => { if (mode === 'fails') throw Error('refused'); if (p.split('/').length % 2) throw Error('not a document: ' + p); const s = JSON.stringify(v); if (s.length > 256 * 1024) throw Error('too large ' + s.length); window.__writes++; docs.set(p, s); window.__saved && window.__saved(p, s); } }), collection: p => ({ get: async () => ({ docs: [...docs].filter(([k]) => k.startsWith(p + '/')).map(([k, d]) => snap(k.split('/').pop(), d)) }) }) };
  if (window.top === window) window.claude = { use: async n => { if (mode === 'late') await new Promise(r => setTimeout(r, 3000)); return n === 'db' ? db : null; } };
}
async function bench(size, opt = {}) {
  const server = await serve(), browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: opt.dpr || 1, colorScheme: opt.dark ? 'dark' : 'light', locale: opt.locale || 'en-US', reducedMotion: opt.calm ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'] });
  const kept = new Map(Object.entries(opt.seed || {})), p = await ctx.newPage(); await p.addInitScript(fallThrough); await p.addInitScript(() => { window.__buzz = []; Object.defineProperty(navigator, 'vibrate', { configurable: true, value: n => { window.__buzz.push(n); return true; } }); }); p.setDefaultTimeout(opt.wait || 4000); const errors = []; p.on('pageerror', e => errors.push(String(e.stack || e).split('\n').slice(0, 4).map(l => l.trim()).join(' < '))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
  if (opt.db !== 'none') { await p.exposeFunction('__saved', (k, v) => { kept.set(k, v); }); await p.addInitScript(`(${standIn})(${JSON.stringify(opt.db || 'memory')}, ${JSON.stringify(Object.fromEntries(kept))})`); }
  const url = `http://127.0.0.1:${server.address().port}/`; await p.goto(url); await p.waitForTimeout(300);
  const cdp = await ctx.newCDPSession(p), wait = ms => p.waitForTimeout(ms), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i, radiusX: 12, radiusY: 12, force: 1 })) });
  const h = {
    p, ctx, browser, errors, wait, T, url, kept, store: () => Object.fromEntries([...kept].map(([k, v]) => [k, JSON.parse(v)])), close: async () => { await browser.close(); server.close(); },
    get frame() { return p.frames().find(f => f !== p.mainFrame() && /\/(draw|face|thumb|door)\.html/.test(f.url())); },
    async origin() { const b = await p.locator('#frame iframe').boundingBox(); return [b.x, b.y]; },
    async tapAt(x, y, hold = 45) { await T('touchStart', [[x, y]]); await wait(hold); await T('touchEnd', []); await wait(70); },
    async mid(sel, i = 0, inside = false) { const l = (inside ? h.frame : p).locator(sel).nth(i); await l.scrollIntoViewIfNeeded().catch(() => { }); const b = await l.boundingBox().catch(() => null); if (!b) throw Error('not on screen: ' + sel); return [b.x + b.width / 2, b.y + b.height / 2]; },
    async tap(sel, i = 0) { const y = await p.evaluate(() => scrollY); await h.mid(sel, i); if (await p.evaluate(() => scrollY) !== y) await wait(190); await h.tapAt(...await h.mid(sel, i)); }, async in(sel, i = 0) { await h.tapAt(...await h.mid(sel, i, true)); },
    async drag(pts, o = {}) { const step = o.step || 9, wob = o.wobble ?? 1.5; await T('touchStart', [pts[0]]); await wait(o.hold || 30); let n = 0; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let q = 1; q <= m; q++) { n++; const w = k === pts.length - 1 && q === m ? 0 : wob; await T('touchMove', [[a[0] + (b[0] - a[0]) * q / m + Math.sin(n * 1.7) * w, a[1] + (b[1] - a[1]) * q / m + Math.cos(n * 2.3) * w]]); if (o.ms) await wait(o.ms); } } if (o.mid) await o.mid(); await T('touchEnd', []); await wait(80); },
    async dragIn(pts, o) { const [x, y] = await h.origin(); await h.drag(pts.map(q => [q[0] + x, q[1] + y]), o); },
    ev: (f, a) => p.evaluate(f, a), inside: (f, a) => h.frame.evaluate(f, a), shot: f => p.screenshot({ path: f }),
    async ready() { for (let i = 0; i < 80; i++) { if (await h.ev(() => window.__h.live && window.__h.live.state === 'on').catch(() => false)) { await wait(350); return; } await wait(60); } throw Error('the design did not start'); }
  }; return h;
}
module.exports = { bench };

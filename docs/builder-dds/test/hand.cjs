// A small "hand" for driving the pages with real touch events through the browser's own input pipeline.
const { chromium } = require('playwright'); const path = require('path');
// A tap must only ever reach the button the finger went down on. When the page changes under the finger, the browser's own click can land on
// whatever is there now; this reports it like a script error.
function fallThrough() {
  const of = e => e.target && e.target.closest ? e.target.closest('button') : null, name = b => b ? JSON.stringify(b.dataset) + (b.getAttribute('aria-label') || b.id || b.textContent.trim().slice(0, 30)) : ''; let on = null, was = '';
  addEventListener('pointerdown', e => { on = of(e); was = name(on); }, true); document.addEventListener('click', e => { const b = of(e); if (e.isTrusted && e.detail && b && b !== on && name(b) !== was) console.error('a tap fell through onto ' + name(b) + ', it began on ' + (was || 'no button')); });
}
async function open(page, size, opt = {}) {
  const browser = opt.browser || await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: opt.dpr || 1, colorScheme: opt.dark ? 'dark' : 'light', locale: opt.locale || 'en-US', reducedMotion: opt.calm ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); await p.addInitScript(fallThrough); p.setDefaultTimeout(1500); p.setDefaultNavigationTimeout(20000); const errors = []; p.on('pageerror', e => errors.push(String(e.stack || e).split('\n').slice(0, 4).map(l => l.trim().replace(/file:\S*\//, '')).join(' < '))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, 'pages', page + '.html')); await p.waitForTimeout(250);
  /* U-45: the lab opens in the Floor Plan Creator style; the checks written for the earlier style keep it unless they ask for 'fpc' */ if (page === 'room-lab-e') await p.evaluate(s => { if (window.__t && __t.S.style !== s) { __t.S.style = s; __t.put(__t.F().room); } }, opt.style || process.env.LAB_STYLE || 'paper');
  const cdp = await ctx.newCDPSession(p), wait = ms => p.waitForTimeout(ms), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i, radiusX: 12, radiusY: 12, force: 1, ...h.finger })) });   // h.finger: how large a touch is and how it lies, where a test needs that
  const h = { browser, ctx, p, cdp, errors, wait, T, finger: {},
    async tapAt(x, y, hold = 45) { await T('touchStart', [[x, y]]); await wait(hold); await T('touchEnd', []); await wait(60); },
    async mid(sel, i = 0) { const b = await p.locator(sel).nth(i).boundingBox().catch(() => null); if (!b) throw Error('not on screen: ' + sel); return [b.x + b.width / 2, b.y + b.height / 2]; },
    // a button below the fold of a sheet is scrolled to first, as a person would; then it is tapped once it stops moving
    async tap(sel, i = 0) { const l = p.locator(sel).nth(i), off = await l.evaluate(e => { const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, t = document.elementFromPoint(x, y); return !(t && (t === e || e.contains(t))); }).catch(() => false); if (off) { await l.scrollIntoViewIfNeeded().catch(() => { }); h.scrolled = (h.scrolled || 0) + 1; } let a = await h.mid(sel, i); for (let n = 0; n < 8; n++) { await wait(n ? 60 : 20); const b = await h.mid(sel, i); if (Math.abs(a[0] - b[0]) < .5 && Math.abs(a[1] - b[1]) < .5) break; a = b; } await h.tapAt(...a); },
    // moves through the points like a finger: small steps, a little wobble
    async drag(pts, o = {}) { const step = o.step || 9, wob = o.wobble ?? 1.5; await T('touchStart', [pts[0]]); await wait(o.hold || 30); let n = 0; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let q = 1; q <= m; q++) { n++; const w = k === pts.length - 1 && q === m ? 0 : wob; await T('touchMove', [[a[0] + (b[0] - a[0]) * q / m + Math.sin(n * 1.7) * w, a[1] + (b[1] - a[1]) * q / m + Math.cos(n * 2.3) * w]]); if (o.ms) await wait(o.ms); } } if (o.mid) await o.mid(); if (!o.stay) { await T('touchEnd', []); await wait(80); } },
    ev: (f, a) => p.evaluate(f, a), shot: f => p.screenshot({ path: f }) };
  return h;
}
module.exports = { open, chromium, fallThrough };

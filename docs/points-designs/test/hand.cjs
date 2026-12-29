// the builder's own touch hand, on this mockup's page
const path = require('path'), { chromium, fallThrough } = require('../../builder-dds/test/hand.cjs');
async function open(size, opt = {}) {
  const browser = opt.browser || await chromium.launch(), ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: opt.dpr || 1, colorScheme: opt.dark ? 'dark' : 'light', locale: opt.locale || 'en-US', reducedMotion: opt.calm ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(); await p.addInitScript(fallThrough); p.setDefaultTimeout(8000); const errors = []; p.on('pageerror', e => errors.push(String(e.stack || e).split('\n').slice(0, 4).join(' < '))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, '../dist/index.html')); await p.waitForTimeout(300); const cdp = await ctx.newCDPSession(p), wait = ms => p.waitForTimeout(ms), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i, radiusX: 12, radiusY: 12, force: 1 })) });
  const h = {
    browser, ctx, p, errors, wait, T, taps: 0, drags: 0, ev: (f, a) => p.evaluate(f, a), shot: f => p.screenshot({ path: f }),
    async tapAt(x, y, hold = 45) { h.taps++; await T('touchStart', [[x, y]]); await wait(hold); await T('touchEnd', []); await wait(90); },
    // as a person does: look until the view stands still
    async still() { await wait(120); for (let k = 0; k < 40 && await h.ev(() => !!__t.goal); k++) await wait(40); await wait(60); },
    async mid(sel, i = 0) { const b = await p.locator(sel).nth(i).boundingBox().catch(() => null); if (!b) throw Error('not on screen: ' + sel); return [b.x + b.width / 2, b.y + b.height / 2]; },
    async tap(sel, i = 0) { await h.tapAt(...await h.mid(sel, i)); },
    async drag(pts, o = {}) { h.drags++; const st = o.step || 8; await T('touchStart', [pts[0]]); await wait(o.hold || 40); let n = 0; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let q = 1; q <= m; q++) { n++; const w = k === pts.length - 1 && q === m ? 0 : o.wobble ?? 1; await T('touchMove', [[a[0] + (b[0] - a[0]) * q / m + Math.sin(n * 1.7) * w, a[1] + (b[1] - a[1]) * q / m + Math.cos(n * 2.3) * w]]); await wait(o.ms ?? 6); } } if (o.mid) await o.mid(); if (!o.stay) { await T('touchEnd', []); await wait(110); } },
    // go to a way and a room without counting taps
    async go(w, k = 'own', clean = true) { await h.ev(([w, k, c]) => __w.go(w, k, c), [w, k, clean]); await wait(420); h.taps = h.drags = 0; },
    // where wall i is on the screen, at share f of its length, `out` px outside its inside face
    wall: (i, f = .5, out = 1) => h.ev(([i, f, out]) => { const b = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(), w = __t.P.walls(r)[i], m = __t.P.along(w, w.len * f, out / __t.cam.s); return [__t.X(m.x) + b.x, __t.Y(m.y) + b.y]; }, [i, f, out]),
    corner: i => h.ev(i => { const b = document.querySelector('#stage').getBoundingClientRect(), p = __t.room().p[i]; return [__t.X(p.x) + b.x, __t.Y(p.y) + b.y]; }, i),
    pad: kind => h.ev(kind => { const b = document.querySelector('#stage').getBoundingClientRect(); return __t.pads.filter(k => k.kind === kind).map(k => [k.x + b.x, k.y + b.y, k.id]); }, kind),
    lens: () => h.ev(() => __t.P.walls(__t.room()).map(w => +w.len.toFixed(2))), sets: () => h.ev(() => __t.room().w.map(w => !!w.set)), points: () => h.ev(() => __t.room().p.map((p, i) => __w.isPoint(__t.room(), i) ? i : -1).filter(i => i >= 0)), sel: () => h.ev(() => __t.sel && { ...__t.sel }), hint: () => h.ev(() => document.querySelector('#hint').textContent), past: () => h.ev(() => __t.F().past.length),
    bare: () => h.ev(() => { const r = __t.room(); return JSON.stringify({ p: r.p.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), p.k || 0]), w: r.w.map(w => [!!w.set, w.note || 0, w.hide || 0]), o: r.o.map(o => [o.kind, r.w.findIndex(w => w.id === o.wall), +o.pos.toFixed(2), o.width]) }); })
  };
  return h;
}
module.exports = { open, chromium };

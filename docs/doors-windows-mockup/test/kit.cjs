const { chromium } = require('playwright'), path = require('path');
const SIZES = { small: [360, 640], phone: [412, 780], inner: [650, 700], wide: [840, 760] };
async function open(browser, size = 'phone', theme = 'light') {
  const [width, height] = SIZES[size], ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, colorScheme: theme }), p = await ctx.newPage(), errors = []; p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html')); await p.waitForTimeout(250); const c = await ctx.newCDPSession(p);
  const T = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), ev = (f, a) => p.evaluate(f, a), wait = ms => p.waitForTimeout(ms);
  const h = { p, ctx, T, ev, wait, errors, width, height,
    async tapAt(x, y) { await T('touchStart', [[x, y]]); await wait(20); await T('touchEnd', []); await wait(40); },
    async mid(q) { const b = await p.locator(q).first().boundingBox(); if (!b) throw Error('not on screen: ' + q); return [b.x + b.width / 2, b.y + b.height / 2]; },
    async tap(q) { await h.tapAt(...await h.mid(q)); },
    async path(pts, { hold = false, n = 8, each } = {}) { await T('touchStart', [pts[0]]); await wait(16); for (let i = 1; i < pts.length; i++) for (let j = 1; j <= n; j++) { const a = pts[i - 1], b = pts[i]; await T('touchMove', [[a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]]); await wait(6); if (each) await each(); } if (!hold) { await T('touchEnd', []); await wait(40); } },
    st: () => ev(() => { const m = window.mock, S = m.S; return { room: S.room, ops: m.g && m.g.ops || S.sets[S.room], saved: S.sets[S.room], sel: S.sel, undo: S.undo.length, redo: S.redo.length, held: m.g && m.g.held ? m.g.held.mode : null, hit: m.g && m.g.held && m.g.held.hit, pads: m.shown.pads.map(p => ({ t: p.t, i: p.i, x: p.x, y: p.y })), bad: m.shown.labels.filter(l => l.bad).map(l => l.cls + ' ' + l.text), labels: m.shown.labels.map(l => ({ cls: l.cls, text: l.text, x: l.x, y: l.y, w: l.w, h: l.h, rot: l.rot })), cam: m.cam, hint: document.querySelector('#hint').textContent, ring: !!document.querySelector('#chart .ring'), align: !!document.querySelector('#chart .align'), box: !document.querySelector('#box').hidden, T: m.T && { f: m.T.f, part: m.T.part, bad: m.T.bad }, menu: !!m.M }; }),
    async wall(i, d, z = 14) { return ev(([i, d, z]) => { const m = window.mock, w = m.D.walls(m.S.room)[i], q = m.D.sc(m.cam, m.D.at(w, d, z)), r = document.querySelector('#stage').getBoundingClientRect(); return [q.x + r.x, q.y + r.y]; }, [i, d, z]); },
    async show(k) { await ev(k => document.querySelector(`#list [data-k="${k}"]`).scrollIntoView({ block: 'nearest' }), k); await wait(30); },
    async bring(k, to, o = {}) { await h.show(k); const a = await h.mid(`#list [data-k="${k}"]`); await h.path([a, [a[0] - 60, a[1]], to], o); },
    async pad(t, i) { const s = await h.st(), q = s.pads.find(p => p.t === t && (i === undefined || p.i === i)), r = await p.locator('#stage').boundingBox(); if (!q) throw Error(`no ${t}${i ?? ''} handle`); return [q.x + r.x, q.y + r.y]; },
    async keys(t) { for (const k of t) await h.tap(`#keys [data-key="${k}"]`); }, reset: () => ev(() => window.mock.reset()), up: async () => { await T('touchEnd', []); await wait(40); } };
  return h;
}
module.exports = { chromium, open, SIZES };

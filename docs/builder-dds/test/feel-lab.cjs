// Feel of a real thumb, owner 2026-12-26: "The numbers moving all over the place gets annoying and when I try to slide a wall to 20 ft,
// it's annoying. It doesn't snap the way I would expect".
// SIMULATED person (real touch events in Chromium, the movement from a model of a thumb, not a real one): from the page as it opens,
// the right wall is pulled until the top wall reads the size the person wants. The finger stays down the whole time. Its path is a
// quick reach (minimum jerk, aimed 8 % off) and then slow corrections while reading the number; all along it trembles (about 1 px at
// 9 Hz plus noise), as a thumb does; it lifts with a small roll. 60 samples a second.
// Measured: whether the size read at the end is the one wanted, how many corrections it took, how often the number of the wall being
// pulled jumped (more than 12 px against the wall in one step, or to the other side), how often numbers that did not change moved,
// how often the number changed while the finger was held still on the right size, and whether the view zoomed during the pull.
// node test/feel-lab.cjs     STRICT=1 fails when a pull misses or a number jumps
/* global __t */
const K = require('./lab-kit.cjs'), { open, chromium } = K, STRICT = process.env.STRICT === '1';
const CASES = [
  // [name, target inches, unit, viewport]
  ['20 ft, the owner\'s case', 240, 'ft', [414, 810]], ['16 ft', 192, 'ft', [414, 810]], ['12 ft, shrinking', 144, 'ft', [414, 810]], ['25 ft', 300, 'ft', [414, 810]],
  ['15 ft', 180, 'ft', [414, 810]], ['18 ft 6 in', 222, 'ft', [414, 810]], ['20 ft on a 360 x 780 phone', 240, 'ft', [360, 780]], ['20 ft on a folding phone opened (840 x 900)', 240, 'ft', [840, 900]],
  ['6 m', 600 / 2.54, 'cm', [414, 810]], ['450 cm', 450 / 2.54, 'cm', [414, 810]]
];
const SEEDS = [3, 17, 29];
function rng(seed) { let s = seed; const u = () => (s = s * 16807 % 2147483647) / 2147483647; return { u, g: () => { let a = 0; for (let i = 0; i < 6; i++) a += u(); return a - 3; } }; }
/* the page records every frame itself, so the thumb's timing is real: the test only reads the screen when the person looks */
const record = h => h.ev(() => { window.__feel = []; window.__feelOn = true; const f = () => { if (!window.__feelOn) return; const { P } = __t, r = __t.room(), W = P.walls(r), top = W.find(w => w.ny > .7), e = __t.lines.find(e => e.key === 'len:' + top.id), a = __t.lines.find(q => q.area && !q.field); window.__feel.push({ t: performance.now(), len: top.len, ed: __t.edgeState ? __t.edgeState() : '', text: e ? e.text : null, x: e ? e.x : null, y: e ? e.y : null, mx: __t.X((top.a.x + top.b.x) / 2), my: __t.Y((top.a.y + top.b.y) / 2), s: __t.cam.s, others: __t.lines.filter(q => q.field && q !== e).map(q => [q.key, q.text, q.x, q.y]), area: a ? [a.x, a.y] : null }); requestAnimationFrame(f); }; requestAnimationFrame(f); });
const read = h => h.ev(() => {
  const { P } = __t, r = __t.room(), W = P.walls(r), top = W.find(w => w.ny > .7), e = __t.lines.find(e => e.key === 'len:' + top.id), m = { x: __t.X((top.a.x + top.b.x) / 2), y: __t.Y((top.a.y + top.b.y) / 2) };
  return { len: top.len, text: e ? e.text : null, x: e ? e.x : null, y: e ? e.y : null, mx: m.x, my: m.y, s: __t.cam.s, want: null, others: __t.lines.filter(q => q.field && q !== e).map(q => [q.key, q.text, q.x, q.y]), area: (__t.lines.find(q => q.area && !q.field) || null) && [__t.lines.find(q => q.area && !q.field).x, __t.lines.find(q => q.area && !q.field).y] };
});
async function pull(h, want, seed) {
  const R = rng(seed), wantText = await h.ev(([v, u]) => __t.P.fmt(v, u), [want, await h.ev(() => __t.S.unit)]);
  const grab = await h.ev(() => { const { P } = __t, W = P.walls(__t.room()), w = W.find(w => w.nx < -.7), q = P.along(w, w.len / 2, 2), s = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(q.x) + s.x, __t.Y(q.y) + s.y]; });
  const box = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.left, b.right]; }), lo = box[0] + 4, hi = box[1] - 4;   /* the zoom strip is the last 14 px: lo + 10 and hi - 10 are in it */   /* a thumb cannot go past the edge of the screen */
  const frames = []; let t = 0, x = grab[0], y = grab[1], ph = R.u() * 6, waits = 0;
  const shake = () => [1.1 * Math.sin(2 * Math.PI * 9 * t / 1000 + ph) + .5 * R.g(), .8 * Math.cos(2 * Math.PI * 8 * t / 1000 + ph) + .5 * R.g()];
  const T00 = Date.now(), step = async (nx, ny) => { x = Math.min(hi, Math.max(lo, nx)); y = ny; t = Date.now() - T00; const [a, b] = shake(); await h.T('touchMove', [[x + a, y + b]]); await h.wait(12); };
  const look = async () => { const f = await read(h); frames.push({ t, ...f }); return f; };
  const go = async (dx, ms) => { const x0 = x, t0 = Date.now(); for (;;) { const s = Math.min(1, (Date.now() - t0) / ms), f = 10 * s ** 3 - 15 * s ** 4 + 6 * s ** 5; await step(x0 + dx * f, y); if (s >= 1) break; } };   /* minimum jerk, by the clock: a step takes as long as the browser needs */
  const hold = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) await step(x, y); };
  await record(h); const tA = await h.ev(() => performance.now()); await h.T('touchStart', [grab]); await h.wait(40); t += 40; const f0 = await look(); let okT = null;
  const dist0 = (want - f0.len) * f0.s; await go(dist0 * (1 + .08 * R.g()) + (dist0 > 0 ? 1 : -1) * 6, 420 + Math.abs(dist0) * 1.2);   // a quick reach, a little past
  let fixes = 0;
  for (; fixes < 10; fixes++) {
    await hold(180); const f = await look();
    if (f.text === wantText) { okT = await h.ev(() => performance.now()); await hold(320); const g = await look(); if (g.text === wantText) break; okT = null; continue; }
    let d = (want - f.len) * f.s; const atEdge = x >= hi - 10 || x <= lo + 10;
    if (atEdge && waits < 80) {   /* in the edge strip the view zooms out and the size grows: watch it, lift the moment it reads right; if it went past, back out of the strip */
      if (f.len < want) { waits++; fixes--; await hold(100); const g = await look(); if (g.text === wantText) { okT = await h.ev(() => performance.now()); await hold(250); break; } continue; }   /* 250 ms to react and lift */
      await go(x >= hi - 10 ? -24 : 24, 260); fixes--; continue; }
    if (Math.abs(d) < 2.5) d = Math.sign(d || 1) * 2.5; await go(d * (1 + .1 * R.g()), 220 + Math.abs(d) * 4);
  }
  const roll = [R.g() * 1.5, R.g() * 1.5]; await h.T('touchMove', [[x + roll[0], y + roll[1]]]); await h.wait(16); const tB = await h.ev(() => performance.now()); await h.T('touchEnd', []); await h.wait(120);
  const end = await read(h); const rec = (await h.ev(() => { window.__feelOn = false; return window.__feel; })).filter(f => f.t > tA + 60 && f.t < tB);   /* only while the finger is down */ const T0 = rec.length ? rec[0].t : 0;
  /* jumps of the number being pulled: against the middle of its own wall */
  let jumps = 0, flips = 0, moved = 0, flick = 0, area = 0; const zooms = new Set(rec.map(f => f.s.toFixed(4))).size - 1;
  for (let k = 1; k < rec.length; k++) { const a = rec[k - 1], b = rec[k]; if (a.x !== null && b.x !== null) { if (Math.hypot((b.x - b.mx) - (a.x - a.mx), (b.y - b.my) - (a.y - a.my)) > 12) jumps++; if (Math.sign(a.y - a.my) !== Math.sign(b.y - b.my)) flips++; }
    if (a.area && b.area && Math.hypot(a.area[0] - b.area[0], a.area[1] - b.area[1]) > 8) area++;
    const pa = new Map(a.others.map(o => [o[0], o])); for (const o of b.others) { const p = pa.get(o[0]); if (p && p[1] === o[1] && Math.hypot(p[2] - o[2], p[3] - o[3]) > 8 && a.s === b.s) moved++; } }
  if (okT) for (let k = 1; k < rec.length; k++) if (rec[k].t > okT && rec[k].text !== rec[k - 1].text) flick++;
  const trace = []; { let last = null; for (const f of rec) { const k = f.text + '|' + f.s.toFixed(3) + '|' + f.ed; if (k !== last) { trace.push(`${Math.round(f.t - (okT || f.t))}ms ${f.text} s=${f.s.toFixed(3)} ${f.ed}`); last = k; } } }
  const texts = rec.map(f => f.text), changes = texts.filter((v, k) => k && v !== texts[k - 1]).length;
  return { waits, ok: end.text === wantText && Math.abs(end.len - want) < (wantText.includes('cm') ? .2 : .02), got: end.text, len: +end.len.toFixed(3), fixes, ms: rec.length ? Math.round(rec[rec.length - 1].t - T0) : t, jumps, flips, moved, flick, area, zooms, changes, trace };
}
(async () => {
  const browser = await chromium.launch(), all = [];
  for (const [name, want, unit, size] of CASES) for (const seed of SEEDS) {
    const h = await open('room-lab-e', size, { browser, calm: true }); if (unit !== 'ft') { await h.ev(u => { __t.act('unit:' + u); __t.act('x'); }, unit); await h.wait(150); }
    let r; try { r = await pull(h, want, seed); } catch (e) { r = { ok: false, error: String(e.message).slice(0, 160) }; }
    if (h.errors.length) r.error = 'script error: ' + h.errors[0]; await h.ctx.close().catch(() => {}); all.push({ name, seed, ...r });
    console.log(`${r.ok ? 'PASS' : 'MISS'}  ${name} (thumb ${seed}): ${r.error || `ended at ${r.got} (${r.len} in) after ${r.fixes} correction${r.fixes === 1 ? '' : 's'} and ${r.waits} waits at the edge, ~${(r.ms / 1000).toFixed(1)} s; number of the pulled wall jumped ${r.jumps}×, changed side ${r.flips}×; still numbers moved ${r.moved}×; the floor area jumped ${r.area}×; flicker while held on the size ${r.flick}×; view zoomed ${r.zooms}×; the number changed ${r.changes}×`}`); if (!r.ok && r.trace && process.env.TRACE !== '0') console.log('      trace: ' + r.trace.slice(-40).join(' | '));
  }
  await browser.close(); const n = all.length, ok = all.filter(r => r.ok).length, sum = k => all.reduce((a, r) => a + (r[k] || 0), 0);
  console.log(`\n== ${ok} of ${n} pulls end on the size wanted; corrections ${sum('fixes')}; pulled number jumps ${sum('jumps')}, side changes ${sum('flips')}; still numbers moved ${sum('moved')}; floor area jumps ${sum('area')}; flicker on the size ${sum('flick')}; zooms during a pull ${sum('zooms')}`);
  const bad = ok < n || sum('jumps') + sum('flips') + sum('flick') > 0 || all.some(r => r.error); console.log(bad ? '✗ the feel is not right yet' : '✓ every pull lands and holds, and the numbers stay still'); if (STRICT && bad) process.exit(1);
})();

// Smart snapping, measured on 40 sizes (owner, 2026-12-25: "Refine magnets using testing until you find a way to smart-snap or
// conditionally snap for 40 different unique variables of measurement ... it just snaps and works").
// A simulated hand (labelled simulated: real touch events in Chromium, aim from a model) pulls a wall, a window, the ceiling or a
// corner toward each size: one fast pull, up to four slow corrections, then fine moving (hold still, then move). Each case is run with
// snapping on (smart) and off, and the typed way is timed too. Modelled times: fast pull 0.9 s, slow pull 1.3 s, fine 1.8 s, reading
// the number 0.4 s after each; typing 0.3 s to open plus 0.35 s a key.
const K = require('./lab-kit.cjs'), { open, chromium, st, on, at, load, typeWall, enter, keys } = K;
const CM = 1 / 2.54, rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647 - .5; })();
const R = (W, D) => `P.make([[0, 0], [${W}, 0], [${W}, ${D}], [0, ${D}]])`;
const ft = v => { const f = Math.floor(v / 12 + 1e-9), i = v - f * 12; return `${f}′ ${+i.toFixed(4)}″`; };
// [name, kind, setup, target (inches, or degrees), typed keys, extra]
const CASES = [
  ['10′', 'len', R(100, 96), 120, '10ft'], ['8′, shrinking', 'len', R(112, 96), 96, '8ft'], ['11′ 3″ (135″)', 'len', R(120, 96), 135, '135'],
  ['11′ 9 1/2″', 'len', R(120, 96), 141.5, '11ft9½'], ['12′ 1/8″', 'len', R(120, 96), 144.125, '12ft[2]'], ['12′ 6 5/16″', 'len', R(120, 96), 150.3125, '12ft6[5]'],
  ['11′ 1/4″', 'len', R(120, 96), 132.25, '11ft¼'], ['8′ 4 3/4″, shrinking', 'len', R(120, 96), 100.75, '8ft4¾'], ['7′ 3 3/8″', 'len', R(100, 96), 87.375, '7ft3⅜'],
  ['5′ 1 9/16″', 'len', R(72, 96), 61.5625, '5ft1[9]'], ['12′ 6 1/16″', 'len', R(140, 96), 150.0625, '12ft6[1]'], ['12′ 9 15/16″', 'len', R(140, 96), 153.9375, '12ft9[15]'],
  ['72′ (church nave)', 'len', R(840, 600), 864, '72ft'], ['99′', 'len', R(1150, 600), 1188, '99ft'], ['51′ 6 1/2″', 'len', R(600, 400), 618.5, '51ft6½'],
  ['2′ (cubby depth)', 'len', R(36, 96), 24, '2ft'], ['2′ 6 1/2″', 'len', R(40, 96), 30.5, '2ft6½'], ['3′ 6 7/8″', 'len', R(48, 96), 42.875, '3ft6⅞'],
  ['5′ 6 7/16″', 'len', R(60, 96), 66.4375, '5ft6[7]'], ['15′', 'len', R(160, 120), 180, '15ft'],
  ['500 cm', 'len', R(450 * CM, 300 * CM), 500 * CM, '500', { unit: 'cm' }], ['343.5 cm', 'len', R(320 * CM, 300 * CM), 343.5 * CM, '343.5', { unit: 'cm' }],
  ['275 cm, shrinking', 'len', R(300 * CM, 300 * CM), 275 * CM, '275', { unit: 'cm' }], ['410.2 cm', 'len', R(400 * CM, 300 * CM), 410.2 * CM, '410.2', { unit: 'cm' }],
  ['1250 cm', 'len', R(1200 * CM, 800 * CM), 1250 * CM, '1250', { unit: 'cm' }], ['88 cm', 'len', R(100 * CM, 300 * CM), 88 * CM, '88', { unit: 'cm' }],
  ['window 6″ from the corner', 'gap', R(144, 120), 6, '6'], ['window 18 1/2″ from the corner', 'gap', R(144, 120), 18.5, '18½'], ['window 30 1/4″ from the corner', 'gap', R(144, 120), 30.25, '30¼'],
  ['window 12 cm from the corner', 'gap', R(144, 120), 12 * CM, '12', { unit: 'cm' }],
  ['ceiling 8′', 'h', R(144, 120), 96, '8ft', { h: 108 }], ['ceiling 8′ 1 1/2″', 'h', R(144, 120), 97.5, '8ft1½', { h: 96 }], ['ceiling 24′ (church)', 'h', R(600, 400), 288, '24ft', { h: 240 }],
  ['ceiling 9′ 1/4″', 'h', R(144, 120), 108.25, '9ft¼', { h: 96 }], ['ceiling 250 cm', 'h', R(144, 120), 250 * CM, '250', { unit: 'cm', h: 240 * CM }],
  ['corner 60°', 'ang', R(120, 120), 60, '60'], ['corner 61°', 'ang', R(120, 120), 61, '61'], ['corner 117° (63° against the wall)', 'ang', R(120, 120), 117, '117'],
  ['corner 153° (27° against the wall)', 'ang', R(120, 120), 153, '153'], ['corner 75°', 'ang', R(120, 120), 75, '75'], ['corner 45°', 'ang', R(120, 120), 45, '45'], ['corner 90° (from 81°)', 'ang', 'P.make([[0, 0], [120, 0], [100, 120], [0, 120]])', 90, '90'],
];
const T = { pinch: .8, fast: .9, slow: 1.3, fine: 1.8, read: .4, open: .3, key: .35 };
const offScreen = (h, q) => h.ev(q => { const b = document.querySelector('#stage').getBoundingClientRect(); return !q || q[0] < b.x + 20 || q[0] > b.right - 20 || q[1] < b.y + 20 || q[1] > b.bottom - 20; }, q);
async function pinchOut(h) { const c = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }); await h.T('touchStart', [[c[0] - 100, c[1]], [c[0] + 100, c[1]]]); await h.wait(40); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[c[0] - 100 + 2.5 * i, c[1]], [c[0] + 100 - 2.5 * i, c[1]]]); await h.wait(20); } await h.T('touchEnd', []); await h.wait(250); }
async function value(h, c) {
  return h.ev(k => { const r = __t.room(), W = __t.P.walls(r); if (k === 'len') return W[0].len; if (k === 'gap') return r.o[0].pos; if (k === 'h') return r.h.v; return __t.P.angle(r, 1); }, c[1]);
}
async function grab(h, c) {
  if (c[1] === 'len') return h.ev(() => { const r = __t.room(), w = __t.P.walls(r)[1], b = document.querySelector('#stage').getBoundingClientRect(); for (const f of [.5, .35, .65, .2, .8]) { const q = __t.P.along(w, w.len * f, 3 / __t.cam.s), x = __t.X(q.x), y = __t.Y(q.y), k = __t.hit(x, y); if (k && k.t === 'w' && k.id === w.id && x > 20 && x < b.width - 20 && y > 20 && y < b.height - 20) return [x + b.x, y + b.y]; } const q = __t.P.along(w, w.len / 2, 3 / __t.cam.s); return [__t.X(q.x) + b.x, __t.Y(q.y) + b.y]; });   /* a person takes hold of the wall where nothing else (a number) is under the thumb */
  if (c[1] === 'gap') return h.ev(() => { const r = __t.room(), o = r.o[0], w = __t.P.walls(r).find(w => w.id === o.wall), q = __t.P.along(w, o.pos + o.width / 2, 3), s = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(q.x) + s.x, __t.Y(q.y) + s.y]; });
  if (c[1] === 'h') return h.ev(() => { const s = document.querySelector('#stage').getBoundingClientRect(), x = s.width / 2; for (let y = 10; y < s.height - 10; y++) { const k = __t.hit(x, y); if (k && k.t === 'ceil') return [s.x + x, s.y + y + 2]; } return null; });
  return at(h, 1);
}
// where a corner goes for an angle: onto the arc through its two neighbours (the hand knows geometry; the app does the snapping)
async function angleAim(h, deg) {
  return h.ev(deg => { const r = __t.room(), p = r.p[0], q = r.p[2], c = r.p[1], L = Math.hypot(q.x - p.x, q.y - p.y), m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; let nx = -(q.y - p.y) / L, ny = (q.x - p.x) / L; if ((c.x - m.x) * nx + (c.y - m.y) * ny < 0) { nx = -nx; ny = -ny; } const t = deg * Math.PI / 180, R = L / (2 * Math.sin(t)), d = L / (2 * Math.tan(t)), O = { x: m.x + nx * d, y: m.y + ny * d }, v = Math.hypot(c.x - O.x, c.y - O.y) || 1, g = { x: O.x + (c.x - O.x) * R / v, y: O.y + (c.y - O.y) * R / v }, s = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(g.x) + s.x, __t.Y(g.y) + s.y]; }, deg);
}
async function setup(h, c, snap) {
  await h.ev(() => { if (__t.sheet) __t.act('x'); });
  const x = c[5] || {}; await load(h, c[2], { set: false, unit: x.unit || 'ft', o: c[1] === 'gap' ? [['window', 0, 40, { width: 36 }]] : [] });
  await h.ev(([snap, hv]) => { __t.S.mag = snap ? 'smart' : 'off'; if (hv) { const r = __t.P.clone(__t.room()); r.h = { v: hv, set: false }; __t.put(r); } __t.act('fit'); }, [snap, x.h || 0]); await h.wait(250);
  if (c[1] === 'ang') { await h.ev(() => { __t.sel = { t: 'c', id: __t.room().p[1].id }; __t.act('alone'); }); await h.wait(40); }
  if (c[1] === 'h') { const id = await h.ev(() => __t.room().w[0].id); await h.ev(id => { __t.sel = { t: 'w', id }; __t.act('large'); __t.sel = { t: 'w', id }; __t.act('face'); }, id); await h.wait(800); }
}
const exact = (c, v) => Math.abs(v - c[3]) < (c[1] === 'ang' ? .005 : (c[5] || {}).unit === 'cm' ? .02 * CM : 1e-3);
async function pull(h, c, from, to, how) {
  if (how === 'fine') { await h.T('touchStart', [from]); await h.wait(30); await h.T('touchMove', [[from[0] + Math.sign(to[0] - from[0] || 1) * 9, from[1] + Math.sign(to[1] - from[1]) * (to[1] === from[1] ? 0 : 9)]]); await h.wait(900); const D = Math.hypot(to[0] - from[0], to[1] - from[1]); if (D > 480) to = [from[0] + (to[0] - from[0]) * 480 / D, from[1] + (to[1] - from[1]) * 480 / D];   /* a thumb can't slide farther than the screen */ const steps = Math.max(1, Math.ceil(Math.min(D, 480) / 3)); for (let k = 1; k <= steps; k++) { await h.T('touchMove', [[from[0] + Math.sign(to[0] - from[0] || 1) * 9 + (to[0] - from[0]) * k / steps, from[1] + (to[1] === from[1] ? 0 : Math.sign(to[1] - from[1]) * 9) + (to[1] - from[1]) * k / steps]]); await h.wait(20); } await h.T('touchEnd', []); await h.wait(120); return; }
  await h.drag([from, to], how === 'fast' ? { step: 16, wobble: 0 } : { step: 2, wobble: 0, ms: 40 }); await h.wait(100);
}
const fineLog = [];
async function fine(h, c, from) {   /* hold still, read the number, then 8 px of finger for each finest step still missing, and lift */
  const dir = c[1] === 'h' ? [0, -1] : [1, 0]; await h.T('touchStart', [from]); await h.wait(30); const v0 = await value(h, c), sgn = c[1] === 'ang' ? 0 : Math.sign(c[3] - v0) || 1, p1 = [from[0] + dir[0] * 10 * sgn, from[1] + dir[1] * 10 * sgn + (c[1] === 'ang' ? 10 : 0)];   /* 10 px: past the 8 px a drag needs when nothing is picked */
  await h.T('touchMove', [p1]); await h.wait(900); await h.T('touchMove', [[p1[0] + .5, p1[1]]]); await h.wait(60); const on = await h.ev(() => __t.drag ? (__t.drag.fine ? 'F' : 'k:' + __t.drag.k) : 'nodrag'); fineLog.push(on); const now = await value(h, c), step = await h.ev(() => __t.S.unit === 'ft' ? 1 / 16 : .1 / 2.54);
  let to; if (c[1] === 'ang') { const aim = await angleAim(h, c[3]), cur = await at(h, 1), f = step * await h.ev(() => __t.cam.s) / 8; to = [p1[0] + (aim[0] - cur[0]) / f, p1[1] + (aim[1] - cur[1]) / f]; }
  else { const n = (c[3] - now) / step, g = c[1] === 'h' ? -1 : 1; to = [p1[0] + dir[0] * n * 8 * (c[1] === 'h' ? 0 : 1), p1[1] + (c[1] === 'h' ? -n * 8 * g * -1 : 0)]; }
  const D = Math.hypot(to[0] - p1[0], to[1] - p1[1]); if (D > 480) to = [p1[0] + (to[0] - p1[0]) * 480 / D, p1[1] + (to[1] - p1[1]) * 480 / D]; const steps = Math.max(1, Math.ceil(Math.min(D, 480) / 3));
  for (let k = 1; k <= steps; k++) { await h.T('touchMove', [[p1[0] + (to[0] - p1[0]) * k / steps, p1[1] + (to[1] - p1[1]) * k / steps]]); await h.wait(20); } await h.T('touchEnd', []); await h.wait(120);
}
async function run(h, c, snap) {
  await setup(h, c, snap); const trail = []; let secs = 0, pulls = 0, v = await value(h, c); trail.push(v); const px = await h.ev(() => __t.cam.s); let gain = c[1] === 'h' ? -px : px;
  const dir = c[1] === 'h' ? [0, 1] : [1, 0]; const aimLinear = async (err, noise) => { const g = await grab(h, c); if (!g) throw Error('nothing to grab'); const d = err * gain * (1 + .04 * rnd() * noise) + 1.5 * rnd() * noise; return [g, [g[0] + dir[0] * d, g[1] + dir[1] * d]]; };
  const steps = []; let small = false, zooms = 0, pinched = false, redo = false;   /* once the size is closer than a finger can start a drag (6 px), the person holds still and uses fine moving */
  for (let k = 0; k < 9 && !exact(c, v); k++) {
    if (!redo) pinched = false; redo = false; let how = k === 0 ? 'fast' : k <= 4 ? 'slow' : 'fine', from, to; if (how === 'slow' && small) how = 'fine';
    if (c[1] === 'ang') { from = await at(h, 1); const aim = await angleAim(h, c[3]); const n = how === 'fast' ? 1 : .35; to = [aim[0] + 1.5 * rnd() * n + (aim[0] - from[0]) * .04 * rnd() * n, aim[1] + 1.5 * rnd() * n + (aim[1] - from[1]) * .04 * rnd() * n]; if (how === 'fine') { /* fine: 8 px of finger = finest step, so the move is scaled up */ const f = await h.ev(() => (__t.S.unit === 'ft' ? 1 / 16 : .1 / 2.54) * __t.cam.s / 8); to = [from[0] + (aim[0] - from[0]) / f, from[1] + (aim[1] - from[1]) / f]; } }
    else { const err = c[3] - v; [from, to] = await aimLinear(err, how === 'fast' ? 1 : .35); if (how === 'slow' && Math.hypot(to[0] - from[0], to[1] - from[1]) < 6) { how = 'fine'; small = true; } if (how === 'fine') { const f = await h.ev(() => (__t.S.unit === 'ft' ? 1 / 16 : .1 / 2.54) * Math.abs(__t.cam.s) / 8); to = [from[0] + dir[0] * err / f * Math.sign(gain), from[1] + dir[1] * err / f * Math.sign(gain)]; } }
    if (zooms < 8 && !pinched && (await offScreen(h, from) || Math.hypot(to[0] - from[0], to[1] - from[1]) > 60 && await offScreen(h, to))) { zooms++; pinched = true; await pinchOut(h); secs += T.pinch; gain = (c[1] === 'h' ? -1 : 1) * await h.ev(() => __t.cam.s); redo = true; k--; continue; }   /* U-47: one finger never zooms, so a person whose aim is off the screen pinches out first */
    steps.push(`${how}${zooms ? '/z' + zooms : ''}@${from.map(Math.round)}→${to.map(Math.round)}`);
    const before = v; if (how === 'fine') { await fine(h, c, from); } else await pull(h, c, from, to, how); pulls++; secs += T[how] + T.read; v = await value(h, c); trail.push(+v.toFixed(4));
    if (how !== 'fine' && c[1] !== 'ang' && Math.abs(v - before) > 1e-6) { const moved = (to[0] - from[0]) * dir[0] + (to[1] - from[1]) * dir[1]; if (Math.abs(moved) > 2) gain = moved / (v - before); }
  }
  const fl = fineLog.splice(0); return { steps: steps.join(' '), exact: exact(c, v), pulls, secs: +secs.toFixed(1), off: +(v - c[3]).toFixed(4), trail, ...(fl.length && !fl.every(x => x === 'F') ? { fine: fl.join(',') } : {}) };
}
async function typed(h, c) {
  await setup(h, c, true); const k = c[1] === 'len' ? { k: 'len', id: (await st(h)).room.w[0].id } : c[1] === 'gap' ? null : c[1] === 'h' ? { k: 'h' } : { k: 'ang', id: (await st(h)).room.p[1].id };
  await h.ev(([c, k]) => { const r = __t.room(); if (c[1] === 'gap') { const o = r.o[0]; __t.openNum(`gap:${o.id}:l`, { k: 'gap', id: o.id, side: 'l' }); } else __t.openNum(k.k === 'len' ? 'len:' + k.id : k.k === 'h' ? 'h' : 'ang:' + k.id, k); }, [c, k]); await h.wait(60);
  await enter(h, c[4]); if (await h.ev(() => !!__t.clash)) { await h.tap('#tray button'); await h.wait(40); } const v = await value(h, c), hint = await h.ev(() => document.querySelector('#place') ? document.querySelector('#place').textContent : ''); const n = (c[4].match(/ft|\[\d+\]|[⅛¼⅜½⅝¾⅞]|\d|\./g) || []).length + 1; return { exact: exact(c, v), secs: +(T.open + n * T.key).toFixed(1), got: v, off: +(v - c[3]).toFixed(4), ...(exact(c, v) ? {} : { hint }) };
}
(async () => {
  const browser = await chromium.launch(), out = []; let i = 0;
  const part = (process.env.PART || '1/1').split('/').map(Number);
  for (const c of CASES) {
    i++; if ((i - 1) % part[1] !== part[0] - 1) continue; const h = await open('room-lab-e', [414, 810], { browser, calm: true }); const r = {};
    for (const [name, fn] of [['smart', () => run(h, c, true)], ['off', () => run(h, c, false)], ['typed', () => typed(h, c)]]) { try { r[name] = await fn(); } catch (e) { r[name] = { error: String(e.message).slice(0, 200) }; } }
    await h.ctx.close().catch(() => { }); out.push({ n: i, name: c[0], kind: c[1], ...r });
    const f = x => x.error ? 'ERROR ' + x.error : `${x.exact ? 'exact' : 'NOT exact (' + x.off + ' off)'} ${x.pulls !== undefined ? 'after ' + x.pulls + ' pull' + (x.pulls === 1 ? '' : 's') + ', ' : ''}~${x.secs} s${x.trail ? '  [' + x.trail.join(' ') + ']' : ''}${x.fine ? '  fine: ' + x.fine : ''}${x.hint ? '  hint: ' + x.hint : ''}${!x.exact && x.steps ? '  steps: ' + x.steps : ''}`;
    console.log(`${String(i).padStart(2)}. ${c[0]}\n    smart: ${f(r.smart)}\n    off:   ${f(r.off)}\n    typed: ${f(r.typed)}`);
  }
  await browser.close();
  const sm = out.filter(r => r.smart && r.smart.exact), of = out.filter(r => r.off && r.off.exact), ty = out.filter(r => r.typed && r.typed.exact);
  const one = out.filter(r => r.smart && r.smart.exact && r.smart.pulls === 1), fast = out.map(r => [r.name, ['smart', 'off', 'typed'].filter(k => r[k] && r[k].exact).sort((a, b) => r[a].secs - r[b].secs)[0]]);
  console.log(`\n== ${out.length} sizes: dragged with smart snapping, exact ${sm.length} (${one.length} in one pull); snapping off, exact ${of.length}; typed, exact ${ty.length}`);
  console.log('== fastest way that lands exactly: ' + ['smart', 'off', 'typed'].map(k => `${k} ${fast.filter(f => f[1] === k).length}`).join(', ') + `, none ${fast.filter(f => !f[1]).length}`);
  require('fs').writeFileSync(__dirname + `/snap40-result${process.env.PART ? '-' + process.env.PART.replace('/', 'of') : ''}.json`, JSON.stringify(out, null, 1));
  if (out.some(r => r.smart && !r.smart.exact)) { console.log('✗ a size dragged with smart snapping did not land (owner, 2026-12-25: it "just snaps and works")'); process.exit(1); }   /* every smart-snapped size has to land, so a slip cannot pass unnoticed again (it did on Dec 26) */
  if (out.some(r => r.typed && !r.typed.exact) || out.some(r => ['smart', 'off', 'typed'].some(k => r[k] && r[k].error))) { console.log('✗ a typed size or a run failed'); process.exit(1); }
})();

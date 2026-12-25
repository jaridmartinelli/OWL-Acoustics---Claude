// node --test test/fit.test.cjs — how well the handles learn a thumb. The thumbs here are made up by a program: this proves the arithmetic, not real hands.
const { test } = require('node:test'), assert = require('node:assert'), Fit = require('../src/fit.js');
const random = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }, bell = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const W = 414, H = 810, deg = a => a * 180 / Math.PI, near = (a, b) => Math.abs(deg(Fit.turn(a - b)));
/* A made-up thumb: its base, how far beside the target it lands, how large its touch is. It lands on a handle, then turns around its base.
   tells: what the phone reports, 'angle' (size and angle), 'size' or 'place'. */
function thumb(rnd, base, tells, o = {}) {
  const long = o.long || 52, short = o.short || 40;
  return (h, want) => {
    const aim = Math.atan2(base.y - h.y, base.x - h.x), x = h.x + 9 * Math.cos(aim) + 5 * bell(rnd), y = h.y + 9 * Math.sin(aim) + 5 * bell(rnd), real = Math.atan2(base.y - y, base.x - x), out = { x, y, id: h.id, dx: x - h.x, dy: y - h.y }, tries = [out];
    if (tells !== 'place') { const c = tells === 'angle' ? Fit.contact(long / 2, short / 2, ((deg(real) + 8 * bell(rnd)) % 90 + 90) % 90) : Fit.contact(long / 2, short / 2, 0); Object.assign(out, c); if (tells === 'angle') out.a = real + 8 * bell(rnd) * Math.PI / 180; }
    const R = Math.hypot(base.x - x, base.y - y), way = rnd() < .5 ? 1 : -1, len = 60 + 120 * rnd(), path = []; for (let k = 0; k <= 24; k++) { const t = real + Math.PI + way * len / R * k / 24, r = R * (1 + .02 * k / 24 * bell(rnd) * .2); path.push({ x: base.x + r * Math.cos(t) + .6 * bell(rnd), y: base.y + r * Math.sin(t) + .6 * bell(rnd) }); }
    return { out, path, tries };
  };
}
const spots = rnd => ({ x: 60 + 300 * rnd(), y: 90 + 330 * rnd(), id: 'w' + Math.floor(rnd() * 4) });
function run(seed, base, tells, n, hand = 'r', o) {
  const rnd = random(seed), p0 = Fit.start(hand, W, H), list = [], T = thumb(rnd, base, tells, o); for (let k = 0; k < n; k++) { const h = spots(rnd), { out, path } = T(h); Fit.learn(list, out); const was = Fit.at(list, p0, path[12].x, path[12].y), s = Fit.slide(path, was.a); if (s) Fit.learn(list, { x: path[12].x, y: path[12].y, id: h.id, ...s }); }
  let e = 0, m = 60; const t = random(seed + 999); for (let k = 0; k < m; k++) { const h = spots(t); e += near(Fit.at(list, p0, h.x, h.y).a, Math.atan2(base.y - h.y, base.x - h.x)); } return { error: e / m, list, p0 };
}
const mean = (n, f) => { let s = 0; for (let k = 0; k < n; k++) s += f(k); return s / n; };
// thumbs that are unlike the one that is assumed at first
const THUMBS = [['low and close', { x: 400, y: 760 }], ['high and far out', { x: 520, y: 500 }], ['from below, like a finger of the other hand', { x: 230, y: 820 }]];

test('before anything is known, the thumb comes from beside the lower part of the phone, on the side of the hand', () => {
  for (const [hand, lo, hi] of [['r', 20, 80], ['l', 100, 160]]) for (const [x, y] of [[207, 120], [60, 260], [350, 260], [207, 380]]) { const t = Fit.at([], Fit.start(hand, W, H), x, y), a = deg(t.a); assert.ok(a > lo && a < hi, `${hand} at ${x},${y}: ${a}`); assert.deepStrictEqual([t.dx, t.dy], [0, 0]); }
  const h = Fit.handle(Fit.at([], Fit.start('r', W, H), 200, 200)); assert.ok(h.l > 66 && h.l < 76 && h.h > 48 && h.h < 56, JSON.stringify(h));
});
for (const [name, base] of THUMBS) test(`a few tries are enough to find the angle: a thumb ${name}`, () => {
  const at = (n, tells) => mean(40, k => run(k * 7 + 3, base, tells, n).error), first = at(0, 'angle'), told = [3, 6, 12].map(n => at(n, 'angle')), size = [3, 6, 12].map(n => at(n, 'size'));
  console.log(`# ${name}: ${first.toFixed(1)} degrees off at first; after 3, 6, 12 tries ${told.map(v => v.toFixed(1)).join(', ')} where the phone tells the angle, ${size.map(v => v.toFixed(1)).join(', ')} where only the slide tells it`);
  assert.ok(told[0] < first * .4 && size[0] < first * .4, 'three tries'); assert.ok(told[2] < 6 && size[2] < 7, 'twelve tries');
});
test('a slide that bends around a point gives the direction of that point; a straight one, a wild one and a short one give nothing', () => {
  const B = { x: 440, y: 640 }, arc = (from, len, n = 20) => { const R = Math.hypot(from.x - B.x, from.y - B.y), t0 = Math.atan2(from.y - B.y, from.x - B.x); return Array.from({ length: n + 1 }, (_, k) => ({ x: B.x + R * Math.cos(t0 + len / R * k / n), y: B.y + R * Math.sin(t0 + len / R * k / n) })); };
  for (const len of [110, -110, 170, -170]) for (const from of [{ x: 100, y: 300 }, { x: 250, y: 150 }, { x: 330, y: 350 }]) { const p = arc(from, len), m = p[10], s = Fit.slide(p, 1); assert.ok(s, `${len} from ${from.x},${from.y}`); assert.ok(near(s.a, Math.atan2(B.y - m.y, B.x - m.x)) < 2, JSON.stringify(s)); }
  const line = Array.from({ length: 21 }, (_, k) => ({ x: 200, y: 300 - 6 * k })); assert.equal(Fit.slide(line, 1.1, Math.PI / 2), null); assert.equal(Fit.slide(line.slice(0, 7), 1.1), null); const rnd = random(5); assert.equal(Fit.slide(Array.from({ length: 30 }, () => ({ x: 100 + 200 * rnd(), y: 100 + 200 * rnd() })), 1), null);
  const off = Array.from({ length: 21 }, (_, k) => ({ x: 200 - 1.5 * k, y: 300 - 6 * k })), s = Fit.slide(off, 1.1, Math.PI / 2); assert.ok(s && s.w <= .2 && near(s.a, Math.atan2(6, 1.5)) < 1, 'a slide that runs beside its way pulls a little: ' + JSON.stringify(s));
});
test('what the phone does not know is not used: a touch of 1 px, a round touch, an angle of exactly 0 or 90', () => {
  assert.equal(Fit.contact(1, 1, 0), null); assert.equal(Fit.contact(0, 0, 0), null); for (const [a, b, d] of [[22, 22, 0], [26, 18, 0], [18, 26, 0], [26, 18, 90], [22, 22, 45]]) assert.equal(Fit.contact(a, b, d).a, null, `${a} ${b} ${d}`);
  assert.ok(near(Fit.contact(26, 18, 50).a, 50 * Math.PI / 180) < .1); assert.ok(near(Fit.contact(18, 26, 50).a, 140 * Math.PI / 180) < .1);
});
test('the handle takes the size of the thumb, within limits', () => {
  const size = (long, short) => { const { list, p0 } = run(5, { x: 440, y: 640 }, 'size', 6, 'r', { long, short }); return Fit.handle(Fit.at(list, p0, 200, 250)); }, small = size(30, 24), large = size(66, 52); assert.ok(small.l < 66 && large.l > 84 && small.h < 48 && large.h > 62, JSON.stringify([small, large])); const giant = size(180, 150); assert.ok(giant.l <= 92 && giant.h <= 70);
});
test('each point keeps its own fit: tries at one handle turn that handle, not one far away', () => {
  const p0 = Fit.start('r', W, H), list = [], a0 = Fit.at(list, p0, 90, 120, 'top').a, b0 = Fit.at(list, p0, 330, 400, 'right').a; for (let k = 0; k < 5; k++) { Fit.learn(list, { x: 90, y: 120, id: 'top', a: a0 + .5, w: 1 }); Fit.learn(list, { x: 330, y: 400, id: 'right', a: b0 - .3, w: 1 }); }
  const a = Fit.at(list, p0, 90, 120, 'top').a - a0, b = Fit.at(list, p0, 330, 400, 'right').a - b0; assert.ok(a > .3 && a < .55, 'top: ' + a); assert.ok(b < -.15 && b > -.35, 'right: ' + b);
  const c = Fit.at(list, p0, 300, 90, 'top').a - Fit.at(list, p0, 300, 90, 'other').a; assert.ok(Math.abs(c) > .02, 'the handle takes its fit along when it stands elsewhere: ' + c);
});
test('four handles that are each touched at an angle of their own end up at that angle', () => {
  const H4 = [['top', 207, 133], ['left', 74, 164], ['right', 340, 227], ['bottom', 207, 323]], off = n => { let e = 0, m = 0; for (let s = 1; s <= 200; s++) {
    const r = random(s * 31), base = { x: 430 + 60 * bell(r), y: 640 + 60 * bell(r) }, own = H4.map(() => 25 * bell(r) * Math.PI / 180), p0 = Fit.start('r', W, H), list = [], real = i => Math.atan2(base.y - H4[i][2], base.x - H4[i][1]) + own[i];
    for (let k = 0; k < n; k++) H4.forEach(([id, x, y], i) => Fit.learn(list, { x: x + 5 * bell(r), y: y + 5 * bell(r), id, a: real(i) + 8 * bell(r) * Math.PI / 180, w: .9 })); H4.forEach(([id, x, y], i) => { m++; e += near(Fit.at(list, p0, x, y, id).a, real(i)); }); } return e / m; }, v = [0, 1, 3, 8].map(off);
  console.log(`# each handle touched at its own angle: ${v[0].toFixed(1)} degrees off at first, after 1, 3, 8 tries each ${v.slice(1).map(v => v.toFixed(1)).join(', ')}`); assert.ok(v[2] < v[0] * .4 && v[3] < 5, v.join());
});
test('landing beside the target is learned and corrected, by at most 14 px', () => {
  const { list, p0 } = run(9, { x: 454, y: 630 }, 'place', 14), t = Fit.at(list, p0, 200, 250), a = Math.atan2(380, 254); assert.ok(Math.abs(t.dx - 9 * Math.cos(a)) < 4 && Math.abs(t.dy - 9 * Math.sin(a)) < 4, JSON.stringify(t)); const far = []; for (let k = 0; k < 20; k++) Fit.learn(far, { x: 200, y: 200, dx: 40, dy: 30 }); const f = Fit.at(far, p0, 200, 200); assert.ok(Math.hypot(f.dx, f.dy) <= 14.01);
});
test('a new grip replaces the old one; nothing ever leaves its limits; only the last 48 tries are kept', () => {
  const p0 = Fit.start('r', W, H), list = []; for (let k = 0; k < 40; k++) Fit.learn(list, { x: 200, y: 250, a: 1.4, w: 1 }); for (let k = 0; k < 30; k++) Fit.learn(list, { x: 200, y: 250, a: .6, w: 1 }); assert.ok(Math.abs(Fit.at(list, p0, 200, 250).a - .6) < .16, 'after 30 tries: ' + Fit.at(list, p0, 200, 250).a); assert.equal(list.length, Fit.MOST);
  const rnd = random(77); for (let n = 0; n < 200; n++) { const l = []; for (let k = 0; k < 30; k++) Fit.learn(l, { x: W * rnd(), y: H * rnd(), a: Math.PI * rnd(), w: rnd(), long: 10 + 200 * rnd(), short: 9 + 100 * rnd(), dx: 80 * rnd() - 40, dy: 80 * rnd() - 40 }); const t = Fit.at(l, p0, W * rnd(), H * rnd(), 'w1'), h = Fit.handle(t); assert.ok(t.a >= .13 && t.a <= Math.PI - .13 && h.l >= 62 && h.l <= 92 && h.h >= 46 && h.h <= 70 && t.wide >= 11 && t.wide <= 18 && [t.a, t.dx, t.dy].every(Number.isFinite), JSON.stringify(t)); }
});
test('it survives being saved and read back', () => { const { list, p0 } = run(3, { x: 400, y: 760 }, 'angle', 10), a = Fit.at(list, p0, 120, 200, 'w1'), b = Fit.at(JSON.parse(JSON.stringify(list)), p0, 120, 200, 'w1'); assert.deepStrictEqual(a, b); assert.ok(JSON.stringify(list).length < 4000); });

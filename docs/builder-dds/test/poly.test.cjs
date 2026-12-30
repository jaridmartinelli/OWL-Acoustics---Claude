// node --test docs/builder-dds/test/poly.test.cjs   (room rules of design E: walls at any angle, slants with two different legs)
const test = require('node:test'), assert = require('node:assert/strict');
const P = require('../src/poly.js');
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-2, `${m || ''} expected ${b}, got ${a}`);
const len = (r, id) => P.wall(r, id).len, lens = r => P.walls(r).map(w => +w.len.toFixed(2)), rect = (w = 144, h = 120) => P.make([[0, 0], [w, 0], [w, h], [0, h]]);
const ell = () => P.make([[0, 0], [144, 0], [144, 72], [84, 72], [84, 120], [0, 120]]);
const strips = r => { const p = r.p, b = P.box(r); let s = 0; for (let y = b.y0 + .05; y < b.y1; y += .1) { const xs = []; p.forEach((a, i) => { const c = p[(i + 1) % p.length]; if ((a.y > y) !== (c.y > y)) xs.push(a.x + (y - a.y) / (c.y - a.y) * (c.x - a.x)); }); xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) s += (xs[i + 1] - xs[i]) * .1; } return s; };
const random = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

test('an outline becomes clockwise whichever way it was drawn; area agrees with an independent count', () => {
  const a = P.make([[0, 0], [0, 120], [144, 120], [144, 0]]); assert.ok(P.area2(a.p) > 0); assert.equal(P.check(a), null); close(P.area(a), 144 * 120);
  const r = P.slant(ell(), 0, 24, 40).room; close(P.area(r), 144 * 120 - 60 * 48 - 480); assert.ok(Math.abs(strips(r) - P.area(r)) < 8);
});
test('the four ready shapes are real rooms on whole feet', () => {
  for (const [k, need] of [['square', 2], ['l', 4], ['u', 6], ['t', 6]]) { const r = P.shape(k); assert.equal(P.check(r), null, k); assert.equal(P.todo(r).length, need, k); assert.ok(r.p.every(p => p.x % 12 === 0 && p.y % 12 === 0)); }
});
test('typing one length keeps a square room square (it went crooked on the page this design is based on)', () => {
  let r = P.shape('square'); r = P.setLength(r, r.w[0].id, 150, 12).room; assert.deepEqual(lens(r), [150, 132, 150, 132]); for (let i = 0; i < 4; i++) close(P.angle(r, i), 90);
});
test('two sizes finish a four-wall room, and the other two are worked out', () => {
  let r = rect(); const [top, right, bottom, left] = r.w.map(w => w.id); assert.deepEqual(P.todo(r), [top, right]);
  r = P.setLength(r, top, 136).room; close(len(r, bottom), 136); assert.equal(P.known(r)[bottom], 'worked'); assert.deepEqual(P.todo(r), [right]);
  r = P.setLength(r, right, 110.25).room; close(len(r, left), 110.25); assert.deepEqual(P.todo(r), []);
  const g = P.setLength(r, bottom, 138); close(len(g.room, top), 138); assert.deepEqual(g.also, [top]);
});
test('a set size never changes when another one is typed; sizes that clash are offered as a choice', () => {
  let r = ell(); const id = r.w.map(w => w.id); r = P.setLength(r, id[0], 150).room; r = P.setLength(r, id[4], 90).room; close(len(r, id[0]), 150); close(len(r, id[4]), 90); close(len(r, id[2]), 60);
  const got = P.setLength(r, id[2], 66); assert.equal(got.ask.length, 2); for (const c of got.ask) { assert.equal(P.check(c.room), null); close(len(c.room, id[2]), 66); close(len(c.room, id[0]), len(c.room, id[2]) + len(c.room, id[4])); }
});
test('impossible sizes are refused and the room is untouched', () => {
  const r = ell(), before = JSON.stringify(r); for (const v of [0, .5, NaN]) assert.ok(P.setLength(r, r.w[0].id, v).bad); assert.equal(JSON.stringify(r), before);
});
test('a slant takes the two legs you give it, and asks for four sizes because 45 degrees is not assumed', () => {
  let r = P.slant(rect(), 1, 24).room; assert.deepEqual(r.p.map(p => [p.x, p.y]), [[0, 0], [120, 0], [144, 24], [144, 120], [0, 120]]); assert.equal(P.todo(r).length, 4); const g = P.legs(r, 1); close(g.a, 24); close(g.b, 24);
  const u = P.setLegs(r, 1, 36, 18).room; assert.deepEqual(u.p.map(p => [p.x, p.y]), [[0, 0], [108, 0], [144, 18], [144, 120], [0, 120]]); close(P.legs(u, 1).a, 36);
  assert.ok(P.slant(rect(), 1, 144).bad); assert.ok(P.setLegs(r, 1, 24, 130).bad);
});
test('a measured slant with unequal legs is accepted: its angle was only a guess', () => {
  let r = P.slant(rect(), 1, 24).room; const [top, cut, right, bottom, left] = r.w.map(w => w.id);
  // the real room: 144 x 120 with 36 off the top wall and 27 off the right wall, so the slant itself is 45
  for (const [id, v] of [[bottom, 144], [left, 120], [top, 108], [right, 93]]) { const g = P.setLength(r, id, v, 12); assert.ok(g.room, 'refused ' + v); r = g.room; }
  close(len(r, cut), 45); assert.equal(P.known(r)[cut], 'worked'); assert.deepEqual(P.todo(r), []); for (const i of [3, 4, 0]) close(P.angle(r, i), 90);
});
test('a slant that is taken away becomes the same corner again, and the walls get their length back', () => {
  let r = rect(); r = P.addOpening(r, 'door', r.w[1].id, 60).room; const at = r.o[0].pos, s = P.slant(r, 1, 24, 30).room; close(s.o[0].pos, at - 30); const b = P.dropWall(s, 1).room; assert.deepEqual(b.p.map(p => [p.x, p.y]), r.p.map(p => [p.x, p.y])); close(b.o[0].pos, at);
});
test('a nook keeps what was measured, in-line walls stay in line, and flat again is the old room', () => {
  let r = rect(); const [top, right, bottom] = r.w.map(w => w.id); r = P.setLength(r, top, 144).room; r = P.setLength(r, right, 120).room; const s = P.nook(r, 0, 48, 48, 24); r = s.room; assert.equal(r.w.length, 8);
  close(len(r, bottom), 144); assert.equal(P.known(r)[bottom], 'set'); close(P.area(r), 144 * 120 + 48 * 24); const f = r.w.findIndex(w => w.id === s.wall), st = P.stepOf(r, f); close(st.depth, 24); assert.ok(st.mid);
  r = P.setLength(r, s.wall, 60).room; close(len(r, s.wall), 60); close(len(r, bottom), 144); const side = r.w[P.mod(f - 1, 8)].id, other = r.w[P.mod(f + 1, 8)].id; r = P.setLength(r, side, 30).room; close(len(r, other), 30, 'other side of the nook');
  const flat = P.dropWall(r, r.w.findIndex(w => w.id === s.wall)); assert.equal(flat.room.w.length, 4); close(P.area(flat.room), 144 * 120);
  const e = P.nook(rect(), 0, 96, 48, -36); assert.equal(e.room.w.length, 6); close(P.area(e.room), 144 * 120 - 48 * 36);
});
test('doors and windows keep the distance to their nearest corner, or stay in the middle', () => {
  let r = rect(); const top = r.w[0].id; let a = P.addOpening(r, 'door', top, 100); r = a.room; const door = a.id; a = P.addOpening(r, 'window', r.w[2].id, 48); r = a.room; const win = a.id; assert.equal(r.o.find(o => o.id === door).hold, 'b'); assert.equal(r.o.find(o => o.id === win).hold, 'c');
  r = P.setLength(r, top, 180).room; const o = r.o.find(k => k.id === door); close(180 - o.pos - o.width, 12); close(r.o.find(k => k.id === win).pos, 66);
  r = P.addOpening(rect(), 'window', rect().w[0].id, 40); assert.equal(r, null, 'a wall of another room'); let q = rect(); q = P.addOpening(q, 'window', q.w[0].id, 40, { width: 60 }).room; assert.equal(P.setLength(q, q.w[0].id, 50).bad.type, 'fit');
  const s = P.slide(q, P.grip(q, 1), 120); assert.equal(P.check(s.room), null); assert.ok(len(s.room, q.w[0].id) >= 60 - .1);
});
test('door and window sizes: typed gaps, width, height; nothing overlaps or leaves the wall', () => {
  let r = rect(); let a = P.addOpening(r, 'door', r.w[0].id, 20); r = a.room; const d = a.id; a = P.addOpening(r, 'window', r.w[0].id, 80); r = a.room; const w = a.id;
  r = P.setOpening(r, d, { left: 12 }).room; close(r.o[0].pos, 12); r = P.setOpening(r, w, { left: 24 }).room; close(r.o[1].pos, 68); r = P.setOpening(r, w, { right: 4 }).room; close(r.o[1].pos, 92); r = P.setOpening(r, d, { width: 36 }).room; close(r.o[0].width, 36);
  assert.equal(P.setOpening(r, d, { width: 100 }).bad.type, 'fit'); assert.equal(P.setOpening(r, d, { left: 60 }).bad.type, 'fit'); assert.equal(P.setOpening(r, w, { up: 60 }).bad.type, 'tall'); assert.equal(P.setHeight(r, 70).bad.type, 'tall'); r = P.setHeight(r, 100).room; assert.ok(r.h.set && r.h.v === 100);
});
test('pulling a wall: neighbours grow, a typed size gives way only when it has to, a new corner opens a step (U-57: nothing locks)', () => {
  let r = rect(); let s = P.slide(r, P.grip(r, 0), -12); assert.deepEqual(lens(s.room), [144, 132, 144, 132]); r = P.setLength(r, r.w[1].id, 120).room; let g = P.grip(r, 0); assert.ok(!g.locked, 'the depth of the room is typed, and the wall still slides');
  s = P.slide(r, g, -12); assert.deepEqual(lens(s.room), [144, 132, 144, 132]); assert.ok(!s.room.w[1].set && !s.room.w[3].set, 'the typed depth changed, so it is no longer typed'); assert.ok(!P.grip(r, 1).locked, 'its width is still free');
  const e = ell(), f = P.setLength(e, e.w[1].id, 72).room; g = P.grip(f, 0); assert.ok(!g.locked); assert.deepEqual(lens(P.slide(f, g, -12).room), [144, 72, 60, 60, 84, 132], 'the wall behind the typed size goes along, so the typed size stays');
  let c = P.split(rect(), 0, 60).room; assert.equal(c.w.length, 5); g = P.grip(c, 1); assert.ok(g.step > 0); s = P.slide(c, g, 24); assert.deepEqual(lens(s.room), [60, 24, 84, 96, 144, 120]); assert.equal(P.slide(c, g, .4).d, 0); assert.equal(P.tidy(P.clone(c)).w.length, 5, 'your own corner stays');
  const p = P.clone(rect()); p.w[0].pin = true; assert.equal(P.grip(p, 0).locked, undefined, 'an old place lock is ignored');
  let t = rect(); for (const i of [0, 1]) t = P.setLength(t, t.w[i].id, [150, 100][i]).room; for (let i = 0; i < 4; i++) assert.ok(!P.grip(t, i).locked, 'every wall slides after typing two sizes, wall ' + i);
});
test('pulling a slanted wall keeps its angle; a corner can go anywhere, and be made square again', () => {
  let r = P.slant(rect(), 1, 24).room; const s = P.slide(r, P.grip(r, 1), 12 * Math.SQRT1_2); close(P.legs(s.room, 1).a, 36); close(P.legs(s.room, 1).b, 36);
  r = P.moveCorner(rect(), 1, 160, -10); assert.equal(P.check(r), null); assert.ok(P.walls(r)[0].odd && P.walls(r)[1].odd); const q = P.square(r, 1).room; close(P.angle(q, 1), 90); assert.ok(P.moveCorner(rect(), 1, 10, 130) && P.check(P.moveCorner(rect(), 1, 10, 130)));
  const a = P.setAngle(P.slant(rect(), 1, 24).room, 1, 150).room; close(P.angle(a, 1), 150); assert.equal(P.todo(a).length, 3, 'a typed angle saves one size');
});
test('corner magnets follow design 2: 12 points, across and down on their own, then 45 degrees, then half inches', () => {
  const r = ell(), px = 2; let s = P.cornerSnap(r, 1, { x: 147, y: 3 }, px, .5); assert.deepEqual([s.x, s.y, s.label], [144, 0, 'Square']); s = P.cornerSnap(r, 1, { x: 151, y: 20.2 }, px, .5); assert.deepEqual([s.x, s.y], [144, 20], 'own neighbours reach 15 points (U-61; was 20)'); s = P.cornerSnap(r, 1, { x: 153, y: 20.2 }, px, .5); assert.deepEqual([s.x, s.y], [153, 20], 'and no farther'); s = P.cornerSnap(r, 1, { x: 158, y: 20.2 }, px, .5); assert.deepEqual([s.x, s.y], [158, 20]);
  s = P.cornerSnap(rect(), 1, { x: 100, y: -98 }, px, .5); assert.equal(s.label, '45°'); close(s.x, -s.y); s = P.cornerSnap(r, 1, { x: 200.3, y: 40.2 }, px, .5); assert.deepEqual([s.x, s.y, s.label], [200.5, 40, '']); s = P.cornerSnap(r, 1, { x: 147, y: 3 }, px, 0, 0); assert.deepEqual([s.x, s.y], [147, 3], 'off is off');
});
test('firm jumps within 12 points; soft never jumps and reaches every spot; off does nothing', () => {
  const m = [{ v: 50, p: 5 }], px = 2; assert.equal(P.firm(55, m, px, .5).v, 50); assert.equal(P.firm(56.3, m, px, .5).v, 56.5); let last = -Infinity;
  for (let raw = 20; raw <= 80; raw += .05) { const { v } = P.pull(raw, m, px); assert.ok(last === -Infinity || v >= last - 1e-9 && v - last < .3, 'jump at ' + raw); last = v; } const got = new Set(); for (let raw = 30; raw <= 70; raw += .02) got.add(Math.round(P.pull(raw, m, px).v)); for (let k = 40; k <= 60; k++) assert.ok(got.has(k), 'cannot reach ' + k);
  let r = rect(); r = P.addOpening(r, 'window', r.w[2].id, 20).room; const a = P.addOpening(r, 'door', r.w[0].id, 10), b = P.addOpening(a.room, 'window', a.room.w[0].id, 80); const kinds = new Set(P.openingMags(b.room, P.walls(b.room)[0], b.room.o[2]).map(k => k.kind)); for (const k of ['middle', 'even', 'same', 'across']) assert.ok(kinds.has(k), k);
  const e = ell(), g = P.grip(e, 1), w = P.wallMags(e, g); assert.ok(w.some(k => k.kind === 'line' && Math.abs(k.v - 60) < .01), 'the right wall in line with the inner corner');
});
test('live distances go straight across to the first wall and never through one', () => {
  const r = ell(), W = P.walls(r); let h = P.across(r, { x: 40, y: 0 }, { x: 0, y: 1 }, [W[0].id]); close(h.d, 120); h = P.across(r, { x: 100, y: 0 }, { x: 0, y: 1 }, [W[0].id]); close(h.d, 72); assert.equal(h.id, W[2].id); assert.equal(P.across(r, { x: 40, y: 0 }, { x: 0, y: -1 }, [W[0].id]), null);
});
test('numbers read like a tape measure in every unit', () => {
  for (const [v, u, s] of [[168, 'in', '168″'], [54.25, 'in', '54 1/4″'], [.5, 'in', '1/2″'], [147.3125, 'in', '147 5/16″'], [96 + 11 / 16, 'in', '96 11/16″'], [0, 'in', '0″'], [71.999, 'in', '72″'], [136.25, 'ft', '11′ 4 1/4″'], [147.3125, 'ft', '12′ 3 5/16″'], [132, 'ft', '11′ 0″'], [132.5, 'ft', '11′ 0 1/2″'], [7, 'ft', '7″'], [100 / 2.54, 'cm', '100 cm'], [100.5 / 2.54, 'cm', '100.5 cm'], [500 / 2.54, 'm', '5.00 m'], [512.5 / 2.54, 'm', '5.125 m']]) assert.equal(P.fmt(v, u), s);
  assert.equal(P.fmtArea(144 * 120, 'ft'), '120 ft²'); assert.equal(P.fmtArea(144 * 120, 'm'), '11.1 m²');
});
test('the first size sets the scale of a drawing, but not of a ready-made shape', () => {
  let r = P.make([[0, 0], [120, 0], [120, 60], [60, 60], [60, 96], [0, 96]]); r.free = 1; r = P.setLength(r, r.w[0].id, 240, 12).room; assert.deepEqual(lens(r), [240, 120, 120, 72, 120, 192]); assert.ok(!r.free);
  r = P.setLength(r, r.w[1].id, 60, 12).room; assert.equal(lens(r)[0], 240); assert.ok(lens(r).slice(2).every(l => l % 12 < .01), 'guesses stay on whole feet: ' + lens(r));
});
test('3,000 random edits never leave a broken room and never change a measured size', () => {
  const rnd = random(11); let r = rect(), done = 0; const kinds = {};
  for (let k = 0; k < 3000; k++) {
    const ws = P.walls(r), n = ws.length, w = ws[Math.floor(rnd() * n)], t = rnd(); let next = null, kind = '', also = [];
    if (t < .22) { kind = 'type'; const g = P.setLength(r, w.id, 12 + rnd() * 200, 12); next = g.room || (g.ask && g.ask[0].room); }
    else if (t < .42) { kind = 'pull'; const g = P.grip(r, w.i); if (!g.locked) next = P.tidy(P.slide(r, g, (rnd() - .5) * 80).room); }
    else if (t < .5 && n < 14) { kind = 'nook'; next = P.nook(r, w.i, rnd() * w.len * .5, 12 + rnd() * 40, (rnd() - .5) * 60).room; }
    else if (t < .58 && n < 14) { kind = 'slant'; next = P.slant(r, w.i, 6 + rnd() * 30, 6 + rnd() * 30).room; }
    else if (t < .62 && n < 14) { kind = 'split'; next = P.split(r, w.i, rnd() * w.len).room; }
    else if (t < .7) { kind = 'drop'; next = rnd() < .6 ? P.dropWall(r, w.i).room : P.dropCorner(r, w.i).room; }
    else if (t < .78 && r.o.length < 6) { kind = 'open'; const g = P.addOpening(r, rnd() < .5 ? 'door' : 'window', w.id, rnd() * w.len); next = g && g.room; }
    else if (t < .84 && r.o.length) { kind = 'edit'; const o = r.o[Math.floor(rnd() * r.o.length)]; next = P.setOpening(r, o.id, [{ pos: rnd() * 80 }, { width: 10 + rnd() * 50 }, { left: rnd() * 40 }, { tall: 20 + rnd() * 60 }][Math.floor(rnd() * 4)]).room; }
    else if (t < .9) { kind = 'corner'; if (!P.held(r, w.i)) { const q = P.moveCorner(r, w.i, r.p[w.i].x + (rnd() - .5) * 40, r.p[w.i].y + (rnd() - .5) * 40); next = P.check(q) ? null : P.tidy(q); } }
    else if (t < .92) { kind = 'square'; next = P.square(r, w.i).room; } else if (t < .96) { kind = 'legs'; const c = ws.filter(q => q.odd && P.legs(r, q.i)), q = c[Math.floor(rnd() * c.length)]; if (q) { const g = P.setLegs(r, q.i, 5 + rnd() * 30, 5 + rnd() * 30, rnd() < .5 ? 'a' : 'b'); next = g.room; also = g.also || []; } }
    else if (t < .985) { kind = 'angle'; next = P.setAngle(r, w.i, 60 + rnd() * 160).room; } else { kind = 'free'; next = P.clone(r); next.w.forEach(q => { q.set = false; delete q.dir; }); }
    if (!next) continue; done++; kinds[kind] = (kinds[kind] || 0) + 1;
    if (kind !== 'type') { const L = Object.fromEntries(P.walls(r).map(q => [q.id, q.len])), was = P.known(r), now = P.known(next), left = new Set(next.w.map(q => q.id)), gone = r.w.filter(q => !left.has(q.id) && was[q.id] !== 'guess').map(q => L[q.id]), sums = gone.flatMap((a, i) => [a, ...gone.slice(i + 1).map(b => a + b)]); for (const q of P.walls(next)) if (now[q.id] === 'set' && was[q.id] && was[q.id] !== 'guess' && !also.includes(q.id)) assert.ok([0, ...sums].some(s => Math.abs(q.len - L[q.id] - s) < .02), `edit ${k} (${kind}): a measured size went from ${L[q.id]} to ${q.len}`); }
    assert.equal(P.check(next), null, `edit ${k} (${kind})`); assert.ok(P.area2(next.p) > 0); assert.equal(next.p.length, next.w.length); r = next; const b = P.box(r); if (b.x1 - b.x0 > 700 || b.y1 - b.y0 > 700 || k % 150 === 149) r = rect();
  }
  assert.ok(done > 1500, 'only ' + done); for (const k of ['type', 'pull', 'nook', 'slant', 'split', 'drop', 'open', 'edit', 'corner', 'square', 'legs', 'angle']) assert.ok(kinds[k] > (k === 'angle' ? 6 : 8), k + ' ' + kinds[k]);   // angle: since the 100 ft limit (2026-12-25), 3 of these random angles are refused because they would stretch the room past 100 ft
});

/* Real rooms against badly drawn ones. The real sizes are typed in, in any order. At every step, whatever is shown as certain
   must be true, nothing certain may move by itself, and no true size may be refused. */
const S = { box: '00 10 11 01', L: '00 20 21 11 12 02', nook: '01 11 10 20 21 31 32 02', bump: '00 10 11 21 20 30 32 02', T: '00 30 31 21 22 12 11 01', Z: '00 20 21 31 33 13 12 02', stairs: '00 30 31 21 22 12 13 03', plus: '10 20 21 31 32 22 23 13 12 02 01 11' };
function trueSizes(slanted, times, seed) {
  const rnd = random(seed), R = (a, b) => Math.round(a + rnd() * (b - a)), grid = () => { const a = [0]; for (let i = 0; i < 3; i++) a.push(a[i] + R(20, 110)); return a; }; let rooms = 0, typed = 0, bent = 0;
  for (const k in S) for (let t = 0; t < times; t++) {
    const Q = S[k].split(' ').map(p => [...p].map(Number)), from = (gx, gy) => P.make(Q.map(([x, y]) => [gx[x], gy[y]])); let real = from(grid(), grid()), r = from(grid(), grid());
    if (slanted) { const at = R(0, Q.length - 1), a = P.slant(real, at, R(5, 40), R(5, 40)), b = [24, 16, 10, 6, 4].map(l => P.slant(r, at, l)).find(q => q.room); if (!a.room || !b) continue; real = a.room; r = b.room; }
    if (t % 2) r.free = 1; const A = r.w.map(w => w.id), B = real.w.map(w => w.id), L = Object.fromEntries(A.map((id, i) => [id, len(real, B[i])])); if (t % 4 === 0) { const w = P.roomiest(r, 24); if (w && L[w.wall] > 24) r = P.addOpening(r, 'door', w.wall, w.pos, { width: 24 }).room; } rooms++;
    for (let left = P.todo(r); left.length; left = P.todo(r)) {
      const id = left[Math.floor(rnd() * left.length)], sure = P.known(r), old = Object.fromEntries(A.map(q => [q, len(r, q)])), got = P.setLength(r, id, L[id], 12); typed++; assert.ok(got.room, `${k}, room ${t}: a true size was refused (${lens(r)} -> ${L[id]}; real ${lens(real)})`); if (got.bent) bent++; r = got.room; assert.equal(P.check(r), null);
      const kn = P.known(r); for (const q of A) { const l = len(r, q); if (sure[q] !== 'guess') assert.ok(Math.abs(l - old[q]) < .02, `${k}: a known size moved by itself`); if (kn[q] !== 'guess') assert.ok(Math.abs(l - L[q]) < .02, `${k}: shown as certain but wrong: ${l} for ${L[q]}`); }
    }
    for (const q of A) assert.ok(Math.abs(len(r, q) - L[q]) < .02, `${k}: finished room is wrong`);
  }
  return { rooms, typed, bent };
}
test('true sizes are never refused, and nothing shown as certain is ever wrong: square rooms', () => { const g = trueSizes(false, 40, 4021); assert.ok(g.rooms === 320 && g.typed > 1300, JSON.stringify(g)); });
test('the same for rooms with one slant of two different legs', () => { const g = trueSizes(true, 40, 977); assert.ok(g.rooms > 280 && g.typed > 1500 && g.bent > 100, JSON.stringify(g)); });
test('the largest room: 200 ft across, however it is made, and a room saved larger can only get smaller', () => {
  assert.equal(P.MAX, 2400);
  const r = rect(); assert.equal(P.check(P.make([[0, 0], [2400, 0], [2400, 2400], [0, 2400]])), null, '200 x 200 ft is a room');
  assert.equal(P.check(P.make([[0, 0], [2401, 0], [2401, 120], [0, 120]])).type, 'long', 'one inch more is not');
  // pulling a wall stops at the limit, wherever the finger goes
  for (const d of [-4000, -48000]) { const g = P.grip(r, 1), s = P.slide(r, g, d); assert.ok(Math.abs(P.span(s.room) - 2400) < .2, 'pulled ' + d + ': ' + P.span(s.room)); assert.equal(s.stop.type, 'long'); }
  // pulling it back in is free
  const big = P.slide(r, P.grip(r, 1), -5000).room, back = P.slide(big, P.grip(big, 1), 300); assert.ok(!back.stop); assert.ok(Math.abs(P.span(back.room) - 2100) < .1);
  // typing: a wall longer than the limit is refused, one at the limit is kept
  assert.equal(P.setLength(r, r.w[0].id, 2500, 12).bad && P.setLength(r, r.w[0].id, 2500, 12).bad.type !== undefined, true);
  close(len(P.setLength(r, r.w[0].id, 2400, 12).room, r.w[0].id), 2400);
  // a corner dragged far out is not a room
  assert.equal(P.check(P.moveCorner(r, 2, 4000, 3000)).type, 'long');
  // saved before the rule: 4000 ft wide. It keeps its own size as its limit, can shrink, cannot grow
  const old = P.make([[0, 0], [48000, 0], [48000, 120], [0, 120]]); assert.equal(P.check(old).type, 'long'); old.cap = Math.ceil(P.span(old)); assert.equal(P.check(old), null);
  const g = P.grip(old, 1); assert.equal(P.slide(old, g, -500).stop.type, 'long'); const smaller = P.slide(old, g, 46000); assert.ok(!smaller.stop); assert.ok(Math.abs(P.span(smaller.room) - 2000) < .2);
});
test('an angle that cannot turn the wall after the corner turns the wall before it (a 60° corner at the top left of a T)', () => {
  const r = P.shape('t'), g = P.setAngle(r, 0, 60); assert.ok(g.room, JSON.stringify(g.bad)); assert.equal(P.check(g.room), null);
  const W = P.walls(g.room), a = W[W.length - 1], b = W[0]; close(180 - Math.acos(a.ux * b.ux + a.uy * b.uy) * 180 / Math.PI, 60, 'corner 0');
  close(W[1].len, 60, 'the wall after the corner keeps its length');
});
test('U-57: a split wall becomes one wall again from either piece or its corner, also after a piece was pulled out, keeping doors, notes and sizes', () => {
  const same = (a, b) => a.p.length === b.p.length && b.p.every(p => a.p.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 1e-6)); let n = 0;
  for (const make of [rect, ell]) { const r0 = make(); for (let side = 0; side < r0.p.length; side++) { const L = P.walls(r0)[side].len; for (let t = 12; t <= L - 12; t += 6) {
    const r = P.split(r0, side, t).room, k = r.p.findIndex(p => p.k);
    for (const i of [k - 1, k].map(v => P.mod(v, r.p.length))) { assert.ok(P.splitOf(r, i), `piece ${i}`); for (const f of [P.join, P.dropWall]) { const d = f(r, i); assert.ok(d.room && same(d.room, r0), `${make.name} side ${side} at ${t}: ${f.name} on piece ${i}`); n++; } }
    assert.ok(same(P.join(r, k, true).room, r0), 'the split corner'); assert.ok(same(P.dropCorner(r, k).room, r0), 'deleting the split corner');
    if (make === rect && t % 24 === 0) for (const half of [P.mod(k - 1, r.p.length), k]) for (const pull of [-24, 18]) { const g = P.grip(r, half); const q = P.slide(r, g, pull).room; if (q.p.length === r.p.length) continue;
      for (let i = 0; i < q.p.length; i++) { if (P.splitOf(q, i)) { assert.ok(same(P.join(q, i).room, r0), `pulled ${pull}, piece ${i}`); n++; } if (P.splitOf(q, i, true)) assert.ok(same(P.join(q, i, true).room, r0), `pulled ${pull}, corner ${i}`); } }
  } } }
  assert.ok(n > 100, 'tried ' + n);
  let r = P.split(rect(), 0, 72).room; const W = P.walls(r);
  r = P.clone(r); r.o.push({ id: 'd1', kind: 'door', wall: W[1].id, pos: 20, width: 32, up: 0, tall: 80, hold: 'a' }); r.w[0].note = { text: 'window seat', show: true }; r.w[1].note = { text: 'radiator', show: false }; r.w[0].set = r.w[1].set = true;
  const j = P.join(r, 0).room; assert.equal(j.w.length, 4); const d = j.o.find(o => o.id === 'd1'), w = P.walls(j).find(k => k.id === d.wall); close(P.along(w, d.pos).x, 92, 'the door on the second piece stays where it was'); assert.equal(j.w[0].note.text, 'window seat · radiator', 'both notes stay'); assert.ok(j.w[0].set, 'two typed pieces make a typed wall'); close(P.walls(j)[0].len, 144);
  assert.equal(P.join(rect(), 0).bad.type, 'nosplit', 'a wall that was never split has nothing to join');
});
test('U-57: a second typed size keeps the first where another wall can give; where none can, the first follows and says so', () => {
  const r0 = rect(); let r = P.setLength(r0, r0.w[0].id, 150).room; let g = P.setLength(r, r.w[1].id, 100); assert.deepEqual(lens(g.room), [150, 100, 150, 100]); assert.ok(g.room.w[0].set && g.room.w[1].set, 'both typed');
  g = P.setLength(r, r.w[2].id, 160); assert.deepEqual(lens(g.room), [160, 120, 160, 120]); assert.deepEqual(g.also, [r.w[0].id], 'the opposite typed wall follows, and the page names it'); assert.ok(!g.room.w[0].set && g.room.w[2].set, 'the newer size is the typed one');
  const e0 = ell(); let e = P.setLength(e0, e0.w[0].id, 150).room; e = P.setLength(e, e.w[5].id, 130).room; for (const i of [1, 2, 3, 4]) { const q = P.setLength(e, e.w[i].id, P.walls(e)[i].len + 10).room; close(P.walls(q)[0].len, 150, 'first size kept, wall ' + i); close(P.walls(q)[5].len, 130, 'second size kept, wall ' + i); }
  for (let i = 0; i < 6; i++) assert.ok(!P.grip(e, i).locked, 'every wall of the L slides with two sizes typed, wall ' + i);
});

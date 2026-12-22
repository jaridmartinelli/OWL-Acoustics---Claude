// node --test docs/builder-dds/test/core.test.cjs
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../src/core.js');
const close = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-2, `${m || ''} expected ${b}, got ${a}`);
const len = (r, id) => C.wall(r, id).len;
const rect = (w = 144, h = 120) => C.make([[0, 0], [w, 0], [w, h], [0, h]]);
// L: 144 across the top, a 60 x 48 box missing at the bottom right
const ell = () => C.make([[0, 0], [144, 0], [144, 72], [84, 72], [84, 120], [0, 120]]);
// area worked out a second way: count 1-inch strips
const strips = r => { const p = C.outline(r), b = C.box(r); let s = 0; for (let y = b.y0 + .05; y < b.y1; y += .1) { const xs = []; p.forEach((a, i) => { const c = p[(i + 1) % p.length]; if ((a.y > y) !== (c.y > y)) xs.push(a.x + (y - a.y) / (c.y - a.y) * (c.x - a.x)); }); xs.sort((m, n) => m - n); for (let i = 0; i + 1 < xs.length; i += 2) s += (xs[i + 1] - xs[i]) * .1; } return s; };

test('a drawn outline becomes clockwise whichever way it was drawn', () => {
  const a = C.make([[0, 0], [0, 120], [144, 120], [144, 0]]);
  assert.ok(C.area2(a.v) > 0); assert.equal(C.check(a), null); close(C.area(a), 144 * 120);
});
test('area agrees with an independent strip count, angled corner included', () => {
  let r = ell(); close(C.area(r), 144 * 120 - 60 * 48);
  r = C.setCut(r, 0, 24).room; close(C.area(r), 144 * 120 - 60 * 48 - 288);
  assert.ok(Math.abs(strips(r) - C.area(r)) < 8);
});
test('two sizes finish a four-wall room', () => {
  let r = rect(); const [top, right, bottom, left] = r.w.map(w => w.id);
  assert.deepEqual(C.todo(r), [top, right]);
  r = C.setLength(r, top, 136).room; close(len(r, bottom), 136); assert.equal(C.known(r)[bottom], 'worked');
  assert.deepEqual(C.todo(r), [right]);
  r = C.setLength(r, right, 110.25).room; close(len(r, left), 110.25); assert.deepEqual(C.todo(r), []);
});
test('typing the opposite wall of a box changes both and says so', () => {
  let r = rect(); const [top, , bottom] = r.w.map(w => w.id);
  r = C.setLength(r, top, 136).room; const got = C.setLength(r, bottom, 138);
  close(len(got.room, top), 138); assert.deepEqual(got.also, [top]);
});
test('an L-shape needs four sizes and works out the other two', () => {
  const r = ell(); assert.equal(C.todo(r).length, 4);
});
test('a set size never changes when another one is typed', () => {
  let r = ell(); const id = r.w.map(w => w.id);
  r = C.setLength(r, id[0], 150).room; r = C.setLength(r, id[4], 90).room;
  close(len(r, id[0]), 150); close(len(r, id[4]), 90); close(len(r, id[2]), 60);
  r = C.setLength(r, id[5], 130).room; r = C.setLength(r, id[1], 70).room;
  close(len(r, id[5]), 130); close(len(r, id[1]), 70); close(len(r, id[3]), 60); assert.equal(C.todo(r).length, 0);
});
test('sizes that cannot all be true are offered as a choice', () => {
  let r = ell(); const id = r.w.map(w => w.id);
  r = C.setLength(r, id[0], 150).room; r = C.setLength(r, id[4], 90).room;
  const got = C.setLength(r, id[2], 66); assert.ok(got.ask); assert.equal(got.ask.length, 2);
  for (const c of got.ask) { assert.equal(C.check(c.room), null); close(len(c.room, id[2]), 66); close(len(c.room, id[0]), len(c.room, id[2]) + len(c.room, id[4])); }
});
test('impossible sizes are refused and the room is untouched', () => {
  const r = ell(), id = r.w.map(w => w.id), before = JSON.stringify(r);
  assert.ok(C.setLength(r, id[0], 0).bad); assert.ok(C.setLength(r, id[0], NaN).bad); assert.equal(JSON.stringify(r), before);
});
test('a nook keeps what was measured, and in-line walls stay in line', () => {
  let r = rect(); const [top, right, bottom, left] = r.w.map(w => w.id);
  r = C.setLength(r, top, 144).room; r = C.setLength(r, right, 120).room;
  const s = C.addStep(r, 0, 48, 48, 24); r = s.room; assert.equal(r.w.length, 8);
  close(len(r, bottom), 144); assert.equal(C.known(r)[bottom], 'set'); close(C.area(r), 144 * 120 + 48 * 24);
  const f = r.w.findIndex(w => w.id === s.face), st = C.stepOf(r, f); close(st.depth, 24); assert.ok(st.mid);
  r = C.setLength(r, s.face, 60).room; close(len(r, s.face), 60); close(len(r, bottom), 144);
  const side = r.w[C.mod(f - 1, 8)].id, other = r.w[C.mod(f + 1, 8)].id;
  r = C.setLength(r, side, 30).room; close(len(r, other), 30, 'other side of nook');
  const flat = C.flatten(r, r.w.findIndex(w => w.id === s.face)); assert.equal(flat.room.w.length, 4); close(C.area(flat.room), 144 * 120);
});
test('a bump-out pushed into the corner becomes an L-shape', () => {
  const s = C.addStep(rect(), 0, 96, 48, -36); assert.equal(s.room.w.length, 6); close(C.area(s.room), 144 * 120 - 48 * 36);
  const f = s.room.w.findIndex(w => w.id === s.face); close(C.stepOf(s.room, f).depth, -36); assert.ok(!C.stepOf(s.room, f).mid);
});
test('doors and windows keep the distance to their nearest corner, or stay in the middle', () => {
  let r = rect(); const top = r.w[0].id; let a = C.addOpening(r, 'door', 32, top, 100); r = a.room; const door = a.id;
  a = C.addOpening(r, 'window', 36, r.w[2].id, 54); r = a.room; const win = a.id;
  assert.equal(r.o.find(o => o.id === door).hold, 'b'); assert.equal(r.o.find(o => o.id === win).hold, 'c');
  r = C.setLength(r, top, 180).room;
  const w = C.wall(r, top), o = r.o.find(k => k.id === door); close(w.len - o.pos - o.width, 12);
  const o2 = r.o.find(k => k.id === win); close(o2.pos, 72);
});
test('a wall cannot be made too short for its window', () => {
  let r = rect(); const a = C.addOpening(r, 'window', 60, r.w[0].id, 40); r = a.room;
  const got = C.setLength(r, r.w[0].id, 50); assert.equal(got.bad.type, 'fit');
  const g = C.grip(r, 1), s = C.slide(r, g.nodes, -120); assert.equal(C.check(s.room), null); assert.ok(C.wall(s.room, r.w[0].id).len >= 60 - .1);
});
test('drawing a new way round: nook, cut corner, and through the middle', () => {
  const r = rect();
  let g = C.reshape(r, [{ x: 36, y: 0 }, { x: 36, y: -24 }, { x: 84, y: -24 }, { x: 84, y: 0 }], 0, 36, 0, 84); close(C.area(g.room), 144 * 120 + 48 * 24);
  g = C.reshape(r, [{ x: 96, y: 0 }, { x: 96, y: 48 }, { x: 144, y: 48 }], 0, 96, 1, 48); close(C.area(g.room), 144 * 120 - 48 * 48); assert.equal(g.room.w.length, 6);
  g = C.reshape(r, [{ x: 144, y: 48 }, { x: 96, y: 48 }, { x: 96, y: 0 }], 1, 48, 0, 96); close(C.area(g.room), 144 * 120 - 48 * 48);
  g = C.reshape(r, [{ x: 84, y: 0 }, { x: 84, y: -24 }, { x: 36, y: -24 }, { x: 36, y: 0 }], 0, 84, 0, 36); close(C.area(g.room), 144 * 120 + 48 * 24);
});
test('magnets hold, let go without a jump, and leave every spot beside them reachable', () => {
  const m = [{ v: 50, p: 5 }], px = 2; let last = -Infinity;
  for (let raw = 20; raw <= 80; raw += .05) { const { v } = C.pull(raw, m, px); assert.ok(v >= last - 1e-9 && v - last < .3 || last === -Infinity, 'jump at ' + raw); last = v; }
  assert.equal(C.pull(53, m, px).v, 50); assert.ok(C.pull(53, m, px).hit); close(C.pull(70, m, px).v, 70);
  const got = new Set(); for (let raw = 30; raw <= 70; raw += .02) got.add(Math.round(C.pull(raw, m, px).v)); for (let k = 40; k <= 60; k++) assert.ok(got.has(k), 'cannot reach ' + k);
  assert.equal(C.pull(50.4, m, px, 0).v, 50.4);
});
test('the magnet list: middle, even gaps, same gap, in line across the room', () => {
  let r = rect(); r = C.addOpening(r, 'window', 36, r.w[2].id, 20).room; const a = C.addOpening(r, 'door', 32, r.w[0].id, 10); r = a.room;
  const b = C.addOpening(r, 'window', 36, r.w[0].id, 80); r = b.room; const w = C.wall(r, r.w[0].id), o = r.o.find(k => k.id === b.id);
  const kinds = new Set(C.openingMags(r, w, o, 12).map(m => m.kind)); for (const k of ['middle', 'even', 'same', 'across', 'unit']) assert.ok(kinds.has(k), k);
});
test('angled corner: floor position of a door does not move, too big is refused', () => {
  let r = rect(); const a = C.addOpening(r, 'door', 32, r.w[0].id, 60); r = a.room; const p0 = C.along(C.wall(r, r.w[0].id), 60);
  const g = C.setCut(r, 0, 24); const o = g.room.o[0], p1 = C.along(C.wall(g.room, o.wall), o.pos); close(p0.x, p1.x);
  assert.ok(C.setCut(r, 0, 70).bad); const c = g.room; const id = 'c' + c.v[0].id; close(len(c, id), 24 * Math.SQRT2);
  close(len(C.setLength(c, id, 40).room, id), 40);
});
test('numbers read like a tape measure', () => {
  assert.equal(C.fmt(136.25), '11 ft 4¼ in'); assert.equal(C.fmt(132), '11 ft'); assert.equal(C.fmt(132.5), '11 ft ½ in'); assert.equal(C.fmt(7), '7 in'); assert.equal(C.fmt(143.99), '12 ft'); assert.equal(C.fmt(100 / 2.54, true), '1.00 m'); assert.equal(C.fmt(0), '0 in');
});
test('2,000 random edits never leave a broken room', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; let r = rect(), done = 0;
  for (let k = 0; k < 2000; k++) {
    const ws = C.walls(r), w = ws[Math.floor(rnd() * ws.length)], t = rnd(); let next = null;
    if (t < .3) { const g = C.setLength(r, w.id, 12 + rnd() * 200); next = g.room || (g.ask && g.ask[0].room); }
    else if (t < .5) { const g = C.grip(r, w.i); if (!g.locked) next = C.tidy(C.slide(r, g.nodes, (rnd() - .5) * 80).room); }
    else if (t < .6 && r.w.length < 14 && !w.cut) { const g = C.addStep(r, w.i, rnd() * w.len * .5, 12 + rnd() * 40, (rnd() - .5) * 60); next = g.room; }
    else if (t < .7) { const g = C.flatten(r, w.i); next = g.room; }
    else if (t < .85 && r.o.length < 6) { const g = C.addOpening(r, rnd() < .5 ? 'door' : 'window', 24 + rnd() * 20, w.id, rnd() * w.len); next = g && g.room; }
    else if (t < .93) { const g = C.setCut(r, Math.floor(rnd() * r.v.length), rnd() < .4 ? 0 : 6 + rnd() * 20); next = g.room; }
    else { const c = C.clone(r); c.w.forEach(q => q.set = false); next = c; }
    if (!next) continue; done++;
    assert.equal(C.check(next), null, 'edit ' + k); assert.ok(C.area2(C.outline(next)) > 0); r = next;
    const b = C.box(r); if (b.x1 - b.x0 > 700 || b.y1 - b.y0 > 700) r = rect();
  }
  assert.ok(done > 800, 'only ' + done);
});

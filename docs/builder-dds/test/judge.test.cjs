// node --test test/judge.test.cjs — does the test page judge a finished room correctly?
const test = require('node:test'), assert = require('node:assert'), C = require('../src/core.js'), J = require('../src/judge.js');
const L = [[0, 0], [122, 0], [122, 53], [196, 53], [196, 151], [0, 151]];
const turn = (pts, q) => { let p = pts; for (let k = 0; k < q; k++) p = p.map(([x, y]) => [-y, x]); return p; };
const put = (room, kind, i, pos, width) => C.addOpening(room, kind, width, room.w[i].id, pos).room;
const same = (pts, at = 0) => { const p = [...pts.slice(at), ...pts.slice(0, at)]; return C.make(p); };

test('the same room is right, whichever corner or side it was started from', () => {
  const goal = put(C.make(L), 'door', 4, 121, 32);
  for (let q = 0; q < 4; q++) for (let s = 0; s < 6; s++) { const r = same(turn(L, q), s), i = r.w.findIndex((_, k) => Math.abs(Math.abs(C.run(r, k)) - 196) < .01); const k = J.compare(goal, put(r, 'door', i, 121, 32)); assert.deepStrictEqual([k.right, k.bad, k.mirrored], [true, 0, undefined], `turned ${q}, started ${s}`); }
});
test('a mirrored room is reported as mirrored, not as wrong sizes', () => {
  const goal = C.make(L), k = J.compare(goal, C.make(L.map(([x, y]) => [-x, y]))); assert.strictEqual(k.mirrored, true); assert.strictEqual(k.sizes.length, 0); assert.strictEqual(k.right, false);
});
test('a plain box with the door on the other side of the middle is a door in the wrong place, or a mirrored plan', () => {
  const box = [[0, 0], [170, 0], [170, 126], [0, 126]], goal = put(put(C.make(box), 'door', 2, 101, 32), 'window', 0, 62, 48), a = put(put(C.make(box), 'door', 2, 90, 32), 'window', 0, 62, 48);
  const k = J.compare(goal, a); assert.strictEqual(k.right, false); assert.strictEqual(k.open.find(o => o.kind === 'door').off, 11);
  const m = J.compare(goal, put(put(C.make(box), 'door', 2, 37, 32), 'window', 0, 60, 48)); assert.strictEqual(m.mirrored, true);
});
test('wrong sizes are listed with both numbers', () => {
  const k = J.compare(C.make(L), C.make([[0, 0], [120, 0], [120, 53], [196, 53], [196, 151], [0, 151]])); assert.strictEqual(k.right, false); assert.deepStrictEqual(k.sizes.map(s => [s.want, s.got]).sort(), [[122, 120], [74, 76]].sort());
});
test('missing, extra and misplaced doors and windows', () => {
  const box = C.make([[0, 0], [170, 0], [170, 126], [0, 126]]), goal = put(put(box, 'door', 2, 101, 32), 'window', 0, 62, 48);
  assert.strictEqual(J.compare(goal, put(box, 'door', 2, 101, 32)).open.find(o => o.kind === 'window').gone, true);
  assert.deepStrictEqual(J.compare(goal, put(put(goal, 'window', 1, 10, 48), 'door', 3, 10, 32)).extra.sort(), ['door', 'window']);
  assert.strictEqual(J.compare(goal, put(put(box, 'door', 2, 101, 32), 'window', 1, 40, 48)).open.find(o => o.kind === 'window').wall, true);
  assert.strictEqual(J.compare(goal, put(put(box, 'door', 2, 101, 30), 'window', 0, 62, 48)).open.find(o => o.kind === 'door').wide, -2);
});
test('another shape, or no room at all', () => { assert.deepStrictEqual(J.compare(C.make(L), C.make([[0, 0], [196, 0], [196, 151], [0, 151]])).shape, [6, 4]); assert.strictEqual(J.compare(C.make(L), null).none, true); });
test('a quarter of an inch is close enough, half an inch is not', () => { const b = v => C.make([[0, 0], [v, 0], [v, 126], [0, 126]]); assert.strictEqual(J.compare(b(170), b(170.25)).right, true); assert.strictEqual(J.compare(b(170), b(170.5)).right, false); });

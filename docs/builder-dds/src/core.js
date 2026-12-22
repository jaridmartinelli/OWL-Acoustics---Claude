/* Room rules shared by both prototypes: shape, sizes, openings, magnets. No screen code in here.
   Lengths are inches, inside face to inside face. x goes right, y goes down, corners run clockwise.
   room = { v:[{id,x,y,cut,cutSet}], w:[{id,set}], o:[{id,kind,wall,pos,width,flip,hold}] }
   wall i runs from corner i to corner i+1, so its left end is on your left when you face it from inside. */
const Core = (() => {
  const EPS = 1e-3, MIN = 4;
  const mod = (i, n) => ((i % n) + n) % n;
  const clone = o => JSON.parse(JSON.stringify(o));
  const nid = p => p + Math.random().toString(36).slice(2, 8);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < EPS * 5;

  /* ---------- shape ---------- */
  const area2 = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0);

  function cleanPts(src) {
    const p = src.map(q => ({ x: q.x, y: q.y }));
    for (let again = true; again && p.length > 2;) {
      again = false;
      for (let i = 0; i < p.length; i++) {
        const a = p[mod(i - 1, p.length)], b = p[i], c = p[mod(i + 1, p.length)];
        const twin = Math.hypot(a.x - b.x, a.y - b.y) < EPS;
        const bend = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
        if (twin || Math.abs(bend) < EPS) { p.splice(i, 1); again = true; break; }
      }
    }
    return p;
  }

  function make(pts) {
    const p = cleanPts(pts.map(a => Array.isArray(a) ? { x: a[0], y: a[1] } : a));
    if (area2(p) < 0) p.reverse();
    return { v: p.map(q => ({ id: nid('v'), x: q.x, y: q.y, cut: 0, cutSet: false })), w: p.map(() => ({ id: nid('w'), set: false })), o: [] };
  }

  // walls alternate across / down; a wall squeezed to nothing mid-drag still knows which it is
  function across(room, j) {
    const v = room.v, n = v.length;
    for (let i = 0; i < n; i++) {
      const b = v[mod(i + 1, n)], dx = Math.abs(b.x - v[i].x), dy = Math.abs(b.y - v[i].y);
      if (dx + dy > EPS) return (dx > dy) === (mod(i - j, 2) === 0);
    }
    return j % 2 === 0;
  }
  const at = (room, j) => across(room, j) ? room.v[j].y : room.v[j].x;
  const run = (room, j) => { const a = room.v[j], b = room.v[mod(j + 1, room.v.length)]; return across(room, j) ? b.x - a.x : b.y - a.y; };
  const sense = (room, j) => { const r = run(room, j); return r > EPS ? 1 : r < -EPS ? -1 : 0; };

  // every wall you can stand in front of, clockwise, angled corners included
  function walls(room) {
    const n = room.v.length, out = [];
    const add = (o, a, b) => {
      const len = Math.hypot(b.x - a.x, b.y - a.y); if (len < EPS) return;
      const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
      out.push({ ...o, a, b, len, ux, uy, nx: -uy, ny: ux });          // n points into the room
    };
    for (let i = 0; i < n; i++) {
      const A = room.v[i], B = room.v[mod(i + 1, n)], P = room.v[mod(i - 1, n)];
      const L = Math.hypot(B.x - A.x, B.y - A.y) || 1, M = Math.hypot(A.x - P.x, A.y - P.y) || 1;
      const a = { x: A.x + (B.x - A.x) / L * A.cut, y: A.y + (B.y - A.y) / L * A.cut };
      const b = { x: B.x - (B.x - A.x) / L * B.cut, y: B.y - (B.y - A.y) / L * B.cut };
      if (A.cut > 0) add({ id: 'c' + A.id, i, cut: true }, { x: A.x - (A.x - P.x) / M * A.cut, y: A.y - (A.y - P.y) / M * A.cut }, a);
      add({ id: room.w[i].id, i, cut: false }, a, b);
    }
    return out;
  }
  const index = list => Object.fromEntries(list.map(w => [w.id, w]));
  const wall = (room, id) => walls(room).find(w => w.id === id);
  const outline = room => walls(room).flatMap(w => [w.a]);
  const area = room => Math.abs(area2(outline(room))) / 2;
  const along = (w, d) => ({ x: w.a.x + w.ux * d, y: w.a.y + w.uy * d });
  function box(room) {
    const xs = room.v.map(p => p.x), ys = room.v.map(p => p.y);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }

  /* ---------- is this a real room? null = yes ---------- */
  function segGap(p, q, r, s) {
    const d = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const a = d(p, q, r), b = d(p, q, s), c = d(r, s, p), e = d(r, s, q);
    if (((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) && ((c > EPS && e < -EPS) || (c < -EPS && e > EPS))) return 0;
    const pd = (p0, a0, b0) => { const vx = b0.x - a0.x, vy = b0.y - a0.y, t = clamp(((p0.x - a0.x) * vx + (p0.y - a0.y) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(p0.x - a0.x - vx * t, p0.y - a0.y - vy * t); };
    return Math.min(pd(p, r, s), pd(q, r, s), pd(r, p, q), pd(s, p, q));
  }
  function check(room) {
    const base = cleanPts(room.v);
    if (base.length < 4 || area2(base) <= 0) return { type: 'cross' };
    for (let i = 0; i < base.length; i++) { const b = base[(i + 1) % base.length]; if (Math.hypot(b.x - base[i].x, b.y - base[i].y) < MIN - EPS) return { type: 'short' }; }
    const n = room.v.length;
    for (let i = 0; i < n; i++) { const c = room.v[i].cut + room.v[mod(i + 1, n)].cut; if (c > 0 && Math.abs(run(room, i)) - c < MIN - EPS) return { type: 'cut' }; }
    const p = cleanPts(outline(room)), m = p.length;
    for (let i = 0; i < m; i++) for (let j = i + 2; j < m; j++) {
      if (i === 0 && j === m - 1) continue;
      if (segGap(p[i], p[(i + 1) % m], p[j], p[(j + 1) % m]) < MIN - EPS) return { type: 'cross' };
    }
    const W = index(walls(room)), by = {};
    for (const o of room.o) {
      const w = W[o.wall];
      if (!w || o.pos < -EPS * 5 || o.pos + o.width > w.len + EPS * 5) return { type: 'fit', o: o.id };
      (by[o.wall] = by[o.wall] || []).push(o);
    }
    for (const k in by) { const s = by[k].sort((a, b) => a.pos - b.pos); for (let i = 1; i < s.length; i++) if (s[i].pos < s[i - 1].pos + s[i - 1].width - EPS * 5) return { type: 'fit', o: s[i].id }; }
    return null;
  }

  /* ---------- sizes ----------
     Every size is a sum of wall positions (one number per wall) and corner cuts. Which other sizes are known follows
     from the sizes that are set and from walls that are in line. Everything else is a guess and is shown as one. */
  const ids = room => room.w.flatMap((w, i) => room.v[i].cut > 0 ? ['c' + room.v[i].id, w.id] : [w.id]);
  const holder = (room, id) => id[0] === 'c' ? room.v.find(v => 'c' + v.id === id) : room.w.find(w => w.id === id);
  const isSet = (room, id) => holder(room, id)[id[0] === 'c' ? 'cutSet' : 'set'];
  const mark = (room, id, on) => { holder(room, id)[id[0] === 'c' ? 'cutSet' : 'set'] = on; return room; };
  const one = (n, k) => { const r = new Array(2 * n).fill(0); r[k] = 1; return r; };
  const dot = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return s; };
  function rowOf(room, id) {                                                          // positions 0..n-1, corner cuts n..2n-1
    const n = room.w.length; if (id[0] === 'c') return one(n, n + room.v.findIndex(v => 'c' + v.id === id));
    const i = room.w.findIndex(w => w.id === id), j = mod(i + 1, n), s = sense(room, i), r = one(n, j); r[j] = s; r[mod(i - 1, n)] -= s;
    if (room.v[i].cut > 0) r[n + i] = -1; if (room.v[j].cut > 0) r[n + j] = -1; return r;
  }
  function facts(rows = []) {
    const kept = [], raw = [];
    const rest = r => { r = r.slice(); for (const [p, q] of kept) { const f = r[p]; if (f) for (let k = 0; k < r.length; k++) r[k] -= f * q[k]; } return [r.findIndex(v => Math.abs(v) > 1e-7), r]; };
    const me = { raw, has: r => rest(r)[0] < 0, add: r => { const [p, q] = rest(r); if (p < 0) return false; const f = q[p]; kept.push([p, q.map(v => v / f)]); raw.push(r); return true; } };
    rows.forEach(me.add); return me;
  }
  const setRows = (room, skip) => ids(room).filter(id => id !== skip && isSet(room, id)).map(id => rowOf(room, id));
  function inLine(room, last) {                                                       // walls that lie in one line and face the same way
    const n = room.w.length, first = [], late = [];
    for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b += 2) if (sense(room, a) && sense(room, a) === sense(room, b) && Math.abs(at(room, a) - at(room, b)) < EPS) { const r = one(n, a); r[b] = -1; (a === last || b === last ? late : first).push(r); }
    return [...first, ...late];
  }
  function known(room) {
    const f = facts([...setRows(room), ...inLine(room)]);
    return Object.fromEntries(ids(room).map(id => [id, isSet(room, id) ? 'set' : f.has(rowOf(room, id)) ? 'worked' : 'guess']));
  }
  // the lengths that still have to be measured, in walking order; the rest work themselves out
  function todo(room, from) {
    const f = facts([...setRows(room), ...inLine(room)]), order = ids(room), s = Math.max(0, order.indexOf(from));
    return order.map((_, k) => order[(s + k) % order.length]).filter(id => f.add(rowOf(room, id)));
  }
  // before the shape changes, write down what was already worked out, so nothing measured is forgotten
  function bank(room) { const r = clone(room), k = known(room); for (const id in k) if (k[id] === 'worked') mark(r, id, true); return r; }

  // doors and windows keep their distance to the corner they were nearest to, or stay in the middle; if that no longer fits they move up
  function refit(before, after) {
    const A = index(walls(before)), B = index(walls(after)), by = {};
    for (const o of after.o) {
      const a = A[o.wall], b = B[o.wall]; if (!a || !b) continue;
      const d = b.len - a.len; if (Math.abs(d) < EPS) continue;
      if (o.hold === 'c') o.pos = (b.len - o.width) / 2; else if (o.hold === 'b') o.pos += d;
      by[o.wall] = b;
    }
    for (const id in by) moveUp(before, after, by[id]); return after;
  }
  function moveUp(before, after, w) {
    const was = id => before.o.find(o => o.id === id).pos, os = after.o.filter(o => o.wall === w.id).sort((a, b) => was(a.id) - was(b.id));
    let e = 0; for (const o of os) { o.pos = Math.max(o.pos, e); e = o.pos + o.width; }
    e = w.len; for (const o of os.reverse()) { o.pos = Math.min(o.pos, e - o.width); e = o.pos; }
  }
  function holdOf(w, o) {
    const l = o.pos, r = w.len - o.pos - o.width;
    return Math.abs(l - r) < .3 ? 'c' : l <= r ? 'a' : 'b';
  }
  // the shortest a wall can get with its doors and windows where they are, or with them moved up against each other
  function shortest(room, id, packed) {
    const os = room.o.filter(o => o.wall === id); if (!os.length) return MIN;
    if (packed) return Math.max(MIN, os.reduce((s, o) => s + o.width, 0));
    const len = wall(room, id).len, top = (h, f) => Math.max(0, ...os.filter(o => o.hold === h).map(f)), l = top('a', o => o.pos + o.width), r = top('b', o => len - o.pos), c = top('c', o => o.width);
    return Math.max(MIN, c ? 2 * Math.max(l, r) + c : l + r);
  }
  function gauss(M, wide) {                                                           // solves in place, returns which row holds which unknown
    const piv = []; let k = 0;
    for (let c = 0; c < wide && k < M.length; c++) {
      let p = k; for (let a = k + 1; a < M.length; a++) if (Math.abs(M[a][c]) > Math.abs(M[p][c])) p = a;
      if (Math.abs(M[p][c]) < 1e-12) continue;
      const t = M[k]; M[k] = M[p]; M[p] = t; const f = M[k][c]; for (let b = c; b <= wide; b++) M[k][b] /= f;
      for (let a = 0; a < M.length; a++) if (a !== k && M[a][c]) { const g = M[a][c]; for (let b = c; b <= wide; b++) M[a][b] -= g * M[k][b]; }
      piv[c] = k++;
    }
    return piv;
  }
  /* Give one size a new value. What is set stays, walls in line stay in line, and the guesses give way in proportion, like
     a drawing that is rescaled: none of them turns round, gets too short for its doors, or lets two walls cross.
     returns {room} | {locked:true} when set sizes fix it | {tight:true} when there is no way to make it fit */
  function fit(room, id, L, packed, loose) {
    const n = room.w.length, m = 2 * n, q = rowOf(room, id), i = room.w.findIndex(w => w.id === id), f = facts(setRows(room, id));
    if (f.has(q)) return { locked: true };
    for (const t of inLine(room, i < 0 ? -1 : mod(i + 1, n))) if (!facts([...f.raw, t]).has(q)) f.add(t);
    f.add(one(n, 0)); f.add(one(n, 1)); room.v.forEach((v, k) => { if (!(v.cut > 0)) f.add(one(n, n + k)); });
    const R = [...f.raw.map(r => [...r, 0]), [...q, 1]], piv = gauss(R, m), all = [...Array(m).keys()], free = all.filter(c => piv[c] === undefined);
    const D = all.map(c => piv[c] === undefined ? 0 : R[piv[c]][m]), N = free.map(k => all.map(c => c === k ? 1 : piv[c] === undefined ? 0 : -R[piv[c]][k]));
    const X = all.map(k => k < n ? at(room, k) : room.v[k - n].cut), give = [], side = k => { const j = room.w.findIndex(w => w.id === k); return (j % 2 * 2 + 1) * sense(room, j); };
    const add = (g, min, w) => { const t = dot(g, D), h = N.map(v => dot(g, v)); if (Math.abs(t) > 1e-9 || h.some(v => Math.abs(v) > 1e-9)) give.push({ s: dot(g, X) - min + 8e-4, t, h, w }); };
    for (const k of ids(room)) if (k !== id) k[0] === 'c' ? add(rowOf(room, k), Math.max(1, room.o.some(o => o.wall === k) ? shortest(room, k, packed) / Math.SQRT2 : 0), 1) : add(rowOf(room, k), shortest(room, k, packed), i >= 0 && side(k) === side(id) ? 30 : 1);
    if (!loose) for (let a = 0; a < n; a++) for (let b = a + 4; b < n; b += 2) {      // walls that face each other keep their order
      if (a + n - b === 2) continue; const e = k => [at(room, mod(k - 1, n)), at(room, mod(k + 1, n))].sort((x, y) => x - y), [p, r] = e(a), [s, u] = e(b); if (Math.min(r, u) - Math.max(p, s) < EPS) continue;
      const g = one(n, b), d = Math.sign(X[b] - X[a]); g[b] = d; g[a] = -d; add(g, MIN, .05);
    }
    const F = N.length; let now = dot(q, X);
    for (let guard = 0; Math.abs(L - now) > 1e-9; guard++) {
      let d = L > now ? Math.min(L - now, now * .15 + 1) : Math.max(L - now, -now * .13 - .2), y, rate; const stiff = new Set();
      for (let more = true; more;) {                                                  // what is already short may grow freely but hardly shrink
        const M = N.map((_, a) => { const r = new Array(F + 1).fill(0); r[a] = 1e-9; return r; }); more = false;
        for (const e of give) { const c = e.w / Math.max(e.s, stiff.has(e) ? 1e-7 : 3); for (let a = 0; a < F; a++) if (e.h[a]) { for (let b = 0; b < F; b++) M[a][b] += c * e.h[a] * e.h[b]; M[a][F] -= c * e.h[a] * e.t; } }
        const pv = gauss(M, F); y = N.map((_, a) => pv[a] === undefined ? 0 : M[pv[a]][F]); rate = give.map(e => e.t + dot(e.h, y));
        give.forEach((e, k) => { if (e.s < 3 && !stiff.has(e) && rate[k] * d < -1e-9) { stiff.add(e); more = true; } });
      }
      give.forEach((e, k) => { const v = -rate[k] * Math.sign(d), most = e.s > 1e-3 ? e.s / 2 : 1e-4; if (v * Math.abs(d) > most) d = Math.sign(d) * most / v; });
      if (Math.abs(d) < 2e-4 && Math.abs(L - now) > 1e-3 || guard > 200) return { tight: true };
      now += d; give.forEach((e, k) => { e.s += rate[k] * d; }); for (let c = 0; c < m; c++) { let v = D[c]; for (let a = 0; a < F; a++) v += N[a][c] * y[a]; X[c] += v * d; }
    }
    const r = clone(room), key = [0, 1].map(j => across(room, j) ? 'y' : 'x');
    for (let j = 0; j < n; j++) { r.v[j][key[j % 2]] = X[j]; r.v[mod(j + 1, n)][key[j % 2]] = X[j]; r.v[j].cut = Math.max(0, X[n + j]); }
    refit(room, r); return check(r) ? { tight: true, cross: true } : { room: r };
  }
  // when only guesses across the other way are in the way, move those aside first
  function makeWay(room, id, L) {
    for (const packed of [false, true]) { const g = fit(room, id, L, packed); if (!g.tight) return g; }
    const bare = fit(room, id, L, true, true); if (!bare.cross) return bare;
    const kn = known(room), other = ids(room).filter(k => k !== id && kn[k] === 'guess');
    for (const f of [.6, 1.6, .35, 2.6, .2, 4]) for (const k of other) { const a = fit(room, k, dot(rowOf(room, k), room.v.map((_, j) => at(room, j)).concat(room.v.map(v => v.cut))) * f, true); if (!a.room) continue; const g = fit(a.room, id, L, true); if (g.room) return g; }
    return { tight: true };
  }
  // guesses that had to give way end on a whole foot again, so they do not look like something that was measured
  function neat(before, room, unit) {
    const was = index(walls(before)), soft = []; let r = room;
    for (const id of todo(room)) {
      const l = wall(r, id).len, to = Math.max(unit / 2, Math.round(l / unit) * unit); if (was[id] && Math.abs(was[id].len - l) < EPS) continue;
      const g = Math.abs(to - l) < EPS ? { room: clone(r) } : fit(r, id, id[0] === 'c' ? to / Math.SQRT2 : to); if (g.room) { r = mark(g.room, id, true); soft.push(id); }
    }
    for (const id of soft) mark(r, id, false); return r;
  }
  // unit: guesses that change are rounded to it; leave it out while something is still moving
  // returns {room} | {room, also:[wall ids that followed]} | {ask:[choices]} | {bad:{type}}
  function setLength(room, id, L, unit) {
    if (!(L >= MIN - EPS)) return { bad: { type: 'short' } };
    const now = wall(room, id).len, goal = id[0] === 'c' ? L / Math.SQRT2 : L, done = r => { delete r.free; mark(r, id, true); return unit ? neat(room, r, unit) : r; };
    if (Math.abs(now - L) < EPS) { const r = clone(room); return { room: known(r)[id] === 'guess' ? done(r) : r }; }
    if (L < shortest(room, id, true) - EPS && room.o.some(o => o.wall === id)) return { bad: { type: 'fit' } };
    if (room.free) {                                                                  // the first size sets the scale of a drawing
      const r = clone(room), k = L / now; r.v.forEach(v => { v.x *= k; v.y *= k; v.cut *= k; }); r.o.forEach(o => { o.pos = (o.pos + o.width / 2) * k - o.width / 2; });
      for (const w of walls(r)) moveUp(room, r, w); if (!check(r)) return { room: done(r) };
    }
    const got = makeWay(room, id, goal); if (got.room) return { room: done(got.room) };
    const rivals = [];
    for (const k of ids(room)) if (k !== id && isSet(room, k)) {
      const g = makeWay(mark(clone(room), k, false), id, goal); if (g.room) rivals.push({ id: k, from: wall(room, k).len, to: wall(g.room, k).len, room: done(g.room) });
    }
    if (!rivals.length) return { bad: { type: 'cross' } };
    if (got.locked && rivals.length === 1 && Math.abs(rivals[0].from - now) < EPS && Math.abs(rivals[0].to - L) < EPS) return { room: rivals[0].room, also: [rivals[0].id] };
    return { ask: rivals };
  }
  function tidy(room) {
    if (cleanPts(room.v).length === room.v.length) return room;
    return fromPath(room, room.v).room;
  }

  /* ---------- moving a wall by hand ----------
     Walls joined by set sizes move as one block, and walls in line go with them. */
  function reach(room, from, ties) {
    const n = room.w.length, seen = new Set(), q = [mod(from, n)];
    while (q.length) {
      const j = q.pop(); if (seen.has(j)) continue; seen.add(j);
      for (const s of [1, -1]) if (room.w[mod(j + s, n)].set) q.push(mod(j + 2 * s, n));
      if (ties) for (let k = mod(j, 2); k < n; k += 2) if (!seen.has(k) && Math.abs(at(room, k) - at(room, j)) < EPS && sense(room, k) === sense(room, j)) q.push(k);
    }
    return seen;
  }
  function shift(room, nodes, d) {
    const n = room.v.length;
    for (const j of nodes) { const k = across(room, j) ? 'y' : 'x'; const a = room.v[j], b = room.v[mod(j + 1, n)]; a[k] += d; b[k] += d; }
  }
  // the walls that travel together when you pull wall i, or locked when every size on that line is set
  function grip(room, i) { const nodes = reach(room, i, true); return { nodes, locked: nodes.size === room.w.length / 2 }; }
  // move a block as far as the room allows; what comes back is always a valid room
  function slide(room, nodes, d) {
    const go = x => { const r = clone(room); shift(r, nodes, x); return refit(room, r); };
    let r = go(d), no = check(r); if (!no) return { room: r, d };
    let lo = 0, hi = d; for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; check(go(m)) ? hi = m : lo = m; }
    return { room: go(lo), d: lo, stop: no };
  }

  /* ---------- changing the shape ---------- */
  const onLine = (a, b, c, d) => {                 // same line, same direction
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / l, uy = (b.y - a.y) / l;
    const off = p => Math.abs((p.x - a.x) * -uy + (p.y - a.y) * ux);
    return off(c) < EPS * 5 && off(d) < EPS * 5 && (d.x - c.x) * ux + (d.y - c.y) * uy > 0;
  };
  function fromPath(old, pts) {
    const p = cleanPts(pts); if (p.length < 4) return { room: old, lost: [] };
    if (area2(p) < 0) p.reverse();
    const r = make(p), n = r.v.length, used = new Set(), m = old.v.length; if (old.free) r.free = 1;
    for (let i = 0; i < n; i++) {
      const a = r.v[i], b = r.v[mod(i + 1, n)], len = Math.hypot(b.x - a.x, b.y - a.y); let best = null, most = EPS;
      old.w.forEach((w, k) => {
        const c = old.v[k], d = old.v[mod(k + 1, m)]; if (used.has(w.id) || !onLine(a, b, c, d)) return;
        const t = q => ((q.x - a.x) * (b.x - a.x) + (q.y - a.y) * (b.y - a.y)) / len, o = Math.min(len, t(d)) - Math.max(0, t(c));
        if (o > most) { most = o; best = { w, l: Math.hypot(d.x - c.x, d.y - c.y) }; }
      });
      if (best) { used.add(best.w.id); r.w[i] = { id: best.w.id, set: best.w.set && Math.abs(best.l - len) < EPS * 5 }; }
      const twin = old.v.find(q => near(q, a)); if (twin) Object.assign(r.v[i], { id: twin.id, cut: twin.cut, cutSet: twin.cutSet });
    }
    const n2 = r.v.length;
    for (let i = 0; i < n2; i++) if (r.v[i].cut + r.v[mod(i + 1, n2)].cut > Math.abs(run(r, i)) - MIN) { r.v[i].cut = r.v[mod(i + 1, n2)].cut = 0; for (const k of [i - 1, i, i + 1]) r.w[mod(k, n2)].set = false; }
    const A = index(walls(old)), B = walls(r), lost = [];
    for (const o of old.o) {
      const w = A[o.wall]; if (!w) { lost.push(o); continue; }
      const c = along(w, o.pos + o.width / 2); let best = null;
      for (const k of B) {
        if (k.ux * w.ux + k.uy * w.uy < .999 || k.len < o.width - EPS) continue;
        const s = (c.x - k.a.x) * k.ux + (c.y - k.a.y) * k.uy; if (s < -EPS || s > k.len + EPS) continue;
        const free = spans(r, k, o.width), pos = into(free, s - o.width / 2); if (pos === null) continue;
        const score = Math.abs((c.x - k.a.x) * k.nx + (c.y - k.a.y) * k.ny) * 4 + Math.abs(pos - (s - o.width / 2));
        if (!best || score < best.score) best = { k, pos, score };
      }
      if (best) { const q = { ...o, wall: best.k.id, pos: best.pos }; q.hold = holdOf(best.k, q); r.o.push(q); } else lost.push(o);
    }
    return { room: r, lost };
  }
  // depth > 0: that part goes back. depth < 0: it sticks out into the room.
  function addStep(room, i, from, width, depth) {
    const r0 = bank(room), n = r0.v.length, A = r0.v[i], B = r0.v[mod(i + 1, n)], L = Math.hypot(B.x - A.x, B.y - A.y);
    const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, P = d => ({ x: A.x + ux * d, y: A.y + uy * d });
    const out = q => ({ x: q.x + uy * depth, y: q.y - ux * depth }), p = P(from), q = P(from + width), p2 = out(p), q2 = out(q);
    const pts = []; r0.v.forEach((v, k) => { pts.push(v); if (k === i) pts.push(p, p2, q2, q); });
    const got = fromPath(r0, pts), no = check(got.room); if (no) return { bad: no };
    const face = walls(got.room).find(w => near(w.a, p2) || near(w.b, q2));
    return { room: got.room, lost: got.lost, face: face && face.id };
  }
  // is wall i a part that goes back or sticks out compared with the wall in line with it?
  function stepOf(room, i) {
    const n = room.w.length; if (n < 6) return null;
    const s = sense(room, i), p = mod(i - 2, n), q = mod(i + 2, n), a = sense(room, p) === s, b = sense(room, q) === s;
    if (!a && !b) return null;
    const gp = Math.abs(at(room, i) - at(room, p)), gq = Math.abs(at(room, i) - at(room, q)), ref = a && b ? (gp <= gq ? p : q) : a ? p : q;
    const dir = across(room, i) ? -s : s;                                             // which way is outside
    return { ref, mid: a && b, depth: (at(room, i) - at(room, ref)) * dir };
  }
  function flatten(room, i) {
    const st = stepOf(room, i); if (!st) return { bad: { type: 'short' } };
    const r0 = bank(room), r = clone(r0); shift(r, [i], at(room, st.ref) - at(room, i));
    r.w.forEach((w, k) => { if (Math.abs(run(r, k) - run(r0, k)) > EPS) w.set = false; });      // a wall that got longer or shorter is no longer the measured one
    const got = fromPath(r, r.v), no = check(got.room); return no ? { bad: no } : got;
  }
  function setCut(room, k, leg) {
    const r = bank(room), n = r.v.length, d = leg - r.v[k].cut, next = r.w[k].id;
    r.v[k].cut = Math.max(0, leg); r.v[k].cutSet = r.w[k].set = r.w[mod(k - 1, n)].set = false;   // these sizes are different now
    for (const o of r.o) if (o.wall === next) o.pos -= d;                              // stays where it is on the floor
    r.o = r.o.filter(o => leg > 0 || o.wall !== 'c' + r.v[k].id);
    const no = check(r); return no ? { bad: no } : { room: r, lost: room.o.length - r.o.length, n };
  }
  // the nearest wall to a point, with the distance along it from its corner
  function nearest(room, p, max = Infinity) {
    let best = null; const n = room.v.length;
    for (let i = 0; i < n; i++) {
      const a = room.v[i], b = room.v[mod(i + 1, n)], L = Math.hypot(b.x - a.x, b.y - a.y); if (L < EPS) continue;
      const t = clamp(((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / L, 0, L);
      const x = a.x + (b.x - a.x) / L * t, y = a.y + (b.y - a.y) / L * t, d = Math.hypot(p.x - x, p.y - y);
      if (d < max && (!best || d < best.d)) best = { i, t, L, d, x, y };
    }
    return best;
  }
  // replace the walls between two points on the outline by a hand-drawn way round; the bigger piece stays the room
  function reshape(room, path, i, a, j, b) {
    const r0 = bank(room), n = r0.v.length;
    const between = (j1, b1, i1, a1) => { if (i1 === j1 && a1 >= b1 - EPS) return []; const out = []; let k = j1; do { k = mod(k + 1, n); out.push(r0.v[k]); } while (k !== i1); return out; };
    const one = [...path, ...between(j, b, i, a)], two = [...path.slice().reverse(), ...between(i, a, j, b)];
    const best = [one, two].map(p => ({ p: cleanPts(p), s: Math.abs(area2(cleanPts(p))) })).sort((x, y) => y.s - x.s);
    let no = null;
    for (const c of best) { if (c.p.length < 4) continue; const got = fromPath(r0, c.p); no = check(got.room); if (!no) return got; break; }
    return { bad: no || { type: 'cross' } };
  }

  /* ---------- doors and windows ---------- */
  function spans(room, w, width, ignore) {
    const os = room.o.filter(o => o.wall === w.id && o.id !== ignore).sort((a, b) => a.pos - b.pos), out = []; let from = 0;
    for (const o of os) { if (o.pos - from >= width - EPS) out.push([from, o.pos - width]); from = o.pos + o.width; }
    if (w.len - from >= width - EPS) out.push([from, w.len - width]);
    return out;
  }
  function into(free, pos) {
    let best = null;
    for (const [a, b] of free) { const v = clamp(pos, a, Math.max(a, b)); if (best === null || Math.abs(v - pos) < Math.abs(best - pos)) best = v; }
    return best;
  }
  function gaps(room, w, o) {
    let l = 0, r = w.len;
    for (const k of room.o) if (k.wall === w.id && k.id !== o.id) { if (k.pos < o.pos) l = Math.max(l, k.pos + k.width); else r = Math.min(r, k.pos); }
    return { from: l, to: r, left: o.pos - l, right: r - o.pos - o.width };
  }
  // the roomiest place for a new one, on this wall or anywhere
  function roomiest(room, width, ids) {
    let best = null;
    for (const w of walls(room)) if (!ids || ids.includes(w.id)) for (const [a, b] of spans(room, w, width)) if (!best || b - a > best.b - best.a) best = { w, a, b };
    return best && { wall: best.w.id, pos: (best.a + best.b) / 2, slack: best.b - best.a };
  }
  function addOpening(room, kind, width, wallId, pos) {
    const r = clone(room), w = wall(r, wallId), v = into(spans(r, w, width), pos); if (v === null) return null;
    const o = { id: nid('o'), kind, wall: wallId, pos: v, width, flip: 0, hold: 'a' }; o.hold = holdOf(w, o); r.o.push(o);
    return { room: r, id: o.id };
  }

  /* ---------- magnets ----------
     p is strength order: 5 strongest. A magnet holds while the finger is within `a` of it, then lets the thing
     catch up over the next few points of travel. Nothing jumps, and every spot beside a magnet can be reached. */
  function pull(raw, mags, px, k = 1) {
    if (!k || !mags.length) return { v: raw, hit: null };
    const reachOf = m => (m.p >= 3 ? 27 : m.p === 2 ? 18 : 10) * k, holdPx = m => (m.p >= 3 ? 10 : m.p === 2 ? 7 : 4) * k;
    const keep = mags.filter((m, i) => isFinite(m.v) && !mags.some((o, j) => j !== i && (o.p > m.p || (o.p === m.p && j < i)) && Math.abs(o.v - m.v) * px < (o.p > m.p ? reachOf(o) : .5))).sort((a, b) => a.v - b.v);
    let out = { v: raw, hit: null };
    keep.forEach((m, i) => {
      const x = (raw - m.v) * px, side = x < 0 ? keep[i - 1] : keep[i + 1], room = side ? Math.abs(side.v - m.v) * px / 2 : Infinity;
      const b = Math.min(reachOf(m), room), a = Math.min(holdPx(m), b * .45);
      if (Math.abs(x) > b) return;
      out = Math.abs(x) <= a ? { v: m.v, hit: m } : { v: m.v + Math.sign(x) * (Math.abs(x) - a) * b / (b - a) / px, hit: null };
    });
    return out;
  }
  function openingMags(room, w, o, unit) {
    const W = o.width, len = w.len, mags = [], os = room.o.filter(k => k.wall === w.id && k.id !== o.id).sort((a, b) => a.pos - b.pos);
    mags.push({ v: (len - W) / 2, p: 5, kind: 'middle', label: 'Middle' });
    const e = [0, ...os.flatMap(k => [k.pos, k.pos + k.width]), len];
    if (os.length) for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > W + 2) mags.push({ v: (e[i] + e[i + 1] - W) / 2, p: 4, kind: 'even', label: 'Even gaps' });
    for (const k of os) {
      const l = k.pos, r = len - k.pos - k.width;
      if (r > 1) mags.push({ v: r, p: 3, kind: 'same', label: 'Same gap', ref: k.id });
      if (l > 1) mags.push({ v: len - l - W, p: 3, kind: 'same', label: 'Same gap', ref: k.id });
    }
    for (let i = 1; i < os.length; i++) { const g = os[i].pos - os[i - 1].pos - os[i - 1].width; if (g > 1) mags.push({ v: os[i].pos + os[i].width + g, p: 3, kind: 'same', label: 'Same gap' }, { v: os[i - 1].pos - g - W, p: 3, kind: 'same', label: 'Same gap' }); }
    const all = index(walls(room));
    for (const k of room.o) {
      const f = all[k.wall]; if (!f || f.ux * w.ux + f.uy * w.uy > -.999) continue;
      const c = along(f, k.pos + k.width / 2), s = (c.x - w.a.x) * w.ux + (c.y - w.a.y) * w.uy;
      if (s > 0 && s < len) mags.push({ v: s - W / 2, p: 3, kind: 'across', label: 'In line', ref: k.id });
    }
    for (let g = 0; g <= (len - W) / 2; g += unit) mags.push({ v: g, p: 1, kind: 'unit' }, { v: len - W - g, p: 1, kind: 'unit' });
    return mags.filter(m => m.v >= -EPS && m.v <= len - W + EPS);
  }

  /* ---------- numbers ---------- */
  const FR = ['', '¼', '½', '¾'];
  function parts(v) { const q = Math.round(v * 4); return { ft: Math.floor(q / 48), inch: Math.floor(q % 48 / 4), q: q % 4 }; }
  function fmt(v, metric) {
    if (metric) return (Math.round(v * 2.54) / 100).toFixed(2) + ' m';
    const p = parts(Math.max(0, v)), i = (p.inch || (p.q ? '' : 0)) + FR[p.q];
    return p.ft ? (p.inch || p.q ? `${p.ft} ft ${i} in` : `${p.ft} ft`) : `${i} in`;
  }
  const areaOf = (room, metric) => (todo(room).length ? 'About ' : '') + fmtArea(area(room), metric);      // no floor area is certain while a size is a guess
  const fmtArea = (v, metric) => metric ? (v * 0.00064516).toFixed(1) + ' m²' : Math.round(v / 144) + ' sq ft';
  const snapTo = (v, metric) => metric ? Math.round(v * 2.54) / 2.54 : Math.round(v);

  return { EPS, MIN, mod, clone, clamp, cleanPts, area2, make, across, at, run, sense, walls, wall, index, outline, area, along, box, check, reach, shift, refit, holdOf,
    known, todo, tidy, fit, neat, setLength, grip, slide, fromPath, bank, addStep, stepOf, flatten, setCut, nearest, reshape, spans, into, gaps, roomiest, addOpening, pull, openingMags, parts, fmt, fmtArea, areaOf, snapTo };
})();
if (typeof module !== 'undefined') module.exports = Core;

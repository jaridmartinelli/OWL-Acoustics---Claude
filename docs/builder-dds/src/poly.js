/* Room rules for design E. The same ideas as core.js, but walls may stand at any angle and a slanted corner is a wall of its own.
   No screen code in here. Lengths are inches, inside face to inside face. x goes right, y goes down, corners run clockwise.
   room = { p:[{id,x,y,k}], w:[{id,set,pin,dir,g,sl}], o:[{id,kind,wall,pos,width,up,tall,flip,hold,set,pin}], h:{v,set}, free? }
   Wall i runs from corner i to corner i+1, so its left end is on your left when you face it from inside.
   set: the size was typed, so it is locked.  pin: it may not move.  dir: its angle was typed.  sl: a slanted corner.
   g: pieces of one straight wall on both sides of a nook.  k: a corner the user put into a straight wall. */
const Poly = (() => {
  const EPS = 1e-3, MIN = 1, OFF = 4e-4;
  /* The largest room, in inches: no room is wider or longer than this, however it is made (pulled, drawn, typed, a corner moved).
     200 ft (60.96 m): the lowest size another room app publishes is 100 m, a room this large draws as fast as a small one, and gyms and halls pass 100 ft
     (owner, 2026-12-30: "look around and see what others use. Apply that to not just length"; limits/BUILD_NOTE.md). A ceiling has its own, MAXH, 100 ft.
     A room saved before this rule that is already larger keeps its own size as its limit (r.cap) and can only get smaller than that. */
  const MAX = 2400, MAXH = 1200;
  const span = r => { const xs = r.p.map(p => p.x), ys = r.p.map(p => p.y); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); };
  const mod = (i, n) => ((i % n) + n) % n;
  const clone = o => JSON.parse(JSON.stringify(o));
  const nid = p => p + Math.random().toString(36).slice(2, 8);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const area2 = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0);
  const cr = (a, b) => a.ux * b.uy - a.uy * b.ux, sameWay = (a, b) => a.ux * b.ux + a.uy * b.uy > .9999, flatAt = (a, b) => Math.abs(cr(a, b)) < 1e-4 && a.ux * b.ux + a.uy * b.uy > 0;

  /* ---------- shape ---------- */
  function cleanPts(src) {
    const p = src.map(a => Array.isArray(a) ? { x: a[0], y: a[1] } : { x: a.x, y: a.y });
    for (let again = true; again && p.length > 2;) {
      again = false;
      for (let i = 0; i < p.length; i++) {
        const a = p[mod(i - 1, p.length)], b = p[i], c = p[mod(i + 1, p.length)], ab = Math.hypot(b.x - a.x, b.y - a.y), bc = Math.hypot(c.x - b.x, c.y - b.y);
        if (ab < EPS || Math.abs((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)) < 1e-4 * ab * bc) { p.splice(i, 1); again = true; break; }
      }
    }
    return p;
  }
  function make(pts) {
    const p = cleanPts(pts); if (area2(p) < 0) p.reverse();
    return { p: p.map(q => ({ id: nid('c'), x: q.x, y: q.y })), w: p.map(() => ({ id: nid('w'), set: false })), o: [], h: { v: 96, set: false } };
  }
  // ready-made shapes, in a box of w by h, inner corners on whole steps of U
  function shape(kind, w = 168, h = 132, U = 12) {
    const P = { square: '00 90 99 09', l: '00 90 95 55 59 09', u: '00 30 35 65 60 90 99 09', t: '00 90 94 64 69 39 34 04' }[kind].split(' ').map(s => [...s].map(Number));
    const at = (k, size) => k === 0 ? 0 : k === 9 ? size : Math.round(size * k / 9 / U) * U;
    return make(P.map(([x, y]) => [at(x, w), at(y, h)]));
  }
  function walls(r) {
    const n = r.p.length;
    return r.p.map((a, i) => { const b = r.p[(i + 1) % n], len = Math.hypot(b.x - a.x, b.y - a.y), L = len || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; return { id: r.w[i].id, i, a, b, len, ux, uy, nx: -uy, ny: ux, odd: Math.abs(ux * uy) > OFF }; });      // n points into the room
  }
  const wall = (r, id) => walls(r).find(w => w.id === id);
  const area = r => Math.abs(area2(r.p)) / 2;
  const along = (w, d, out = 0) => ({ x: w.a.x + w.ux * d - w.nx * out, y: w.a.y + w.uy * d - w.ny * out });
  function box(r) { const xs = r.p.map(p => p.x), ys = r.p.map(p => p.y); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; }
  // the angle between the two walls of a corner, seen from inside the room
  function angle(r, i) { const W = walls(r), n = W.length, a = W[mod(i - 1, n)], b = W[mod(i, n)]; return mod(180 - Math.atan2(cr(a, b), a.ux * b.ux + a.uy * b.uy) * 180 / Math.PI, 360); }
  const meet = (a, b) => { const d = cr(a, b); if (Math.abs(d) < 1e-4) return null; const t = ((b.a.x - a.a.x) * b.uy - (b.a.y - a.a.y) * b.ux) / d; return { x: a.a.x + a.ux * t, y: a.a.y + a.uy * t, t }; };

  /* ---------- is this a real room? null = yes ---------- */
  function segGap(p, q, r, s) {
    const d = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const a = d(p, q, r), b = d(p, q, s), c = d(r, s, p), e = d(r, s, q);
    if (((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) && ((c > EPS && e < -EPS) || (c < -EPS && e > EPS))) return 0;
    const pd = (p0, a0, b0) => { const vx = b0.x - a0.x, vy = b0.y - a0.y, t = clamp(((p0.x - a0.x) * vx + (p0.y - a0.y) * vy) / (vx * vx + vy * vy || 1), 0, 1); return Math.hypot(p0.x - a0.x - vx * t, p0.y - a0.y - vy * t); };
    return Math.min(pd(p, r, s), pd(q, r, s), pd(r, p, q), pd(s, p, q));
  }
  function check(r) {
    const all = walls(r), W = all.filter(w => w.len >= EPS), n = W.length;             // a wall squeezed to nothing in the middle of a drag is on its way out
    if (n < 3 || area2(r.p) < 2) return { type: 'cross' };
    if (span(r) > Math.max(MAX, r.cap || 0) + EPS) return { type: 'long' };
    for (const w of W) if (w.len < MIN - EPS) return { type: 'short', w: w.id };
    for (let i = 0; i < n; i++) { const a = W[i], b = W[(i + 1) % n]; if (a.ux * b.ux + a.uy * b.uy < -.985) return { type: 'sharp' }; }
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if ((i || j < n - 1) && segGap(W[i].a, W[i].b, W[j].a, W[j].b) < .5) return { type: 'cross' };
    const by = {}, at = Object.fromEntries(all.map(w => [w.id, w]));
    for (const o of r.o) {
      const w = at[o.wall]; if (!w || o.pos < -EPS * 5 || o.pos + o.width > w.len + EPS * 5 || o.width < 4) return { type: 'fit', o: o.id };
      if (o.up < -EPS || o.tall < 4 || o.up + o.tall > r.h.v + EPS * 5) return { type: 'tall', o: o.id };
      (by[o.wall] = by[o.wall] || []).push(o);
    }
    for (const k in by) { const s = by[k].sort((a, b) => a.pos - b.pos); for (let i = 1; i < s.length; i++) if (s[i].pos < s[i - 1].pos + s[i - 1].width - EPS * 5) return { type: 'fit', o: s[i].id }; }
    return null;
  }

  /* ---------- sizes ----------
     A length is a sum of corner positions. Which other lengths are certain follows from the typed ones, from walls that
     stand square, and from the two pieces of a wall beside a nook. Everything else is a guess and is shown as one. */
  const dot = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return s; };
  const row = (n, f) => { const v = new Array(2 * n).fill(0); f((i, x, y) => { i = mod(i, n); v[2 * i] += x; v[2 * i + 1] += y; }); return v; };
  const lenRow = (W, i) => row(W.length, add => { const w = W[i]; add(i + 1, w.ux, w.uy); add(i, -w.ux, -w.uy); });
  const dirRow = (W, i) => row(W.length, add => { const w = W[i]; add(i + 1, w.nx, w.ny); add(i, -w.nx, -w.ny); });
  const pinRow = (W, i) => row(W.length, add => add(i, W[i].nx, W[i].ny));
  const tieRow = (W, a, b) => row(W.length, add => { const w = W[a]; add(b, w.nx, w.ny); add(a, -w.nx, -w.ny); });
  function facts(rows = []) {
    const kept = [], raw = [];
    const rest = r => { r = r.slice(); for (const [p, q] of kept) { const f = r[p]; if (f) for (let k = 0; k < r.length; k++) r[k] -= f * q[k]; } let p = -1, m = 1e-6; r.forEach((v, k) => { if (Math.abs(v) > m) { m = Math.abs(v); p = k; } }); return [p, r]; };
    const me = { raw, has: r => rest(r)[0] < 0, add: r => { const [p, q] = rest(r); if (p < 0) return false; const f = q[p]; kept.push([p, q.map(v => v / f)]); raw.push(r); return true; } };
    rows.forEach(me.add); return me;
  }
  const sure = (r, w) => !w.odd || !!r.w[w.i].dir;                                     // a wall at an odd angle: the angle is a guess too, until it is typed
  const joined = (r, W, a, b) => !!r.w[a].g && r.w[a].g === r.w[b].g && sameWay(W[a], W[b]) && Math.abs((W[b].a.x - W[a].a.x) * W[a].nx + (W[b].a.y - W[a].a.y) * W[a].ny) < EPS * 5;
  function ties(r, W) { const out = []; for (let a = 0; a < W.length; a++) for (let b = a + 1; b < W.length; b++) if (joined(r, W, a, b)) out.push(tieRow(W, a, b)); return out; }
  function certain(r, W, every, skip) {
    const f = facts(); for (const w of W) if (every || sure(r, w)) f.add(dirRow(W, w.i));
    for (const w of W) if (w.i !== skip && r.w[w.i].set) f.add(lenRow(W, w.i)); return f;
  }
  function known(r) {
    const W = walls(r), f = certain(r, W); ties(r, W).forEach(f.add);
    return Object.fromEntries(W.map(w => [w.id, r.w[w.i].set ? 'set' : f.has(lenRow(W, w.i)) ? 'worked' : 'guess']));
  }
  // the lengths that still have to be measured, in walking order; the rest work themselves out
  function todo(r, from) {
    const W = walls(r), f = certain(r, W), n = W.length, s = Math.max(0, W.findIndex(w => w.id === from)); ties(r, W).forEach(f.add);
    return W.map((_, k) => W[(s + k) % n]).filter(w => f.add(lenRow(W, w.i))).map(w => w.id);
  }
  // before the shape changes, write down what was already worked out, so nothing measured is forgotten
  function bank(r) { const q = clone(r), k = known(r); q.w.forEach(w => { if (k[w.id] === 'worked') w.set = true; }); return q; }

  // doors and windows keep their distance to the corner they were nearest to, or stay in the middle; if that no longer fits they move up
  function refit(before, after) {
    const A = {}, by = {}; walls(before).forEach(w => A[w.id] = w); const was = {}; before.o.forEach(o => was[o.id] = o.pos);
    const B = {}; walls(after).forEach(w => B[w.id] = w);
    for (const o of after.o) {
      const a = A[o.wall], b = B[o.wall]; if (!a || !b) continue; const d = b.len - a.len; if (Math.abs(d) < EPS) continue;
      if (o.hold === 'c') o.pos = (b.len - o.width) / 2; else if (o.hold === 'b') o.pos += d; by[o.wall] = b;
    }
    for (const id in by) pack(after, by[id], was); return after;
  }
  function pack(q, w, was) {
    const os = q.o.filter(o => o.wall === w.id).sort((a, b) => was[a.id] - was[b.id]); let e = 0; for (const o of os) { o.pos = Math.max(o.pos, e); e = o.pos + o.width; }
    e = w.len; for (const o of os.reverse()) { o.pos = Math.min(o.pos, e - o.width); e = o.pos; }
  }
  function holdOf(w, o) { const l = o.pos, q = w.len - o.pos - o.width; return Math.abs(l - q) < .3 ? 'c' : l <= q ? 'a' : 'b'; }
  // the shortest a wall can get with its doors and windows where they are, or with them moved up against each other
  function shortest(r, w, packed) {
    const os = r.o.filter(o => o.wall === w.id); if (!os.length) return MIN; if (packed) return Math.max(MIN, os.reduce((s, o) => s + o.width, 0));
    const top = (h, f) => Math.max(0, ...os.filter(o => o.hold === h).map(f)), l = top('a', o => o.pos + o.width), q = top('b', o => w.len - o.pos), c = top('c', o => o.width);
    return Math.max(MIN, c ? 2 * Math.max(l, q) + c : l + q);
  }
  function gauss(M, wide) {                                                           // solves in place, returns which row holds which unknown
    const piv = []; let k = 0;
    for (let c = 0; c < wide && k < M.length; c++) {
      let p = k; for (let a = k + 1; a < M.length; a++) if (Math.abs(M[a][c]) > Math.abs(M[p][c])) p = a;
      if (Math.abs(M[p][c]) < 1e-10) continue;
      const t = M[k]; M[k] = M[p]; M[p] = t; const f = M[k][c]; for (let b = c; b <= wide; b++) M[k][b] /= f;
      for (let a = 0; a < M.length; a++) if (a !== k && M[a][c]) { const g = M[a][c]; for (let b = c; b <= wide; b++) M[a][b] -= g * M[k][b]; }
      piv[c] = k++;
    }
    return piv;
  }
  function anchor(r, W, f) {                                                          // the drawing itself stays put: a pinned wall, or else the first corner
    const n = W.length, pins = W.filter(w => r.w[w.i].pin), a = pins[0], b = a && pins.find(w => Math.abs(cr(a, w)) > 1e-3);
    if (!a) { f.add(row(n, add => add(0, 1, 0))); f.add(row(n, add => add(0, 0, 1))); } else if (!b) f.add(row(n, add => add(a.i, a.ux, a.uy)));
  }
  let fuel = 0;                                                                       // a search among many odd walls ends after a fixed amount of work: the screen never freezes
  const coords = r => r.p.flatMap(p => [p.x, p.y]), putBare = (r, X) => { const q = clone(r); q.p.forEach((p, i) => { p.x = X[2 * i]; p.y = X[2 * i + 1]; }); return q; };
  /* Give one wall a new length. What is set stays, and the guesses give way in proportion, like a drawing that is rescaled:
     none of them turns round, gets too short for its doors, or lets two walls cross. Every wall keeps its direction, unless
     `turn` is on: then walls at an odd angle may turn, because their angle was only a guess, but they never lean the other way.
     returns {room} | {locked:true} when set sizes fix it | {tight:true} when there is no way to make it fit */
  function fit(r, id, L, packed, loose, turn) {
    const W0 = walls(r), n = W0.length, m = 2 * n, i = W0.findIndex(w => w.id === id), bends = w => turn && !sure(r, w), all = [...Array(m).keys()], T = ties(r, W0);
    const flat = [...W0.filter(w => !bends(w)).map(w => dirRow(W0, w.i)), ...W0.filter(w => r.w[w.i].pin).map(w => pinRow(W0, w.i))], others = W0.filter(w => w.i !== i && r.w[w.i].set);
    let X = coords(r), W = W0, now = W0[i].len, F = null; const keep = [...flat, ...T].map(v => dot(v, X)), order = [];
    if (!loose) for (let a = 0; a < n; a++) for (let b = a + 3; b < n; b++) {         // walls that face each other keep their order
      if (a + n - b < 3 || Math.abs(cr(W0[a], W0[b])) > 1e-3) continue; const e = w => [w.a, w.b].map(p => p.x * W0[a].ux + p.y * W0[a].uy).sort((x, y) => x - y), [p, s] = e(W0[a]), [t, u] = e(W0[b]); if (Math.min(s, u) - Math.max(p, t) < EPS) continue;
      const g = tieRow(W0, a, b), d = Math.sign(dot(g, X)); if (d) order.push({ g: g.map(v => v * d), min: MIN, w: .05 });
    }
    const lean = loose === 2 ? [] : W0.filter(bends).flatMap(w => [0, 1].map(k => { const c = k ? w.b.y - w.a.y : w.b.x - w.a.x, s = Math.sign(c); return { g: row(n, add => { add(w.i + 1, k ? 0 : s, k ? s : 0); add(w.i, k ? 0 : -s, k ? -s : 0); }), min: Math.min(.5, Math.abs(c) / 2), w: 1 }; }));
    const frame = () => {
      const f = facts(flat), q = lenRow(W, i); others.forEach(w => f.add(lenRow(W, w.i))); if (f.has(q)) return null; for (const t of T) if (!facts([...f.raw, t]).has(q)) f.add(t); anchor(r, W0, f); if (f.has(q)) return null;
      const R = [...f.raw.map(v => [...v, 0]), [...q, 1]], piv = gauss(R, m), free = all.filter(c => piv[c] === undefined), D = all.map(c => piv[c] === undefined ? 0 : R[piv[c]][m]), N = free.map(k => all.map(c => c === k ? 1 : piv[c] === undefined ? 0 : -R[piv[c]][k])), give = [];
      for (const e of [...W.filter(w => w.i !== i).map(w => ({ g: lenRow(W, w.i), min: shortest(r, w, packed), w: sameWay(w, W[i]) ? 30 : 1 })), ...order, ...lean]) { const t = dot(e.g, D), h = N.map(v => dot(e.g, v)); if (Math.abs(t) > 1e-9 || h.some(v => Math.abs(v) > 1e-9)) give.push({ s: dot(e.g, X) - e.min + 8e-4, t, h, w: e.w }); }
      return { D, N, give };
    };
    for (let guard = 0; Math.abs(L - now) > 1e-9; guard++) {
      if (turn && (fuel -= n * n * n / 8) < 0) return { tight: true }; if (turn || !F) F = frame(); if (!F) return { locked: true }; const { D, N, give } = F, K = N.length;
      let d = L > now ? Math.min(L - now, now * .15 + 1) : Math.max(L - now, -now * .13 - .2), y, rate; const stiff = new Set();
      for (let more = true; more;) {                                                  // what is already short may grow freely but hardly shrink
        const M = N.map((_, a) => { const v = new Array(K + 1).fill(0); v[a] = 1e-9; return v; }); more = false;
        for (const e of give) { const c = e.w / Math.max(e.s, stiff.has(e) ? 1e-7 : 3); for (let a = 0; a < K; a++) if (e.h[a]) { for (let b = 0; b < K; b++) M[a][b] += c * e.h[a] * e.h[b]; M[a][K] -= c * e.h[a] * e.t; } }
        const pv = gauss(M, K); y = N.map((_, a) => pv[a] === undefined ? 0 : M[pv[a]][K]); rate = give.map(e => e.t + dot(e.h, y));
        give.forEach((e, k) => { if (e.s < 3 && !stiff.has(e) && rate[k] * d < -1e-9) { stiff.add(e); more = true; } });
      }
      give.forEach((e, k) => { const v = -rate[k] * Math.sign(d), most = e.s > 1e-3 ? e.s / 2 : 1e-4; if (v * Math.abs(d) > most) d = Math.sign(d) * most / v; }); const V = D.map((v, c) => v + N.reduce((s, u, a) => s + u[c] * y[a], 0));
      if (turn) for (const w of W) if (bends(W0[w.i])) { const v = Math.abs(dot(dirRow(W, w.i), V)) / w.len; if (v * Math.abs(d) > .15) d = Math.sign(d) * .15 / v; }
      if (Math.abs(d) < 2e-4 && Math.abs(L - now) > 1e-3 || guard > 200) return { tight: true };
      now += d; X = X.map((x, c) => x + V[c] * d); if (!turn) { give.forEach((e, k) => { e.s += rate[k] * d; }); continue; }
      for (let it = 0, worst = 1; it < 12 && worst > 1e-9; it++) {                    // a turning wall leaves its line a little: put every typed size right again
        W = walls(putBare(r, X)); const A = [...flat, ...T], b = A.map((v, k) => keep[k] - dot(v, X)); for (const w of [...others, W0[i]]) { A.push(lenRow(W, w.i)); b.push((w.i === i ? now : w.len) - W[w.i].len); }
        worst = Math.max(...b.map(Math.abs)); if (it === 11 && worst > 1e-5) return { tight: true }; const M = A.map((v, a) => [...A.map((u, c) => dot(v, u) + (a === c ? 1e-9 : 0)), b[a]]), pv = gauss(M, A.length), z = A.map((_, a) => pv[a] === undefined ? 0 : M[pv[a]][A.length]); X = X.map((x, c) => x + A.reduce((s, v, a) => s + v[c] * z[a], 0));
      }
      W = walls(putBare(r, X));
    }
    const out = refit(r, putBare(r, X)); if (check(out)) return { tight: true, cross: true };
    return loose === 2 && walls(out).some(w => w.ux * W0[w.i].ux + w.uy * W0[w.i].uy < .87) ? { tight: true } : { room: out };
  }
  // when only other guesses are in the way, move those aside first
  function makeWay(r, id, L, turn) {
    if (turn && walls(r).every(w => sure(r, w))) return { tight: true };
    for (const packed of [false, true]) { const g = fit(r, id, L, packed, 0, turn); if (!g.tight) return g; }
    const bare = fit(r, id, L, true, 1, turn); if (!bare.cross && !bare.tight) return bare;
    const kn = known(r), W = walls(r);
    if (bare.cross || turn) for (const f of [.6, 1.6, .35, 2.6, .2, 4, 8]) for (const w of W) if (w.id !== id && kn[w.id] === 'guess') { const a = fit(r, w.id, w.len * f, true); if (!a.room) continue; const g = fit(a.room, id, L, true, 0, turn); if (g.room) return g; }
    if (turn) { const g = fit(r, id, L, true, 2, true); if (g.room) return g; }       // a wall that stands almost straight may tip to the other side
    return { tight: true };
  }
  // guesses that had to give way end on a whole foot again, so they do not look like something that was measured
  function neat(before, r, unit) {
    const was = {}; walls(before).forEach(w => was[w.id] = w.len); const soft = []; let q = r;
    for (const id of todo(r)) {
      const w = wall(q, id); if (w.odd || was[id] && Math.abs(was[id] - w.len) < EPS) continue; const to = Math.max(unit / 2, Math.round(w.len / unit) * unit);
      const g = Math.abs(to - w.len) < EPS ? { room: clone(q) } : fit(q, id, to); if (g.room) { q = g.room; q.w.find(v => v.id === id).set = true; soft.push(id); }
    }
    q.w.forEach(w => { if (soft.includes(w.id)) w.set = false; }); return q;
  }
  // returns {room} | {room, also:[wall ids that followed]} | {room, bent:true} | {ask:[choices]} | {bad:{type}}
  function setLength(r, id, L, unit) {
    if (!(L >= MIN - EPS)) return { bad: { type: 'short' } };
    const w0 = wall(r, id), now = w0.len, i = w0.i, done = q => { delete q.free; q.w[i].set = true; return unit ? neat(r, q, unit) : q; };
    if (Math.abs(now - L) < EPS) return { room: done(clone(r)) };
    if (r.o.some(o => o.wall === id) && L < shortest(r, w0, true) - EPS) return { bad: { type: 'fit' } };
    if (r.free && r.w.every(w => !w.set)) {                                           // the first size sets the scale of a drawing
      const q = clone(r), k = L / now, z = r.p[0]; q.p.forEach(p => { p.x = z.x + (p.x - z.x) * k; p.y = z.y + (p.y - z.y) * k; }); q.o.forEach(o => { o.pos = (o.pos + o.width / 2) * k - o.width / 2; });
      const was = {}; r.o.forEach(o => was[o.id] = o.pos); walls(q).forEach(w => pack(q, w, was)); if (!check(q)) return { room: done(q) };
    }
    fuel = 3e4; const got = makeWay(r, id, L); if (got.room) return { room: done(got.room) };
    const turned = makeWay(r, id, L, true); if (turned.room) return { room: done(turned.room), bent: true };
    const rivals = [];
    for (const w of walls(r)) if (w.id !== id && r.w[w.i].set) {
      fuel = Math.max(fuel, 5e3); const q = clone(r); q.w[w.i].set = false; const g = makeWay(q, id, L), out = g.room || makeWay(q, id, L, true).room; if (out) rivals.push({ id: w.id, from: w.len, to: wall(out, w.id).len, room: done(out) });
    }
    if (!rivals.length) return { bad: { type: 'cross' } };
    if (got.locked && rivals.length === 1 && Math.abs(rivals[0].from - now) < EPS && Math.abs(rivals[0].to - L) < EPS) return { room: rivals[0].room, also: [rivals[0].id] };
    return { ask: rivals };
  }

  /* ---------- moving a wall by hand ----------
     The wall moves sideways and its ends run along its neighbours. Pieces of the same wall go with it, and so does whatever a
     locked size ties to it. Beside a corner that was put into a straight wall, a step opens. */
  /* U-57: nothing is locked. A typed size only says which wall should give first: when typed sizes leave the wall no way to move,
     the typed sizes in the way give too, one at a time, and stop being typed. Only a wall the shape itself holds stays still. */
  function grip(r, i) {
    let q = r, g = grip0(r, i); const freed = [];
    for (let k = 0; g.locked === 'set' && k <= r.w.length; k++) { const j = q.w.findIndex(w => w.id === g.id); if (j < 0 || !q.w[j].set) break; q = clone(q); q.w[j].set = false; freed.push(g.id); g = grip0(q, i); }
    if (g.locked) return { locked: 'shape', id: r.w[i].id };
    if (!freed.length) return g; const go = g.go; return { ...g, freed, go: d => d ? go(d) : r };
  }
  // what a typed size would have held before U-57: used only to keep a finished room looking finished (no dots on what typed sizes fix)
  const typedHolds = (r, i, corner) => corner ? [mod(i - 1, r.w.length), i].some(j => r.w[j].set) : !!grip0(r, i).locked;
  function grip0(r, i) {
    const W = walls(r), n = W.length, s = new Map(), S = k => s.get(mod(k, n)) || 0, id = r.w[i].id, give = (k, v) => { for (const w of W) if (w.i === k || joined(r, W, k, w.i)) s.set(w.i, v); };
    give(i, 1);
    const vel = (k, end) => {                                                         // how corner k moves, as the end of one of its two walls
      const a = W[mod(k - 1, n)], b = W[mod(k, n)], d = a.nx * b.ny - a.ny * b.nx, x = S(a.i), y = S(b.i); if (Math.abs(d) < 1e-4) { const t = mod(end, n) === a.i ? x : y; return { x: a.nx * t, y: a.ny * t }; }
      return { x: (x * b.ny - y * a.ny) / d, y: (y * a.nx - x * b.nx) / d };
    };
    const grow = k => { const w = W[k], p = vel(k, k), q = vel(k + 1, k); return w.ux * (q.x - p.x) + w.uy * (q.y - p.y); };
    for (let guard = 0; ; guard++) {
      const t = W.find(w => r.w[w.i].set && Math.abs(grow(w.i)) > 1e-7); if (!t) break; if (guard > 3 * n) return { locked: 'set', id: t.id };
      const k = [mod(t.i + 1, n), mod(t.i - 1, n)].find(v => !s.has(v)); if (k === undefined) return { locked: 'set', id: t.id };
      const g0 = grow(t.i); give(k, 1); const g1 = grow(t.i); if (Math.abs(g1 - g0) < 1e-7) return { locked: 'set', id: t.id }; give(k, -g0 / (g1 - g0));
    }
    const p = [], w = [], V = []; let step = 0;
    for (let k = 0; k < n; k++) {
      const gap = Math.abs(S(k - 1) - S(k)); if (flatAt(W[mod(k - 1, n)], W[k]) && gap > 1e-9) { p.push(r.p[k]); w.push({ id: nid('w'), set: false, st: Math.abs(S(k - 1)) < 1e-9 ? W[mod(k - 1, n)].id : Math.abs(S(k)) < 1e-9 ? W[k].id : 1 });   /* st: the step that opened where a split wall was pulled apart, and the piece that stayed on the old line (U-57) */ V.push(vel(k, k - 1)); p.push({ id: nid('c') }); w.push(r.w[k]); V.push(vel(k, k)); p[p.length - 1].x = r.p[k].x; p[p.length - 1].y = r.p[k].y; step = Math.max(step, MIN / gap); }
      else { p.push(r.p[k]); w.push(r.w[k]); V.push(vel(k, k)); }
    }
    if (!step && W.every(q => Math.abs(grow(q.i)) < 1e-7)) { const t = [W[mod(i + 1, n)], W[mod(i - 1, n)]].find(q => r.w[q.i].set) || W[i]; return { locked: 'set', id: t.id }; }
    const base = clone({ ...r, p, w });
    return { i, id, step, moves: new Set([...s].filter(([, v]) => Math.abs(v) > 1e-9).map(([k]) => r.w[k].id)), still: r.p.filter((_, k) => { const a = vel(k, k), b = vel(k, k - 1); return Math.hypot(a.x, a.y) + Math.hypot(b.x, b.y) < 1e-9; }), go: d => { if (!d) return r; const q = clone(base); q.p.forEach((c, k) => { c.x += V[k].x * d; c.y += V[k].y * d; }); return refit(r, q); } };
  }
  // move it as far as the room allows; what comes back is always a valid room
  function slide(r, g, d) {
    const lo0 = g.step * Math.sign(d); if (!d || Math.abs(d) < Math.abs(lo0) - 1e-9) return { room: r, d: 0 };
    const q = g.go(d), no = check(q); if (!no) return { room: q, d };
    if (g.step && check(g.go(lo0))) return { room: r, d: 0, stop: no };
    let lo = lo0, hi = d; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; check(g.go(m)) ? hi = m : lo = m; }
    return { room: g.go(lo), d: lo, stop: no };
  }
  const held = () => null;     // U-57: nothing holds a corner any more; a typed size beside it simply stops being typed when the corner moves
  function moveCorner(r, i, x, y) { const q = clone(r); q.p[i].x = x; q.p[i].y = y; delete q.w[i].dir; delete q.w[mod(i - 1, q.w.length)].dir; return untype(r, refit(r, q)); }
  // a typed size that changed is no longer what was measured
  function untype(r, q) { const A = walls(r), B = walls(q); if (A.length === B.length) B.forEach((w, k) => { if (q.w[k].set && Math.abs(w.len - A[k].len) > EPS) q.w[k].set = false; }); return q; }

  /* ---------- changing the shape ---------- */
  // corners that no longer bend and walls that shrank to nothing go away; doors and windows stay where they are
  function tidy(r) {
    const q = clone(r);
    for (let again = true; again && q.p.length > 3;) {
      again = false; const W = walls(q), n = W.length;
      for (const w of W) if (w.len < EPS * 5) { const j = mod(w.i + 1, n); q.p.splice(j, 1); q.w.splice(w.i, 1); if (j === 0) q.p.unshift(q.p.pop()); q.o = q.o.filter(o => o.wall !== w.id); again = true; break; }
      if (again) continue;
      for (const b of W) {
        const a = W[mod(b.i - 1, n)]; if (q.p[b.i].k || !flatAt(a, b)) continue;
        for (const o of q.o) if (o.wall === b.id) { o.wall = a.id; o.pos += a.len; } const A = q.w[a.i], B = q.w[b.i]; A.set = !!(A.set && B.set); if (A.g !== B.g) A.g = A.g || B.g; if (B.note && B.note.text) A.note = A.note && A.note.text && A.note.text !== B.note.text ? { text: A.note.text + ' · ' + B.note.text, show: !!(A.note.show || B.note.show) } : A.note && A.note.text ? A.note : B.note; if (A.hide && !B.hide) delete A.hide;   /* U-57: both pieces' notes are kept */
        q.p.splice(b.i, 1); q.w.splice(b.i, 1); again = true; break;
      }
    }
    const W = walls(q); for (const o of q.o) { const w = W.find(k => k.id === o.wall); if (w) o.hold = holdOf(w, o); }
    const many = {}; q.w.forEach(w => { if (w.g) many[w.g] = (many[w.g] || 0) + 1; }); q.w.forEach(w => { if (w.g && many[w.g] < 2) delete w.g; }); return q;
  }
  // hand the doors and windows of one wall to the pieces it was cut into: [{from,to,id}] measured from its left end
  function deal(q, id, parts) {
    for (const o of q.o) if (o.wall === id) { const t = parts.find(k => o.pos >= k.from - .01 && o.pos + o.width <= k.to + .01); if (!t) return { type: 'fit', o: o.id }; o.wall = t.id; o.pos = Math.max(0, o.pos - t.from); }
    return null;
  }
  const rehold = q => { const W = walls(q); q.o.forEach(o => { const w = W.find(k => k.id === o.wall); if (w) o.hold = holdOf(w, o); }); return q; };
  function split(r, i, t) {
    const q = bank(r), w = walls(q)[i], c = along(w, t), id = nid('w'); if (t < MIN || t > w.len - MIN) return { bad: { type: 'short' } };
    const no = deal(q, w.id, [{ from: 0, to: t, id: w.id }, { from: t, to: w.len, id }]); if (no) return { bad: no };
    q.w[i].set = false; q.p.splice(i + 1, 0, { id: nid('c'), x: c.x, y: c.y, k: 1 }); q.w.splice(i + 1, 0, { id, set: false, ...(q.w[i].pin && { pin: true }), ...(q.w[i].hide && { hide: true }) }); /* a hidden measurement stays hidden on both pieces; a note stays on the first piece */ return { room: rehold(q), corner: q.p[i + 1].id };
  }
  // cut a corner off: a inches along the wall before it, b inches along the wall after it
  function slant(r, i, a, b = a) {
    const q = bank(r), W = walls(q), n = W.length, u = W[mod(i - 1, n)], v = W[i], id = nid('w'), c = q.p[i]; if (a < MIN || b < MIN || u.len - a < MIN || v.len - b < MIN) return { bad: { type: 'cut' } };
    const no = deal(q, u.id, [{ from: 0, to: u.len - a, id: u.id }]) || deal(q, v.id, [{ from: b, to: v.len, id: v.id }]); if (no) return { bad: no };
    q.w[u.i].set = q.w[v.i].set = false; const s = { id: nid('c'), x: c.x - u.ux * a, y: c.y - u.uy * a }; Object.assign(c, { x: c.x + v.ux * b, y: c.y + v.uy * b }); delete c.k;
    q.p.splice(i, 0, s); q.w.splice(i, 0, { id, set: false, sl: 1 }); const bad = check(q); return bad ? { bad } : { room: rehold(q), wall: id };
  }
  // how much of each neighbouring wall a slant takes away; null when its neighbours never meet outside it
  function legs(r, i) {
    const W = walls(r), n = W.length, u = W[mod(i - 1, n)], v = W[mod(i + 1, n)], x = n > 3 && meet(u, v); if (!x) return null;
    const a = (x.x - W[i].a.x) * u.ux + (x.y - W[i].a.y) * u.uy, b = (W[i].b.x - x.x) * v.ux + (W[i].b.y - x.y) * v.uy; return a > EPS && b > EPS ? { x, a, b, u, v } : null;
  }
  // typed: which leg was typed ('a' or 'b'). When the whole wall up to the missing corner is certain, what is left of it is certain now too.
  // also: a wall whose typed size had to follow
  function setLegs(r, i, a, b, typed) {
    const g = legs(r, i), n = r.p.length; if (!g || a < MIN || b < MIN) return { bad: { type: 'short' } }; const q = clone(r), s = q.p[i], t = q.p[(i + 1) % n], sureOf = k => { const W = walls(r), f = certain(r, W), w = k === 'a' ? g.u : g.v, o = k === 'a' ? g.v : g.u, d = cr(w, o); ties(r, W).forEach(f.add);
      return f.has(lenRow(W, w.i).map((v, c) => v + row(n, add => { add(i + 1, o.uy / d, -o.ux / d); add(i, -o.uy / d, o.ux / d); })[c])); }, whole = { a: sureOf('a'), b: sureOf('b') };
    s.x = g.x.x - g.u.ux * a; s.y = g.x.y - g.u.uy * a; t.x = g.x.x + g.v.ux * b; t.y = g.x.y + g.v.uy * b;
    for (const o of q.o) if (o.wall === g.v.id) o.pos += g.b - b; const old = [q.w[g.u.i].set, q.w[g.v.i].set]; q.w[i].set = false; q.w[g.u.i].set = whole.a && (typed === 'a' || old[0] && Math.abs(a - g.a) < EPS); q.w[g.v.i].set = whole.b && (typed === 'b' || old[1] && Math.abs(b - g.b) < EPS); const bad = check(q), w = typed === 'a' && whole.a && old[0] && Math.abs(a - g.a) > EPS ? g.u.id : typed === 'b' && whole.b && old[1] && Math.abs(b - g.b) > EPS ? g.v.id : 0; return bad ? { bad } : { room: rehold(q), ...(w && { also: [w] }) };
  }
  // a part of the wall that goes back (depth > 0) or sticks out into the room (depth < 0)
  function nook(r, i, from, width, depth) {
    const q = bank(r), W = walls(q), n = W.length, w = W[i], face = nid('w'), right = nid('w'), g = q.w[i].g || nid('g'), to = from + width, L = from < MIN, R = to > w.len - MIN; if (width < MIN || L && R) return { bad: { type: 'short' } };
    const no = deal(q, w.id, [...(L ? [] : [{ from: 0, to: from, id: w.id }]), { from: L ? 0 : from, to: R ? w.len : to, id: face }, ...(R ? [] : [{ from: to, to: w.len, id: right }])]); if (no) return { bad: no };
    const line = { a: along(w, 0, depth), ux: w.ux, uy: w.uy }, c = (d, out) => ({ id: nid('c'), ...along(w, d, out) }), cut = (o, d) => { const x = meet(o, line); return x && { x: x.x, y: x.y }; }, P = [], N = [];
    if (L) { const x = cut(W[mod(i - 1, n)], 0); if (!x) return { bad: { type: 'cross' } }; P.push({ ...q.p[i], ...x }); N.push({ id: face, set: false }); q.w[mod(i - 1, n)].set = false; }
    else { P.push(q.p[i], c(from, 0), c(from, depth)); N.push({ ...q.w[i], set: false, ...(!R && { g }) }, { id: nid('w'), set: false }, { id: face, set: false }); }
    let last = null; if (R) { last = cut(W[(i + 1) % n], 0); if (!last) return { bad: { type: 'cross' } }; q.w[(i + 1) % n].set = false; }
    else { P.push(c(to, depth), c(to, 0)); N.push({ id: nid('w'), set: false }, { id: right, set: false, ...(!L && { g }) }); }
    if (last) Object.assign(q.p[(i + 1) % n], last); q.p.splice(i, 1, ...P); q.w.splice(i, 1, ...N); const bad = check(q); return bad ? { bad } : { room: rehold(q), wall: face };
  }
  // is wall i a step beside a wall that runs the same way? depth: how far it goes back
  function stepOf(r, i) {
    const W = walls(r), n = W.length, w = W[i]; if (n < 6) return null; const off = v => (w.a.x - v.a.x) * -v.nx + (w.a.y - v.a.y) * -v.ny;
    const c = [mod(i - 2, n), mod(i + 2, n)].filter(k => sameWay(W[k], w)); if (!c.length) return null; const ref = c.sort((a, b) => Math.abs(off(W[a])) - Math.abs(off(W[b])))[0];
    return { ref, mid: c.length > 1, depth: off(W[ref]) };
  }
  /* ---------- U-57: a split wall becomes one wall again ----------
     owner, 2026-12-29: "I have no idea how to remove a wall I've split?" A split leaves a marked corner (k) where the wall was cut.
     splitOf finds the cut that a picked piece or corner belongs to, also after one piece was pulled out into a step:
     {flat: [corner indexes]} for pieces still in line, {move, onto, step} when piece `move` goes back onto the line of piece `onto`. */
  function splitOf(r, i, corner) {
    const W = walls(r), n = W.length, kOn = c => !!r.p[mod(c, n)].k, flat = c => flatAt(W[mod(c - 1, n)], W[mod(c, n)]);
    const line = (a, b) => Math.abs((W[b].a.x - W[a].a.x) * W[a].nx + (W[b].a.y - W[a].a.y) * W[a].ny);
    const marked = r.w.some(w => w.st), stepAt = s => { s = mod(s, n); const a = mod(s - 1, n), b = mod(s + 1, n); if (n < 6 || !(kOn(s) || kOn(s + 1)) || flatAt(W[a], W[s]) || !sameWay(W[a], W[b]) || line(a, b) < EPS) return null;
      if (marked ? !r.w[s].st : W[s].len >= Math.min(W[a].len, W[b].len)) return null;   /* a room pulled apart before U-57 has no mark: its step is the short wall */
      return { step: s, a, b }; };
    const run = c => { const out = []; for (let k = c; flat(k) && out.length < n; k = mod(k - 1, n)) out.push(mod(k, n)); for (let k = mod(c + 1, n); flat(k) && out.length < n; k = mod(k + 1, n)) out.push(k); return out; };
    const pick = (t, picked) => { const st = r.w[t.step].st, stay = [t.a, t.b].find(k => W[k].id === st), on = stay !== undefined ? stay : picked !== undefined ? (picked === t.a ? t.b : t.a) : W[t.a].len >= W[t.b].len ? t.a : t.b;
      return { move: on === t.a ? t.b : t.a, onto: on, step: t.step }; };   /* the piece that was pulled out goes back; with no record, the picked piece, or else the shorter one */
    if (corner) { const c = mod(i, n); if (flat(c)) return { flat: run(c) }; for (const s of [mod(c - 1, n), c]) { const t = stepAt(s); if (t) return pick(t); } return null; }
    for (const c of [mod(i + 1, n), i]) if (flat(c)) return { flat: run(c) };
    const own = stepAt(i); if (own) return pick(own);
    for (const s of [mod(i + 1, n), mod(i - 1, n)]) { const t = stepAt(s); if (t && (t.a === i || t.b === i)) return pick(t, i); }
    return null;
  }
  // make it one wall: pieces still in line lose the cut; a piece that was pulled out goes back onto the line of the other piece first
  function join(r, i, corner) {
    const f = splitOf(r, i, corner); if (!f) return { bad: { type: 'nosplit' } }; const L0 = r.o.length, q = clone(r), n = r.p.length;
    if (f.flat) { for (const c of f.flat) delete q.p[c].k; const t = tidy(q); return { room: t, lost: L0 - t.o.length }; }
    const W = walls(r), w = W[f.move], v = W[f.onto], to = { a: v.a, ux: v.ux, uy: v.uy }, near = mod(f.step, n) === mod(f.move + 1, n) ? mod(f.move + 1, n) : f.move, far = near === f.move ? mod(f.move + 1, n) : f.move;
    const side = W[near === f.move ? mod(f.move + 1, n) : mod(f.move - 1, n)], x = meet(side, to); if (!x) return { bad: { type: 'cross' } };   /* the wall beyond the far end of the piece stretches or shrinks to the old line */
    const other = mod(f.step, n) === mod(f.move + 1, n) ? mod(f.move + 2, n) : mod(f.move - 1, n);
    Object.assign(q.p[far], { x: x.x, y: x.y }); Object.assign(q.p[near], { x: r.p[other].x, y: r.p[other].y }); delete q.p[near].k; delete q.p[other].k; q.w[f.step].set = false;
    q.o = q.o.filter(o => o.wall !== W[f.step].id); const A = walls(r); walls(q).forEach((u, k) => { if (q.w[k].set && Math.abs(u.len - A[k].len) > EPS) q.w[k].set = false; });
    const t = tidy(rehold(refit(r, q))), bad = check(t); return bad ? { bad } : { room: t, lost: L0 - t.o.length };
  }
  // take a wall away: a piece of a split wall joins its other piece, a slant becomes a corner again, a step goes flat, any other wall loses its far corner
  function dropWall(r, i) {
    const n = r.p.length, W = walls(r), g = legs(r, i), L0 = r.o.length, end = q => { const t = tidy(q), bad = check(t); return bad ? { bad } : { room: t, lost: L0 - t.o.length }; };
    if (splitOf(r, i)) { const j = join(r, i); if (j.room) return j; }   /* U-57: deleting the second piece of a split bent the room (it took the far corner away) */
    if (r.w[i].sl && g || g && W[i].odd) { const q = bank(r), a = W[mod(i - 1, n)].id, b = W[mod(i + 1, n)].id, j = (i + 1) % n; q.o = q.o.filter(o => o.wall !== W[i].id); for (const o of q.o) if (o.wall === b) o.pos += g.b; for (const w of q.w) if (w.id === a || w.id === b) w.set = false; Object.assign(q.p[j], { x: g.x.x, y: g.x.y }); q.p.splice(i, 1); q.w.splice(i, 1); return end(q); }
    const st = stepOf(r, i); if (st) { const q = bank(r), v = W[i]; for (const k of [i, (i + 1) % n]) { q.p[k].x += v.nx * st.depth; q.p[k].y += v.ny * st.depth; } const A = walls(r), B = walls(q); B.forEach((w, k) => { if (Math.abs(w.len - A[k].len) > EPS) q.w[k].set = false; }); return end(q); }
    return dropCorner(r, (i + 1) % n);
  }
  // take a corner away: the walls beside it become one
  function dropCorner(r, i) {
    const n = r.p.length; if (n < 4) return { bad: { type: 'few' } }; const W = walls(r), a = W[mod(i - 1, n)], b = W[i], q = bank(r);
    if (flatAt(a, b)) { delete q.p[i].k; const t = tidy(q); return { room: t, lost: 0 }; }
    if (r.o.some(o => o.wall === a.id || o.wall === b.id)) return { bad: { type: 'fit' } };
    q.p.splice(i, 1); q.w.splice(i, 1); const k = q.w.findIndex(w => w.id === a.id); q.w[k] = { id: a.id, set: false }; const t = tidy(q), bad = check(t); return bad ? { bad } : { room: t, lost: 0 };
  }
  // make a corner square again with the smallest move
  function square(r, i) {
    const n = r.p.length, p = r.p[i], a = r.p[mod(i - 1, n)], b = r.p[(i + 1) % n], c = [[a.x, b.y], [b.x, a.y]].map(([x, y]) => ({ x, y, d: Math.hypot(x - p.x, y - p.y) })).sort((x, y) => x.d - y.d);
    if (c[0].d < EPS) return { bad: { type: 'same' } };
    for (const t of c) { const q = moveCorner(r, i, t.x, t.y); if (!check(q)) return { room: q }; } return { bad: { type: 'cross' } };
  }
  // type the angle of a corner: the wall that stands odd turns about it, and its other end runs along the next wall
  function setAngle(r, i, deg) {                                     // turns the wall after the corner; if that cannot work, the wall before it
    const one = turnWall(r, i, deg, false); if (one.bad && one.bad.type === 'sharp') return one; const two = turnWall(r, i, deg, true), ok = [one, two].filter(g => g.room); if (!ok.length) return one;
    const lost = g => r.w.filter(w => w.set && !(g.room.w.find(q => q.id === w.id) || {}).set).map(w => w.id); ok.sort((a, b) => lost(a).length - lost(b).length); const g = ok[0], L = lost(g); return L.length ? { ...g, also: L } : g;   /* U-57: the turn that keeps the typed sizes; if one must give, the page names it */
  }
  function turnWall(r, i, deg, back) {
    const W = walls(r), n = W.length, a = W[mod(i - 1, n)], b = W[i], fwd = (b.odd || !a.odd) !== back, w = fwd ? b : a, next = W[fwd ? (i + 1) % n : mod(i - 2, n)], t = (180 - deg) * Math.PI / 180, u = fwd ? a : b, s = fwd ? t : -t;
    if (!(deg > 9 && deg < 351)) return { bad: { type: 'sharp' } };
    const ux = u.ux * Math.cos(s) - u.uy * Math.sin(s), uy = u.ux * Math.sin(s) + u.uy * Math.cos(s), x = meet({ a: r.p[i], ux: fwd ? ux : -ux, uy: fwd ? uy : -uy }, next); if (!x || x.t < MIN) return { bad: { type: 'cross' } };
    const q = clone(r), far = q.p[fwd ? (i + 1) % n : mod(i - 1, n)]; far.x = x.x; far.y = x.y; q.w[w.i].dir = true; refit(r, q); untype(r, q); const bad = check(q); return bad ? { bad } : { room: q };
  }

  /* ---------- doors and windows ---------- */
  function nearest(r, p, max = Infinity) {
    let best = null;
    for (const w of walls(r)) { if (w.len < EPS) continue; const t = clamp((p.x - w.a.x) * w.ux + (p.y - w.a.y) * w.uy, 0, w.len), x = w.a.x + w.ux * t, y = w.a.y + w.uy * t, d = Math.hypot(p.x - x, p.y - y); if (d < max && (!best || d < best.d)) best = { i: w.i, id: w.id, t, L: w.len, d, x, y }; }
    return best;
  }
  function spans(r, w, width, ignore) {
    const os = r.o.filter(o => o.wall === w.id && o.id !== ignore).sort((a, b) => a.pos - b.pos), out = []; let from = 0;
    for (const o of os) { if (o.pos - from >= width - EPS) out.push([from, o.pos - width]); from = o.pos + o.width; } if (w.len - from >= width - EPS) out.push([from, w.len - width]); return out;
  }
  function into(free, pos) { let best = null; for (const [a, b] of free) { const v = clamp(pos, a, Math.max(a, b)); if (best === null || Math.abs(v - pos) < Math.abs(best - pos)) best = v; } return best; }
  function gaps(r, w, o) {
    let l = 0, q = w.len; for (const k of r.o) if (k.wall === w.id && k.id !== o.id) { if (k.pos < o.pos) l = Math.max(l, k.pos + k.width); else q = Math.min(q, k.pos); }
    return { from: l, to: q, left: o.pos - l, right: q - o.pos - o.width };
  }
  function roomiest(r, width, ids) {
    let best = null; for (const w of walls(r)) if (!ids || ids.includes(w.id)) for (const [a, b] of spans(r, w, width)) if (!best || b - a > best.b - best.a) best = { w, a, b };
    return best && { wall: best.w.id, pos: (best.a + best.b) / 2, slack: best.b - best.a };
  }
  const D = { up: 0, tall: 78.75 }, SIZE = { door: { width: 32, up: 0, tall: 80 }, window: { width: 48, up: 36, tall: 44 },   // U-53: the ten new kinds take the sizes in the owner's Floor Plan Creator shots; door and window keep theirs
    opening: { width: 31.5, ...D }, double: { width: 59, ...D, flip: 2 }, garage: { width: 98.5, ...D }, roller: { width: 98.5, ...D }, sliding: { width: 31.5, ...D }, barn: { width: 31.5, ...D },
    folding: { width: 31.5, ...D, flip: 2 }, dfolding: { width: 31.5, ...D, flip: 2 }, pocket: { width: 31.5, ...D }, dpocket: { width: 31.5, ...D } };
  function addOpening(r, kind, wallId, pos, like) {
    const q = clone(r), w = wall(q, wallId), s = { ...SIZE[kind], ...like }, v = w && into(spans(q, w, s.width), pos); if (!w || v === null) return null;
    const top = r.h.v, o = { id: nid('o'), kind, wall: wallId, pos: v, width: s.width, up: Math.min(s.up, Math.max(0, top - s.tall)), tall: Math.min(s.tall, top), flip: s.flip || 0, hold: 'a' }; o.hold = holdOf(w, o); q.o.push(o); return { room: q, id: o.id };
  }
  function setOpening(r, id, to) {                                                    // {pos} {width} {left} {right} {up} {tall}: only if it fits
    const q = clone(r), o = q.o.find(k => k.id === id), w = wall(q, o.wall), g = gaps(q, w, o);
    if (to.width !== undefined) { const c = o.kind === 'door' ? (o.flip % 2 ? o.pos + o.width - to.width : o.pos) : o.pos + (o.width - to.width) / 2; o.width = to.width; o.pos = g.to - g.from >= to.width - EPS ? clamp(c, g.from, g.to - to.width) : c; }
    if (to.left !== undefined) o.pos = g.from + to.left; if (to.right !== undefined) o.pos = g.to - to.right - o.width; if (to.pos !== undefined) o.pos = to.pos;
    for (const k of ['up', 'tall', 'flip', 'set', 'pin']) if (to[k] !== undefined) o[k] = to[k];
    if (Math.min(o.pos - g.from, g.to - o.pos - o.width) < -EPS * 5) return { bad: { type: 'fit' } }; const bad = check(q); if (bad) return { bad }; o.hold = holdOf(w, o); return { room: q };
  }
  function setHeight(r, v) { const q = clone(r); if (!(v >= 12)) return { bad: { type: 'short' } }; if (v > MAXH) return { bad: { type: 'high' } }; q.h = { v, set: true }; const bad = check(q); return bad ? { bad } : { room: q }; }

  /* ---------- magnets ----------
     Every magnet has a place (v), a name, and what it lines up with. p: strength order, 5 strongest. */
  function openingMags(r, w, o) {
    const W = o.width, len = w.len, mags = [], os = r.o.filter(k => k.wall === w.id && k.id !== o.id).sort((a, b) => a.pos - b.pos);
    mags.push({ v: (len - W) / 2, p: 5, kind: 'middle', label: 'Middle' }); const e = [0, ...os.flatMap(k => [k.pos, k.pos + k.width]), len];
    if (os.length) for (let i = 0; i < e.length; i += 2) if (e[i + 1] - e[i] > W + 2) mags.push({ v: (e[i] + e[i + 1] - W) / 2, p: 4, kind: 'even', label: 'Even gaps' });
    for (const k of os) { const l = k.pos, q = len - k.pos - k.width; if (q > 1) mags.push({ v: q, p: 3, kind: 'same', label: 'Same gap', ref: k.id }); if (l > 1) mags.push({ v: len - l - W, p: 3, kind: 'same', label: 'Same gap', ref: k.id }); }
    for (let i = 1; i < os.length; i++) { const g = os[i].pos - os[i - 1].pos - os[i - 1].width; if (g > 1) mags.push({ v: os[i].pos + os[i].width + g, p: 3, kind: 'same', label: 'Same gap' }, { v: os[i - 1].pos - g - W, p: 3, kind: 'same', label: 'Same gap' }); }
    const all = walls(r);
    for (const k of r.o) { const f = all.find(v => v.id === k.wall); if (!f || f.ux * w.ux + f.uy * w.uy > -.999) continue; const c = along(f, k.pos + k.width / 2), s = (c.x - w.a.x) * w.ux + (c.y - w.a.y) * w.uy; if (s > 0 && s < len) mags.push({ v: s - W / 2, p: 3, kind: 'across', label: 'In line', ref: k.id }); }
    return mags.filter(m => m.v >= -EPS && m.v <= len - W + EPS);
  }
  // for a wall that is being pulled: in line with a corner that stays, or as long as another wall
  function wallMags(r, g) {
    const W = walls(r), w = W[g.i], mags = g.step ? [{ v: 0, p: 5, kind: 'flat', label: 'Flat' }] : [];
    for (const p of g.still) { const v = (p.x - w.a.x) * w.nx + (p.y - w.a.y) * w.ny; if (Math.abs(v) > .01) mags.push({ v, p: 4, kind: 'line', label: 'In line', at: { x: p.x, y: p.y } }); }
    const D = 8, B = walls(g.go(D)), R = {}; B.forEach(k => R[k.id] = k.len); const rate = W.map(k => ((R[k.id] ?? k.len) - k.len) / D);
    W.forEach((a, i) => { if (Math.abs(rate[i]) > .5) W.forEach((b, j) => { if (j !== i && Math.abs(rate[j]) < 1e-6 && b.len > 12) { const v = (b.len - a.len) / rate[i]; if (Math.abs(v) > .01) mags.push({ v, p: 2, kind: 'same', label: 'Same length', refs: [a.id, b.id] }); } }); });
    return mags;
  }
  /* The rules of the owner's design "2 · Paper": within 12 points of the screen a corner jumps in line with another corner,
     across and down separately, its own neighbours a little sooner; otherwise onto a 45° line; otherwise to the next step. */
  function cornerSnap(r, i, raw, px, step, range = 12) {
    const n = r.p.length, prev = r.p[mod(i - 1, n)], next = r.p[(i + 1) % n], tol = range / px, to = v => step ? Math.round(v / step) * step : v, hits = [];
    const pick = ax => { let best = null, bd = tol; r.p.forEach((c, k) => { if (k === i) return; const d = Math.abs(raw[ax] - c[ax]) * (c === prev || c === next ? .8 : 1);   /* U-61: a neighbour reaches 1.25 times as far (was 1.67) */ if (d < bd) { bd = d; best = c; } }); return best; }, cx = range ? pick('x') : null, cy = range ? pick('y') : null;
    if (cx) hits.push({ at: cx, ax: 'x' }); if (cy) hits.push({ at: cy, ax: 'y' }); if (hits.length) return { x: cx ? cx.x : to(raw.x), y: cy ? cy.y : to(raw.y), hits, label: cx && cy && [cx, cy].every(c => c === prev || c === next) && cx !== cy ? 'Square' : 'In line' };
    if (range) for (const c of [prev, next]) for (const [ux, uy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const h = Math.SQRT1_2, t = ((raw.x - c.x) * ux + (raw.y - c.y) * uy) * h; if (t > 0 && Math.abs((raw.x - c.x) * uy - (raw.y - c.y) * ux) * h < tol) { const l = to(t); return { x: c.x + ux * h * l, y: c.y + uy * h * l, hits: [{ at: c, ax: 'd' }], label: '45°' }; } }
    return { x: to(raw.x), y: to(raw.y), hits: [], label: '' };
  }
  // firm: within `range` points it jumps onto the nearest magnet and stays until you leave that range; otherwise steps
  function firm(raw, mags, px, step, range = 12) {
    let hit = null, bd = range; for (const m of mags) { const d = Math.abs(m.v - raw) * px / (m.p > 2 ? 1 : .6); if (d < bd) { bd = d; hit = m; } }
    return { v: hit ? hit.v : step ? Math.round(raw / step) * step : raw, hit };
  }
  /* soft: a magnet holds while the finger is within a few points of it, then lets the thing catch up over the next few.
     Nothing jumps, and every spot beside a magnet can be reached. */
  function pull(raw, mags, px, step) {
    const reach = m => m.p >= 3 ? 27 : 18, holdPx = m => m.p >= 3 ? 10 : 7;
    const keep = mags.filter((m, i) => isFinite(m.v) && !mags.some((o, j) => j !== i && (o.p > m.p || (o.p === m.p && j < i)) && Math.abs(o.v - m.v) * px < (o.p > m.p ? reach(o) : .5))).sort((a, b) => a.v - b.v);
    let out = { v: raw, hit: null };
    keep.forEach((m, i) => {
      const x = (raw - m.v) * px, side = x < 0 ? keep[i - 1] : keep[i + 1], room = side ? Math.abs(side.v - m.v) * px / 2 : Infinity, b = Math.min(reach(m), room), a = Math.min(holdPx(m), b * .45); if (Math.abs(x) > b) return;
      out = Math.abs(x) <= a ? { v: m.v, hit: m } : { v: m.v + Math.sign(x) * (Math.abs(x) - a) * b / (b - a) / px, hit: null };
    });
    return out.hit || !step ? out : { v: Math.round(out.v / step) * step, hit: null };
  }

  /* ---------- live distances ----------
     From a point on a wall straight across to the first wall in the way. dir 1: into the room, -1: outside, where it only counts
     when another part of the same room is there. */
  function across(r, from, n, skip = []) {
    let best = null;
    for (const w of walls(r)) {
      if (skip.includes(w.id) || w.len < EPS) continue; const d = n.x * w.uy - n.y * w.ux; if (Math.abs(d) < 1e-6) continue;
      const qx = w.a.x - from.x, qy = w.a.y - from.y, t = (qx * w.uy - qy * w.ux) / d, s = (qx * n.y - qy * n.x) / d; if (t < .01 || s < -EPS || s > w.len + EPS) continue; if (!best || t < best.d) best = { d: t, id: w.id, x: from.x + n.x * t, y: from.y + n.y * t };
    }
    return best;
  }

  /* ---------- numbers ---------- */
  // inches go to the nearest 1/16, written the way a tape is read: 147 5/16″
  const frac16 = k => { let d = 16; while (k && k % 2 === 0) { k /= 2; d /= 2; } return k ? k + '/' + d : ''; };
  function fmt(v, unit = 'in') {
    v = Math.max(0, v); if (unit === 'cm') return +(v * 2.54).toFixed(1) + ' cm'; if (unit === 'm') return (v * .0254).toFixed(Math.abs(v * 2.54 - Math.round(v * 2.54)) < .03 ? 2 : 3) + ' m';
    const e = Math.round(v * 16), f = frac16(e % 16), inch = n => (n || !f ? n : '') + (n && f ? ' ' : '') + f + '″'; if (unit === 'in') return inch(Math.floor(e / 16));
    const ft = Math.floor(e / 192), i = Math.floor(e % 192 / 16); return ft ? ft + '′ ' + (i === 0 && f ? '0 ' + f + '″' : inch(i)) : inch(i);   /* U-49 (owner, 2026-12-27: "I need to see the inches in the measurements"): a whole foot still says its inches, 15′ 0″ */
  }
  const fmtArea = (v, unit = 'in') => unit === 'cm' || unit === 'm' ? (v * .00064516).toFixed(1) + ' m²' : Math.round(v / 144) + ' ft²';

  return { EPS, MIN, MAX, MAXH, span, mod, clone, clamp, nid, cleanPts, area2, make, shape, walls, wall, area, along, box, angle, meet, check, known, todo, bank, refit, holdOf, setLength, neat, grip, slide, held, moveCorner, tidy, split, slant, legs, setLegs, nook, stepOf, dropWall, dropCorner, splitOf, join, square, typedHolds, setAngle,
    nearest, spans, into, gaps, roomiest, SIZE, addOpening, setOpening, setHeight, openingMags, wallMags, cornerSnap, firm, pull, across, fmt, fmtArea, frac16 };
})();
if (typeof module !== 'undefined') module.exports = Poly;

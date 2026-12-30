/* The room as solid shapes, for the 3D view (3D editing, Dec 30 2026). No screen code in here: it takes the builder's own room and gives back flat faces,
   each with the thing it belongs to (ref), so drawing, picking and, later, placing acoustic pieces all read the same shapes. Lengths are inches,
   x right, y down the plan, z up from the floor. Walls run so that inside is on their (nx, ny) side.
   build(room, more) -> { groups, W, ceil, topMost, P }
   group = { key, kind: floor | wall | low | ceil | thing | item, wall?, ref, faces, edges }
   face  = { k, ref, p: [[x,y,z]...], n: [nx,ny,nz], t: triangles as point numbers }     edge = { k, a, b } */
const Mesh3 = (() => {
  const mod = (i, n) => ((i % n) + n) % n;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // a corner of the outline pushed out by t, so walls meet in a clean mitre
  function outer(W, i, t) {
    const b = W[i], a = W[mod(i - 1, W.length)], D = a.nx * b.ny - a.ny * b.nx;
    if (Math.abs(D) < 1e-4) return [b.a.x - b.nx * t, b.a.y - b.ny * t];
    let x = -t * (b.ny - a.ny) / D, y = -t * (a.nx - b.nx) / D; const l = Math.hypot(x, y), most = t * 3; if (l > most) { x *= most / l; y *= most / l; }
    return [b.a.x + x, b.a.y + y];
  }
  // any simple outline cut into triangles (point numbers)
  function ears(p) {
    const n = p.length, idx = [...Array(n).keys()], out = []; if (n === 4) { const c = i => { const a = p[mod(i - 1, 4)], b = p[i], d = p[mod(i + 1, 4)]; return (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]); }, s = [0, 1, 2, 3].map(c); if (s.every(v => v >= 0) || s.every(v => v <= 0)) return [[0, 1, 2], [0, 2, 3]]; }
    const area = p.reduce((s, a, i) => { const b = p[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0), sg = area < 0 ? -1 : 1;
    const inT = (q, a, b, c) => { const f = (u, v) => ((v[0] - u[0]) * (q[1] - u[1]) - (v[1] - u[1]) * (q[0] - u[0])) * sg; return f(a, b) > 1e-9 && f(b, c) > 1e-9 && f(c, a) > 1e-9; };
    for (let guard = n * n; idx.length > 3 && guard--;) { let cut = -1;
      for (let k = 0; k < idx.length; k++) { const i = idx[mod(k - 1, idx.length)], j = idx[k], m = idx[(k + 1) % idx.length], a = p[i], b = p[j], c = p[m], turn = ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) * sg; if (turn <= 1e-9) { if (Math.abs(turn) <= 1e-9) { cut = k; break; } continue; } if (idx.some(q => q !== i && q !== j && q !== m && inT(p[q], a, b, c))) continue; cut = k; break; }
      if (cut < 0) break; const L = idx.length; out.push([idx[mod(cut - 1, L)], idx[cut], idx[(cut + 1) % L]]); idx.splice(cut, 1); }
    if (idx.length === 3) out.push([...idx]); return out;
  }
  const fan = n => Array.from({ length: n - 2 }, (_, i) => [0, i + 1, i + 2]);
  const F = (k, ref, p, n, t) => ({ k, ref, p, n: n || unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))), t: t || fan(p.length) });

  // the ceiling as the ceiling core gives it, or one flat piece at the room's height
  function ceilingOf(room, W, B) {
    if (B && B.P && B.P.length) { const seen = []; const face = q => { let i = seen.findIndex(e => Math.abs(e.a - q.a) < 1e-4 && Math.abs(e.b - q.b) < 1e-4 && Math.abs(e.c - q.c) < .01); if (i < 0) i = seen.push(q) - 1; return 'c' + i; };   // one slope can come in several pieces: they share one id, so it is one surface to tap and to hang things on
      return { P: B.P.map(q => ({ id: face(q), p: q.p, a: q.a, b: q.b, c: q.c, part: q.part, panel: q.panel })), steps: B.steps.map(s => s.q), tops: B.tops, topMost: B.topMost }; }
    const h = room.h.v; return { P: [{ id: 'flat', p: room.p.map(q => [q.x, q.y]), a: 0, b: 0, c: h, flat: 1 }], steps: [], tops: W.map(w => ({ w: w.i, d0: 0, d1: w.len, z0: h, z1: h })), topMost: h };
  }
  const zAt = (t, d) => t.d1 - t.d0 > .01 ? t.z0 + (t.z1 - t.z0) * (d - t.d0) / (t.d1 - t.d0) : t.z0;

  function wallGroup(room, W, w, C, T) {
    const n = W.length, faces = [], edges = [], ref = { t: 'w', id: w.id, i: w.i }, os = room.o.filter(o => o.wall === w.id).sort((a, b) => a.pos - b.pos), tops = C.tops.filter(t => t.w === w.i).sort((a, b) => a.d0 - b.d0);
    if (!tops.length) tops.push({ w: w.i, d0: 0, d1: w.len, z0: C.topMost, z1: C.topMost });
    const o0 = outer(W, w.i, T), o1 = outer(W, (w.i + 1) % n, T), inn = (d, z) => [w.a.x + w.ux * d, w.a.y + w.uy * d, z], out = (d, z) => d < .01 ? [o0[0], o0[1], z] : d > w.len - .01 ? [o1[0], o1[1], z] : [w.a.x + w.ux * d - w.nx * T, w.a.y + w.uy * d - w.ny * T, z];
    const N = [w.nx, w.ny, 0], M = [-w.nx, -w.ny, 0], up = [0, 0, 1];
    const cuts = [...new Set([0, w.len, ...os.flatMap(o => [o.pos, o.pos + o.width]), ...tops.flatMap(t => [t.d0, t.d1])].map(v => Math.round(Math.max(0, Math.min(w.len, v)) * 1e4) / 1e4))].sort((a, b) => a - b);
    const topOf = m => tops.find(t => m >= t.d0 - .01 && m <= t.d1 + .01) || tops.reduce((a, b) => Math.abs((a.d0 + a.d1) / 2 - m) < Math.abs((b.d0 + b.d1) / 2 - m) ? a : b); let last = null;
    for (let i = 0; i < cuts.length - 1; i++) {
      const d0 = cuts[i], d1 = cuts[i + 1], m = (d0 + d1) / 2; if (d1 - d0 < .02) continue; const t = topOf(m), z0 = zAt(t, d0), z1 = zAt(t, d1); let lo = 0;
      for (const o of [...os.filter(o => m > o.pos && m < o.pos + o.width).sort((a, b) => (a.up || 0) - (b.up || 0)), null]) {
        const a = o ? Math.min(o.up || 0, z0) : z0, b = o ? Math.min(o.up || 0, z1) : z1;
        if (Math.max(a, b) - lo > .02) { faces.push(F('wall', ref, [inn(d0, lo), inn(d1, lo), inn(d1, b), inn(d0, a)], N), F('out', ref, [out(d0, lo), out(d1, lo), out(d1, b), out(d0, a)], M)); }
        if (o) lo = (o.up || 0) + o.tall;
      }
      faces.push(F('cap', ref, [inn(d0, z0), inn(d1, z1), out(d1, z1), out(d0, z0)], unit([-(z1 - z0) * w.ux / (d1 - d0), -(z1 - z0) * w.uy / (d1 - d0), 1]))); edges.push({ k: 'top', a: inn(d0, z0), b: inn(d1, z1) }, { k: 'topOut', a: out(d0, z0), b: out(d1, z1) });
      if (last !== null && Math.abs(last - z0) > .05) { faces.push(F('cap', ref, [inn(d0, last), out(d0, last), out(d0, z0), inn(d0, z0)], [w.ux, w.uy, 0])); edges.push({ k: 'top', a: inn(d0, last), b: inn(d0, z0) }); } last = z1;
    }
    const zS = zAt(topOf(0), 0), zE = zAt(topOf(w.len), w.len);
    edges.push({ k: 'base', a: inn(0, 0), b: inn(w.len, 0) }, { k: 'corner', a: inn(0, 0), b: inn(0, zS) }, { k: 'corner', a: inn(w.len, 0), b: inn(w.len, zE) }, { k: 'cornerOut', a: out(0, 0), b: out(0, zS) }, { k: 'cornerOut', a: out(w.len, 0), b: out(w.len, zE) }, { k: 'baseOut', a: out(0, 0), b: out(w.len, 0) }, { k: 'join', a: inn(0, zS), b: out(0, zS) }, { k: 'join', a: inn(w.len, zE), b: out(w.len, zE) });
    for (const o of os) {
      const r = { t: 'o', id: o.id, wall: w.id, i: w.i, kind: o.kind }, a = o.pos, b = o.pos + o.width, y0 = o.up || 0, y1 = y0 + o.tall, win = o.kind === 'window', mid = win ? T * .5 : T * .72;
      faces.push(F('reveal', r, [inn(a, y0), out(a, y0), out(a, y1), inn(a, y1)], [w.ux, w.uy, 0]), F('reveal', r, [inn(b, y0), out(b, y0), out(b, y1), inn(b, y1)], [-w.ux, -w.uy, 0]), F('reveal', r, [inn(a, y1), inn(b, y1), out(b, y1), out(a, y1)], [0, 0, -1])); if (y0 > .5) faces.push(F('reveal', r, [inn(a, y0), inn(b, y0), out(b, y0), out(a, y0)], up));
      const at = (d, z, k) => [w.a.x + w.ux * d - w.nx * k, w.a.y + w.uy * d - w.ny * k, z];
      if (o.kind !== 'opening') faces.push(F(win ? 'glass' : 'door', r, [at(a, y0, mid), at(b, y0, mid), at(b, y1, mid), at(a, y1, mid)], N)); else faces.push(F('hole', r, [at(a, y0, mid), at(b, y0, mid), at(b, y1, mid), at(a, y1, mid)], N));
      const box = (k, x0, x1, u0, u1, m) => edges.push({ k, a: at(x0, u0, m), b: at(x1, u0, m), o: o.id }, { k, a: at(x1, u0, m), b: at(x1, u1, m), o: o.id }, { k, a: at(x1, u1, m), b: at(x0, u1, m), o: o.id }, { k, a: at(x0, u1, m), b: at(x0, u0, m), o: o.id });
      box('open', a, b, y0, y1, 0);
      if (win) { edges.push({ k: 'bar', a: at((a + b) / 2, y0, mid - .1), b: at((a + b) / 2, y1, mid - .1), o: o.id }, { k: 'bar', a: at(a, (y0 + y1) / 2, mid - .1), b: at(b, (y0 + y1) / 2, mid - .1), o: o.id }); }
      else if (o.kind !== 'opening') { const g = o.width * .14, h = o.tall; box('panel', a + g, b - g, y0 + h * .08, y0 + h * .44, mid - .1); box('panel', a + g, b - g, y0 + h * .52, y0 + h * .93, mid - .1); const s = o.flip & 1 ? a + o.width * .08 : b - o.width * .08; edges.push({ k: 'knob', a: at(s, y0 + 36, mid - 1.2), b: at(s, y0 + 39, mid - 1.2), o: o.id }); }
    }
    return { key: 'w:' + w.id, kind: 'wall', wall: w.i, ref, faces, edges };
  }

  // a shape standing on the floor or lifted off it: its outline pulled up from z0 to z1
  function block(k, ref, O, z0, z1, faces, edges, quiet) {
    const n = O.length, cw = O.reduce((s, a, i) => { const b = O[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? 1 : -1;
    O.forEach((a, i) => { const b = O[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; faces.push(F(k, ref, [[...a, z0], [...b, z0], [...b, z1], [...a, z1]], [cw * ey / l, -cw * ex / l, 0])); const p = O[mod(i - 1, n)], bend = Math.abs(((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / (l * (Math.hypot(a[0] - p[0], a[1] - p[1]) || 1))); edges.push({ k: 'thing', a: [...a, z1], b: [...b, z1] }, { k: 'thing', a: [...a, z0], b: [...b, z0] }); if (bend > .35 && !quiet) edges.push({ k: 'thing', a: [...a, z0], b: [...a, z1] }); });
    const t = ears(O); faces.push(F(k + 'Top', ref, O.map(q => [...q, z1]), [0, 0, 1], t), F(k, ref, O.map(q => [...q, z0]), [0, 0, -1], t));
  }
  const rect = (cx, cy, w, d, a) => { const c = Math.cos(a), s = Math.sin(a); return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]); };
  function pianoGroup(p, O, PI) {
    const faces = [], edges = [], ref = { t: 'pi', id: p.id }, out = O.map(q => [q.x, q.y]);
    if (p.shape === 'grand') { const z0 = p.h * .64; block('piano', ref, out, z0, p.h, faces, edges); const at = (u, v) => { const q = PI.place(p, u, v); return [q.x, q.y]; }, legs = [at(-p.w * .4, p.d * .36), at(p.w * .4, p.d * .36), at(-p.w * .22, -p.d * .36)]; for (const l of legs) block('piano', ref, rect(l[0], l[1], 4.5, 4.5, p.a * Math.PI / 180), 0, z0, faces, edges); const key = [at(-p.w * .43, p.d * .5 + .3), at(p.w * .43, p.d * .5 + .3)], n = PI.axes(p); faces.push(F('keys', ref, [[...key[0], z0 + 3], [...key[1], z0 + 3], [...key[1], z0 + 7], [...key[0], z0 + 7]], [n.vx, n.vy, 0])); }
    else { block('piano', ref, out, 0, p.h, faces, edges); const at = (u, v) => { const q = PI.place(p, u, v); return [q.x, q.y]; }, n = PI.axes(p), key = [at(-p.w * .44, p.d * .5 + .3), at(p.w * .44, p.d * .5 + .3)]; faces.push(F('keys', ref, [[...key[0], 25], [...key[1], 25], [...key[1], 29], [...key[0], 29]], [n.vx, n.vy, 0])); }
    return { key: 'pi:' + p.id, kind: 'thing', ref, faces, edges, foot: out };
  }

  /* A surface as a flat sheet with its own two directions: where a point on it is, kept as distances along the surface itself. What hangs on a wall keeps
     its place when the wall moves, because it is stored on the wall and not in the room. at(u, v, out) gives the point in the room. */
  function surface(M, on) {
    if (on.t === 'w') { const w = M.W.find(w => w.id === on.id); return w && { n: [w.nx, w.ny, 0], u: [w.ux, w.uy, 0], v: [0, 0, 1], o: [w.a.x, w.a.y, 0], w: w.len }; }
    if (on.t === 'c') { const q = M.ceil.P.find(q => q.id === on.id) || M.ceil.P[0], all = M.ceil.P.filter(e => e.id === q.id), n = unit([q.a, q.b, -1]), l = Math.hypot(q.a, q.b), up = l < 1e-6 ? [0, -1] : [q.a / l, q.b / l], v = unit([up[0], up[1], q.a * up[0] + q.b * up[1]]), u = unit(cross(v, n)), [mx, my] = middle(all.map(e => e.p)); return { n, u, v, o: [mx, my, q.a * mx + q.b * my + q.c] }; }
    const c = M.W.reduce((s, w) => [s[0] + w.a.x / M.W.length, s[1] + w.a.y / M.W.length], [0, 0]); return { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [c[0], c[1], 0] };
  }
  // the middle of a flat surface by its area, over all its pieces
  function middle(L) { let A = 0, x = 0, y = 0; for (const p of L) { let a2 = 0, X = 0, Y = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length], k = a[0] * b[1] - b[0] * a[1]; a2 += k; X += (a[0] + b[0]) * k; Y += (a[1] + b[1]) * k; }); if (Math.abs(a2) < 1e-6) continue; const w = Math.abs(a2); A += w; x += X / (3 * a2) * w; y += Y / (3 * a2) * w; } return A ? [x / A, y / A] : L[0][0]; }
  const onto = (s, u, v, out) => [0, 1, 2].map(i => s.o[i] + s.u[i] * u + s.v[i] * v + s.n[i] * out);
  // a piece on a surface, only as a sample of what comes later: { id, kind, on, u, v, w, h, d, gap }
  function itemGroup(M, it) {
    const faces = [], edges = [], ref = { t: 'it', id: it.id };
    if (it.kind === 'trap') { const w = M.W.find(w => w.id === it.on.id), p = M.W[mod(w.i - 1, M.W.length)], c = [w.a.x, w.a.y], s = it.w, a = [c[0] + w.ux * s, c[1] + w.uy * s], b = [c[0] - p.ux * s, c[1] - p.uy * s]; for (let i = 0; i < (it.n || 1); i++) block('item', ref, [c, a, b], it.v + i * it.h, it.v + (i + 1) * it.h - .4, faces, edges); return { key: 'it:' + it.id, kind: 'item', wall: w.i, wall2: p.i, ref, faces, edges }; }
    const s = surface(M, it.on), box = (u0, u1, v0, v1, z0, z1, k = 'item', line = true) => { const q = (u, v, z) => onto(s, u, v, z), neg = v => v.map(x => -x), A = [q(u0, v0, z1), q(u1, v0, z1), q(u1, v1, z1), q(u0, v1, z1)], B = [q(u0, v0, z0), q(u1, v0, z0), q(u1, v1, z0), q(u0, v1, z0)]; faces.push(F(k + 'Top', ref, A, s.n), F(k, ref, B, neg(s.n)), F(k, ref, [B[0], B[1], A[1], A[0]], neg(s.v)), F(k, ref, [B[1], B[2], A[2], A[1]], s.u), F(k, ref, [B[2], B[3], A[3], A[2]], s.v), F(k, ref, [B[3], B[0], A[0], A[3]], neg(s.u))); if (line) for (let i = 0; i < 4; i++) edges.push({ k: 'item', a: A[i], b: A[(i + 1) % 4] }, { k: 'item', a: B[i], b: A[i] }, { k: 'item', a: B[i], b: B[(i + 1) % 4] }); };
    const g = it.gap || 0;
    if (it.kind === 'diffuser') { const n = 7, deep = [0, .3, 1, .55, 1, .3, 0], m = it.w / n; for (let i = 0; i < n; i++) box(it.u - it.w / 2 + i * m, it.u - it.w / 2 + (i + 1) * m, it.v - it.h / 2, it.v + it.h / 2, g, g + it.d * (.25 + .75 * deep[i])); }
    else if (it.kind === 'cloud') { const n = 8, m = it.h / n; for (let i = 0; i < n; i++) { const a = Math.sin(i / n * Math.PI * 2) * 1.6; box(it.u - it.w / 2, it.u + it.w / 2, it.v - it.h / 2 + i * m, it.v - it.h / 2 + (i + 1) * m, g + a, g + a + it.d, 'item', false); } const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => onto(s, it.u + a * it.w / 2, it.v + b * it.h / 2, g + it.d)), e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => onto(s, it.u + a * it.w * .42, it.v + b * it.h * .42, g)); c.forEach((p, i) => edges.push({ k: 'item', a: p, b: c[(i + 1) % 4] })); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => edges.push({ k: 'wire', a: e[i], b: onto(s, it.u + a * it.w * .42, it.v + b * it.h * .42, 0) })); }
    else box(it.u - it.w / 2, it.u + it.w / 2, it.v - it.h / 2, it.v + it.h / 2, g, g + it.d);
    return { key: 'it:' + it.id, kind: 'item', wall: it.on.t === 'w' ? M.W.find(w => w.id === it.on.id).i : undefined, ceil: it.on.t === 'c', ref, faces, edges };
  }

  function build(room, { walls, built = null, thick = 4.5, PI = null, items = [], low = false }) {
    const W = walls(room).map((w, i) => ({ ...w, i })), C = ceilingOf(room, W, built), n = W.length, T = thick, groups = [];
    const O = room.p.map(q => [q.x, q.y]), R = W.map((w, i) => outer(W, i, T)), floor = { t: 'floor' };
    const slab = { key: 'floor', kind: 'floor', ref: floor, faces: [F('floor', floor, O.map(q => [...q, 0]), [0, 0, 1], ears(O))], edges: [] };
    W.forEach((w, i) => { const j = (i + 1) % n; slab.faces.push(F('rim', floor, [[...O[i], 0], [...O[j], 0], [...R[j], 0], [...R[i], 0]], [0, 0, 1]), F('slab', floor, [[...R[i], 0], [...R[j], 0], [...R[j], -5], [...R[i], -5]], [-w.nx, -w.ny, 0])); slab.edges.push({ k: 'slab', a: [...R[i], -5], b: [...R[j], -5] }); });
    slab.faces.push(F('slab', floor, R.map(q => [...q, -5]), [0, 0, -1], ears(R))); groups.push(slab);
    for (const w of W) groups.push(wallGroup(room, W, w, C, T));
    const top = { key: 'ceil', kind: 'ceil', ref: { t: 'ceil' }, faces: [], edges: [] };
    for (const q of C.P) { const p = q.p.map(v => [v[0], v[1], q.a * v[0] + q.b * v[1] + q.c]); top.faces.push(F('ceil', { t: 'c', id: q.id }, p, unit([q.a, q.b, -1]), q.flat ? ears(q.p) : null)); }
    for (const s of C.steps) top.faces.push(F('step', { t: 'c', id: 'step' }, s)); groups.push(top);
    if (built && built.lines) for (const l of built.lines) top.edges.push({ k: 'ceil', a: l.a, b: l.b });
    const M = { groups, W, ceil: C, topMost: C.topMost, T, room };
    if (PI) for (const p of room.pi || []) groups.push(pianoGroup(p, PI.outline(p), PI));
    if (low) for (const w of W) groups.push(lowGroup(M, w.i));
    for (const it of items) groups.push(itemGroup(M, it));
    return M;
  }

  // a wall cut down to a low edge, open where a door is: today's look for the walls in front
  function lowGroup(M, i, z = 5) {
    const w = M.W[i], ref = { t: 'w', id: w.id, i }, faces = [], edges = [], at = (d, o, h) => [w.a.x + w.ux * d - w.nx * o, w.a.y + w.uy * d - w.ny * o, h], os = M.room.o.filter(o => o.wall === w.id && o.kind !== 'window' && (o.up || 0) < 1).sort((a, b) => a.pos - b.pos); let from = 0;
    for (const [a, b] of [...os.map(o => [o.pos, o.pos + o.width]), [w.len, w.len]]) { if (a - from > .1) { const q = (h, o) => [at(from, o, h), at(a, o, h)], [A, B] = q(0, M.T), [C, D] = q(z, M.T), [E, G] = q(z, 0), [H, I] = q(0, 0); faces.push(F('lowOut', ref, [A, B, D, C], [-w.nx, -w.ny, 0]), F('lowTop', ref, [C, D, G, E], [0, 0, 1]), F('lowIn', ref, [H, I, G, E], [w.nx, w.ny, 0]), F('lowOut', ref, [A, C, E, H], [-w.ux, -w.uy, 0]), F('lowOut', ref, [B, D, G, I], [w.ux, w.uy, 0])); } from = b; }
    for (const o of M.room.o) if (o.wall === w.id && o.kind === 'window') faces.push(F('lowWin', { t: 'o', id: o.id, wall: w.id, i }, [at(o.pos, 0, z + .05), at(o.pos + o.width, 0, z + .05), at(o.pos + o.width, M.T, z + .05), at(o.pos, M.T, z + .05)], [0, 0, 1]));
    return { key: 'low:' + w.id, kind: 'low', wall: i, ref, faces, edges };
  }

  /* The room laid open like a cardboard box: k 0 is the room as it stands, 1 has every wall flat on the floor with its inside up, and the ceiling folded
     out past the wall `hinge`. What hangs on a wall goes with the wall, because it is measured along, up and off that wall. */
  function unfolder(M, k, hinge) {
    const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2), H = M.W.map(w => { const t = M.ceil.tops.filter(t => t.w === w.i); return t.length ? Math.min(...t.map(t => Math.min(t.z0, t.z1))) : M.topMost; });
    const local = (w, p) => { const x = p[0] - w.a.x, y = p[1] - w.a.y; return [x * w.ux + y * w.uy, x * w.nx + y * w.ny, p[2]]; }, back = (w, d, o, z) => [w.a.x + w.ux * d + w.nx * o, w.a.y + w.uy * d + w.ny * o, z];
    const wall = (i, p) => { const w = M.W[i], [d, o, z] = local(w, p); return back(w, d, o * c - z * s, z * c + o * s); }, ceil = p => { const w = M.W[hinge], [d, o, z] = local(w, p), dz = z - H[hinge]; return wall(hinge, back(w, d, o * c - dz * s, H[hinge] + o * s + dz * c)); };
    return { wall, ceil, of: g => g.kind === 'ceil' || g.ceil ? ceil : g.kind === 'wall' || g.wall !== undefined ? p => wall(g.wall, p) : null };
  }
  function unfold(M, k, hinge) {
    const U = unfolder(M, k, hinge); return { ...M, U, groups: M.groups.map(g => { const m = U.of(g); if (!m) return g; const o = m([0, 0, 0]), turn = n => sub(m(n), o); return { ...g, faces: g.faces.map(f => ({ ...f, p: f.p.map(m), n: turn(f.n) })), edges: g.edges.map(e => ({ ...e, a: m(e.a), b: m(e.b) })) }; }) };
  }

  // the first face a line of sight meets. ok(group, face) says what may be hit. { g, f, ref, at: [x,y,z], d }
  function pick(M, o, d, ok = () => true) {
    let best = null;
    for (const g of M.groups) for (const f of g.faces) { const m = d[0] * f.n[0] + d[1] * f.n[1] + d[2] * f.n[2]; if (Math.abs(m) < 1e-7) continue; const p0 = f.p[0], t = ((p0[0] - o[0]) * f.n[0] + (p0[1] - o[1]) * f.n[1] + (p0[2] - o[2]) * f.n[2]) / m; if (t < 1e-3 || best && t >= best.d - 1e-6 || !ok(g, f)) continue;
      const q = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], ax = Math.abs(f.n[0]) > Math.abs(f.n[1]) ? Math.abs(f.n[0]) > Math.abs(f.n[2]) ? 0 : 2 : Math.abs(f.n[1]) > Math.abs(f.n[2]) ? 1 : 2, i = ax === 0 ? 1 : 0, j = ax === 2 ? 1 : 2;
      for (const [a, b, c] of f.t) { const s = (u, v) => (v[i] - u[i]) * (q[j] - u[j]) - (v[j] - u[j]) * (q[i] - u[i]), x = s(f.p[a], f.p[b]), y = s(f.p[b], f.p[c]), z = s(f.p[c], f.p[a]); if (x >= -1e-6 && y >= -1e-6 && z >= -1e-6 || x <= 1e-6 && y <= 1e-6 && z <= 1e-6) { best = { g, f, ref: f.ref, at: q, d: t }; break; } } }
    return best;
  }
  return { build, pick, lowGroup, unfold, surface, onto, ears, outer, unit, cross, sub, dot, rect };
})();
if (typeof module !== 'undefined') module.exports = Mesh3;

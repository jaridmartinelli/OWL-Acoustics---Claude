/* Piano rules: sizes, outlines, gaps to walls, fitting, search. No snapping, on purpose: people do not line pianos up. No drawing, no page. Inches; x to the right, y down; angles in degrees, clockwise as seen on the plan.
   A piano's own frame: u runs from the player's left hand to the right, v runs from the far end to the player. The keyboard front is at v = d/2.
   At 0 degrees the player sits at the bottom of the plan and looks up. The curved side of a grand is always on the player's right, so there is no mirror. */
const Piano = (() => {
  const CM = 1 / 2.54, EPS = 1e-6, near = 0.02;
  const cm = (id, brand, name, w, d, h, src, more) => ({ id, brand, name, w: w * CM, d: d * CM, h: h ? h * CM : 0, src, ...more });
  const inch = (id, brand, name, w, d, h, src, more) => ({ id, brand, name, w, d, h, src, ...more });
  // every size is the maker's own published figure, or names the source it came from (SOURCES below)
  const LIST = {
    upright: [
      cm('b1', 'Yamaha', 'b1', 148, 54, 109, 'ya-size'), cm('b2', 'Yamaha', 'b2', 150, 54, 113, 'ya-size'), cm('b3', 'Yamaha', 'b3', 152, 62, 121, 'ya-size'), cm('U1', 'Yamaha', 'U1', 153, 62, 121, 'ya-size'), cm('U3', 'Yamaha', 'U3', 153, 65, 131, 'ya-size'), cm('YUS5', 'Yamaha', 'YUS5', 152, 65, 131, 'ya-size'),
      cm('K200', 'Kawai', 'K-200', 149, 57, 114, 'ka-k'), cm('K300', 'Kawai', 'K-300', 149, 61, 122, 'ka-k'), cm('K500', 'Kawai', 'K-500', 150, 62, 130, 'ka-k'), cm('K600', 'Kawai', 'K-600', 153, 65, 134, 'ka-k'), cm('K800', 'Kawai', 'K-800', 153, 65, 134, 'ka-k'),
      inch('K52', 'Steinway', 'K-52', 60.75, 26.375, 52, 'st')],
    grand: [
      cm('GB1K', 'Yamaha', 'GB1K', 146, 151, 99, 'ya-size'), cm('GC1', 'Yamaha', 'GC1', 149, 161, 101, 'ya-size'), cm('C1X', 'Yamaha', 'C1X', 149, 161, 101, 'ya-size'), cm('GC2', 'Yamaha', 'GC2', 149, 173, 101, 'ya-size'), cm('C2X', 'Yamaha', 'C2X', 149, 173, 101, 'ya-size'), cm('C3X', 'Yamaha', 'C3X', 149, 186, 101, 'ya-size'), cm('CF4', 'Yamaha', 'CF4', 151, 191, 102, 'ya-size'), cm('C5X', 'Yamaha', 'C5X', 149, 200, 101, 'ya-size'), cm('C6X', 'Yamaha', 'C6X', 154, 212, 102, 'ya-size'), cm('CF6', 'Yamaha', 'CF6', 154, 212, 102, 'ya-size'), cm('C7X', 'Yamaha', 'C7X', 155, 227, 102, 'ya-size'), cm('CFX', 'Yamaha', 'CFX', 160, 275, 103, 'ya-size'),
      inch('S', 'Steinway', 'S', 57.5, 61, 0, 'st'), inch('M', 'Steinway', 'M', 57.75, 67, 0, 'st'), inch('O', 'Steinway', 'O', 57.75, 70.75, 0, 'st'), inch('A', 'Steinway', 'A', 57.75, 74, 0, 'st'), inch('B', 'Steinway', 'B', 58, 82.5, 0, 'st'), inch('D', 'Steinway', 'D', 61.25, 107.75, 0, 'st'),
      cm('GL10', 'Kawai', 'GL-10', 150, 153, 102, 'ka-gl'), cm('GL20', 'Kawai', 'GL-20', 150, 157, 102, 'ka-gl'), cm('GL30', 'Kawai', 'GL-30', 150, 166, 102, 'ka-gl'), cm('GL40', 'Kawai', 'GL-40', 152, 180, 102, 'ka-gl'), cm('GL50', 'Kawai', 'GL-50', 152, 188, 102, 'ka-gl'),
      cm('280VC', 'Bösendorfer', '280VC', 161, 280, 102, 'bo'), cm('290', 'Bösendorfer', '290 Imperial', 168, 290, 102, 'bo', { keys: 97 })],
    digital: [cm('YDP165', 'Yamaha', 'YDP-165', 135.7, 42.2, 84.9, 'ya-dp'), cm('CLP745', 'Yamaha', 'CLP-745', 146.1, 45.9, 92.7, 'ya-dp'), cm('CLP785', 'Yamaha', 'CLP-785', 146.1, 47.6, 102.7, 'ya-dp'), cm('P225S', 'Yamaha', 'P-225 on its stand', 132.6, 31.8, 74.4, 'ya-dp'), cm('FP30S', 'Roland', 'FP-30X on its stand', 130, 34.4, 93.1, 'ro')],
    dgrand: [cm('CLP865', 'Yamaha', 'CLP-865GP', 143, 114.6, 93.2, 'ya-dp')],
    stage: [cm('NS4-88', 'Nord', 'Stage 4 88', 128.2, 34.9, 12.1, 'no'), cm('NS4-73', 'Nord', 'Stage 4 73', 106.9, 34.9, 12.1, 'no', { keys: 73 }), cm('PXS1100', 'Casio', 'PX-S1100', 132.2, 23.2, 10.2, 'ca'), cm('P225', 'Yamaha', 'P-225', 132.6, 27.2, 12.9, 'ya-dp'), cm('FP30', 'Roland', 'FP-30X', 130, 28.4, 15.1, 'ro')],
    small: [inch('spinet', '', 'Spinet', 58, 24, 36.5, 'bb'), inch('consolette', '', 'Consolette', 58, 24, 38.5, 'bb'), inch('console', '', 'Console', 58, 24, 41.5, 'bb'), inch('studio', '', 'Studio', 58, 25, 46.5, 'bb')],
    square: [inch('sq1860', 'Steinway', 'Square c. 1860', 79, 38.25, 38, 'ch')],
  };
  const TYPES = {
    upright: { name: 'Upright', shape: 'box', first: 'U1' }, grand: { name: 'Grand', shape: 'grand', first: 'C3X' }, digital: { name: 'Digital', shape: 'box', first: 'CLP745' }, dgrand: { name: 'Digital grand', shape: 'grand', first: 'CLP865' },
    stage: { name: 'Stage', shape: 'slab', first: 'NS4-88' }, small: { name: 'Small upright', shape: 'box', first: 'console' }, square: { name: 'Square grand', shape: 'square', first: 'sq1860' },
  };
  const SOURCES = {
    'ya-size': 'Yamaha, piano size comparison', 'ya-dp': 'Yamaha, digital piano spec pages', 'ka-gl': 'Kawai, GL series brochure', 'ka-k': 'Kawai, K series brochure', st: 'Steinway, design brochure', bo: 'Bösendorfer, model pages', ro: 'Roland, FP-30X specs', no: 'Nord, Stage 4 specs', ca: 'Casio, PX-S1100 specs',
    bb: 'Blue Book of Pianos: height range and about 5 ft wide, 2 to 2½ ft deep. Measure yours', ch: 'One antique dealer listing. Measure yours', own: 'Your own size', plain: 'A usual size of its class',
  };
  const model = id => { for (const t in LIST) { const m = LIST[t].find(k => k.id === id); if (m) return { ...m, type: t }; } return null; };
  const LIM = { w: [30, 100], d: [6, 130], h: [3, 90] };

  /* ---- outlines ---- the curve of a grand, read off plan drawings by proportion: x from the player's left, y from the keyboard front, both 0 to 1 */
  const SHORT = [[0, .73], [.056, .89], [.164, .971], [.336, 1], [.487, .963], [.595, .882], [.681, .755], [.746, .637], [.797, .571], [.897, .51], [.961, .465], [1, .38]];
  const LONG = [[0, .858], [.036, .936], [.134, .981], [.275, 1], [.404, .993], [.527, .965], [.617, .917], [.655, .841], [.671, .738], [.686, .621], [.725, .512], [.789, .439], [.879, .399], [.964, .365], [1, .311]];
  const N = 40;
  function smooth(P) {   // a soft curve through the points, then N + 1 points at even steps along it
    const Q = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 12; k++) { const t = k / 12, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); Q.push([f(0), f(1)]); } } Q.push(P[P.length - 1]);
    const L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const out = []; let j = 0; for (let k = 0; k <= N; k++) { const s = L[L.length - 1] * k / N; while (j < L.length - 2 && L[j + 1] < s) j++; const t = (s - L[j]) / ((L[j + 1] - L[j]) || 1); out.push([Q[j][0] + (Q[j + 1][0] - Q[j][0]) * t, Q[j][1] + (Q[j + 1][1] - Q[j][1]) * t]); }
    const top = Math.max(...out.map(p => p[1])); return out.map(p => [Math.min(1, Math.max(0, p[0])), p[1] / top]);
  }
  const S0 = smooth(SHORT), L0 = smooth(LONG);
  const curve = lenIn => { const t = Math.min(1, Math.max(0, (lenIn - 61) / (107.75 - 61))), C = S0.map((p, i) => [p[0] + (L0[i][0] - p[0]) * t, p[1] + (L0[i][1] - p[1]) * t]), top = Math.max(...C.map(p => p[1])); return C.map(p => [p[0], p[1] / top]); };
  const memo = new Map();
  // the outline in the piano's own frame, first the player's left front corner, then along the left side, round the far end and back to the right front corner
  function local(p) {
    const k = p.shape + p.w + '|' + p.d; if (memo.has(k)) return memo.get(k); let q; const w = p.w, d = p.d;
    if (p.shape === 'grand') q = [[-w / 2, d / 2], ...curve(p.d < 55 ? 61 : p.d).map(c => [c[0] * w - w / 2, d / 2 - c[1] * d]), [w / 2, d / 2]];
    else if (p.shape === 'square') { const r = Math.min(w, d) * .12, a = []; for (const [cx, cy, s] of [[-w / 2 + r, -d / 2 + r, 180], [w / 2 - r, -d / 2 + r, 270]]) for (let i = 0; i <= 4; i++) { const t = (s + i * 22.5) * Math.PI / 180; a.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } q = [[-w / 2, d / 2], ...a, [w / 2, d / 2]]; }
    else q = [[-w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2]];
    if (memo.size > 400) memo.clear(); memo.set(k, q); return q;
  }
  const axes = p => { const a = p.a * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { ux: c, uy: s, vx: -s, vy: c }; };
  const place = (p, u, v, A = axes(p)) => ({ x: p.x + u * A.ux + v * A.vx, y: p.y + u * A.uy + v * A.vy });
  const outline = p => { const A = axes(p); return local(p).map(q => place(p, q[0], q[1], A)); };
  const toLocal = (p, x, y) => { const A = axes(p), dx = x - p.x, dy = y - p.y; return [dx * A.ux + dy * A.uy, dx * A.vx + dy * A.vy]; };
  // the straight sides you can measure from: [name of one end, name of the other end, points]
  function sides(p) {
    const q = local(p), g = p.shape === 'grand', last = g ? q[q.length - 2] : [p.w / 2, -p.d / 2], first = g ? q[1] : [-p.w / 2, -p.d / 2], S = [
      { id: 'left', ends: ['Keyboard end', 'Far end'], a: q[0], b: first, n: [-1, 0] }, { id: 'right', ends: ['Keyboard end', g ? 'Curve start' : 'Far end'], a: q[q.length - 1], b: last, n: [1, 0] }, { id: 'front', ends: ['Left end', 'Right end'], a: q[0], b: q[q.length - 1], n: [0, 1] }];
    if (!g) S.push({ id: 'back', ends: ['Left end', 'Right end'], a: [-p.w / 2, -p.d / 2], b: [p.w / 2, -p.d / 2], n: [0, -1] }); return S;
  }

  /* ---- rooms ---- a list of corners, clockwise as seen on the plan; openings sit on wall i, `at` inches from its first corner */
  function walls(r) { return r.p.map((a, i) => { const b = r.p[(i + 1) % r.p.length], len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len; return { i, a, b, len, ux, uy, nx: -uy, ny: ux }; }); }   // n points into the room
  const wallName = w => { const x = -w.nx, y = -w.ny; return Math.abs(x) > .02 && Math.abs(y) > .02 ? 'Slanted wall' : Math.abs(y) > Math.abs(x) ? y < 0 ? 'Top wall' : 'Bottom wall' : x < 0 ? 'Left wall' : 'Right wall'; };
  const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const onSeg = (a, b, x, y) => { const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy, t = L ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / L)) : 0; return { x: a.x + dx * t, y: a.y + dy * t, t }; };
  function closest(P, x, y) { let m = null; for (let i = 0; i < P.length; i++) { const c = onSeg(P[i], P[(i + 1) % P.length], x, y), d = Math.hypot(c.x - x, c.y - y); if (!m || d < m.d) m = { ...c, d, i }; } return m; }
  const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
  const cross = (a, b, c, d) => { const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x), A = o(a, b, c), B = o(a, b, d), C = o(c, d, a), D = o(c, d, b), e = 1e-3; return (A > e && B < -e || A < -e && B > e) && (C > e && D < -e || C < -e && D > e); };
  // is the whole outline inside the room (touching a wall counts as inside)
  function inside(R, O) {
    for (const o of O) if (!inPoly(R, o.x, o.y) && closest(R, o.x, o.y).d > near) return false;
    for (const v of R) if (inPoly(O, v.x, v.y) && closest(O, v.x, v.y).d > near) return false;
    for (let i = 0; i < R.length; i++) for (let j = 0; j < O.length; j++) { const a = R[i], b = R[(i + 1) % R.length], c = O[j], d = O[(j + 1) % O.length]; if (cross(a, b, c, d)) { const L = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L, k = q => (q.x - a.x) * nx + (q.y - a.y) * ny; if (Math.min(Math.abs(k(c)), Math.abs(k(d))) > near) return false; } }
    return true;
  }
  function overlap(A, B) {
    for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) if (cross(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true;
    const mid = P => P.reduce((m, q) => ({ x: m.x + q.x / P.length, y: m.y + q.y / P.length }), { x: 0, y: 0 }), a = mid(A), b = mid(B); return inPoly(B, a.x, a.y) || inPoly(A, b.x, b.y) || A.some(q => inPoly(B, q.x, q.y) && closest(B, q.x, q.y).d > near) || B.some(q => inPoly(A, q.x, q.y) && closest(A, q.x, q.y).d > near);
  }
  // the smallest shift that brings a piano back inside the walls; null when sliding alone does not do it
  function push(r, p) {
    const R = r.p, q = { ...p }; for (let n = 0; n < 60; n++) {
      const O = outline(q); let m = null; for (const o of O) if (!inPoly(R, o.x, o.y)) { const c = closest(R, o.x, o.y); if (!m || c.d > m.d) m = { d: c.d, dx: c.x - o.x, dy: c.y - o.y }; }
      if (!m || m.d < 1e-4) { let k = null; for (const v of R) if (inPoly(O, v.x, v.y)) { const c = closest(O, v.x, v.y); if (!k || c.d > k.d) k = { d: c.d, dx: v.x - c.x, dy: v.y - c.y }; } if (k && k.d > 1e-4) m = k; else return inside(R, O) ? q : null; }
      q.x += m.dx; q.y += m.dy; } return null;
  }
  const box = P => P.reduce((b, q) => [Math.min(b[0], q.x), Math.min(b[1], q.y), Math.max(b[2], q.x), Math.max(b[3], q.y)], [1e9, 1e9, -1e9, -1e9]);
  function scan(r, p, step) { const R = r.p, b = box(R), o = box(outline({ ...p, x: 0, y: 0 })); if (o[2] - o[0] > b[2] - b[0] + near || o[3] - o[1] > b[3] - b[1] + near) return null; let m = null; const X = [], Y = []; for (let x = b[0] - o[0]; x <= b[2] - o[2] + near; x += step) X.push(x); X.push(b[2] - o[2]); for (let y = b[1] - o[1]; y <= b[3] - o[3] + near; y += step) Y.push(y); Y.push(b[3] - o[3]);
    for (const x of X) for (const y of Y) { const d = Math.hypot(x - p.x, y - p.y); if (m && d >= m.dd) continue; const q = { ...p, x, y }; if (inside(R, outline(q))) m = { ...q, dd: d }; } if (m) delete m.dd; return m; }
  // the nearest place in the room where this piano fits at this angle, or null
  const settle = (r, p) => push(r, p) || scan(r, p, 2);
  const turns = r => { const T = new Set(); for (let a = 0; a < 360; a += 15) T.add(a); for (const w of walls(r)) { const k = Math.atan2(w.uy, w.ux) * 180 / Math.PI; for (let i = 0; i < 4; i++) T.add(norm(k + i * 90)); } return [...T].map(a => +a.toFixed(6)); };
  const norm = a => { a = ((a % 360) + 360) % 360; return a > 359.9999 ? 0 : a; };
  function anyFit(r, p, step = 3) { if (Math.abs(area(outline(p))) > Math.abs(area(r.p))) return null; const L = turns(r).sort((a, b) => Math.abs(norm(a - p.a + 180) - 180) - Math.abs(norm(b - p.a + 180) - 180)); const m = box(r.p), c = { x: (m[0] + m[2]) / 2, y: (m[1] + m[3]) / 2 }; for (const a of L) { const q = scan(r, { ...p, a, x: c.x, y: c.y }, step); if (q) return q; } return null; }

  /* ---- gaps ---- */
  // the shortest straight line from a piano to one wall: where it leaves the piano, where it meets the wall. `flat`: the piano has a whole side lying along the wall
  function gapTo(r, p, i, O = outline(p), W = walls(r)) {
    const w = W[i]; let g = 1e9; const D = O.map(q => { const d = (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny, t = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy; return { d, t }; }); for (let k = 0, n = D.length; k < n; k++) { const a = D[k], b = D[(k + 1) % n]; for (const e of [0, w.len]) if ((a.t - e) * (b.t - e) < 0) { const s = (e - a.t) / (b.t - a.t); D.push({ d: a.d + (b.d - a.d) * s, t: e }); } }   // also where a long side passes the end of the wall
    const F = D.filter(k => k.t > -near && k.t < w.len + near && k.d > -near); if (!F.length) return null;
    for (const k of F) if (k.d < g) g = k.d; const T = F.filter(k => k.d < g + .03).sort((a, b) => a.t - b.t), lo = T[0], hi = T[T.length - 1], at = t => ({ x: w.a.x + w.ux * t + w.nx * g, y: w.a.y + w.uy * t + w.ny * g }), mk = t => ({ from: at(t), to: { x: w.a.x + w.ux * t, y: w.a.y + w.uy * t } });
    // seen from the piano, is another wall in the way (the inner corner of an L)
    const M = mk((lo.t + hi.t) / 2), dir = { x: M.to.x - M.from.x, y: M.to.y - M.from.y }, L = Math.hypot(dir.x, dir.y); if (L > 1) for (const k of W) if (k.i !== i && cross({ x: M.from.x, y: M.from.y }, { x: M.to.x - dir.x / L * .5, y: M.to.y - dir.y / L * .5 }, k.a, k.b)) return null;
    return { i, g: Math.max(0, g), flat: hi.t - lo.t > 6, lo: mk(lo.t), hi: mk(hi.t), mid: M, t0: lo.t, t1: hi.t, w };
  }
  const allGaps = (r, p) => { const O = outline(p), W = walls(r); return W.map(w => gapTo(r, p, w.i, O, W)).filter(Boolean).sort((a, b) => a.g - b.g); };
  const across = (a, b) => Math.abs(a.nx * b.ny - a.ny * b.nx);
  // the two gaps that pin a piano down: the ones asked for (p.refs), else the two nearest walls that are not parallel
  function pair(r, p) {
    const G = allGaps(r, p), W = walls(r), out = []; for (const i of p.refs || []) { const g = G.find(k => k.i === i); if (g && !out.some(k => across(W[k.i], W[i]) < .3)) out.push(g); if (out.length === 2) break; }
    for (const g of G) { if (out.length === 2) break; if (!out.some(k => across(W[k.i], W[g.i]) < .3)) out.push(g); } return out;
  }
  // moves the piano so that wall i is `val` away, and wall `hold` stays as far as it was
  function setGap(r, p, i, val, hold) {
    const W = walls(r), w = W[i], first = gapTo(r, p, i); if (!first) return null; const two = hold !== undefined && hold !== null && across(w, W[hold]) > .02 ? W[hold] : null, k0 = two && gapTo(r, p, hold), keep = k0 ? k0.g : 0; let q = { ...p };
    for (let n = 0; n < 300; n++) {   // once is enough in most rooms; beside a short or slanted wall another part of the piano can come nearest on the way
      const a = gapTo(r, q, i), b = two && gapTo(r, q, hold); if (!a && n) return null; const da = val - a.g, db = b ? keep - b.g : 0; if (Math.abs(da) < 1e-9 && Math.abs(db) < 1e-9) break; if (!two) { q = { ...q, x: q.x + w.nx * da, y: q.y + w.ny * da }; continue; }
      const D = w.nx * two.ny - w.ny * two.nx; q = { ...q, x: q.x + (da * two.ny - db * w.ny) / D, y: q.y + (db * w.nx - da * two.nx) / D };
    } return q;
  }
  // the largest gap to wall i that still leaves the piano in the room
  function maxGap(r, p, i, hold) { const now = gapTo(r, p, i).g; let lo = now, hi = now; if (!inside(r.p, outline(p))) return null; for (let k = 0; k < 2000; k++) { hi += 2; const q = setGap(r, p, i, hi, hold); if (!inside(r.p, outline(q))) break; lo = hi; } for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, q = setGap(r, p, i, m, hold); if (inside(r.p, outline(q))) lo = m; else hi = m; } return lo; }
  // the straight side that looks at wall i, with the distance of both its ends: the way people tape a piano's place on the floor
  function ends(r, p, i) {
    const w = walls(r)[i], A = axes(p); let m = null; for (const s of sides(p)) { const nx = s.n[0] * A.ux + s.n[1] * A.vx, ny = s.n[0] * A.uy + s.n[1] * A.vy, f = -(nx * w.nx + ny * w.ny); if (!m || f > m.f + 1e-9) m = { f, s }; } if (m.f < .5) return null;
    const at = q => { const o = place(p, q[0], q[1], A), d = (o.x - w.a.x) * w.nx + (o.y - w.a.y) * w.ny; return { from: o, d, to: { x: o.x - w.nx * d, y: o.y - w.ny * d } }; }; return { side: m.s, a: at(m.s.a), b: at(m.s.b), len: Math.hypot(m.s.a[0] - m.s.b[0], m.s.a[1] - m.s.b[1]), i };
  }
  // sets how far one end of that side is from the wall while the other end stays where it is: the piano turns about the end that stays
  function setEnd(r, p, i, which, val) {
    const e = ends(r, p, i); if (!e) return null; const w = walls(r)[i], stay = which === 'a' ? 'b' : 'a', k = (val - e[stay].d) / e.len; if (Math.abs(k) > 1) return { stop: e[stay].d + e.len, low: Math.max(0, e[stay].d - e.len) };
    const o = e[stay].from, m = e[which].from, a0 = Math.atan2((m.x - o.x) * w.nx + (m.y - o.y) * w.ny, (m.x - o.x) * w.ux + (m.y - o.y) * w.uy), s = Math.asin(k), a1 = Math.cos(a0) >= 0 ? s : Math.PI - s; return turn(p, (a1 - a0) * 180 / Math.PI, o);
  }
  const turn = (p, deg, o = p) => { const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), x = p.x - o.x, y = p.y - o.y; return { ...p, a: norm(p.a + deg), x: o.x + x * c - y * s, y: o.y + x * s + y * c }; };
  // turns the piano so that the side people put to a wall faces wall i: the back of an upright, the straight side of a grand
  function toWall(r, p, i, gap) { const w = walls(r)[i], back = p.shape !== 'grand', want = Math.atan2(-w.ny, -w.nx) * 180 / Math.PI, own = back ? -90 : 180, q = { ...p, a: +norm(want - own).toFixed(9) }; const s = settle(r, q); if (!s) return null; const g = gapTo(r, s, i); if (!g) return null; const m = setGap(r, s, i, gap); return inside(r.p, outline(m)) ? m : settle(r, m); }

  /* ---- what is around it ---- */
  const door = (r, o) => { const w = walls(r)[o.wall], h = o.hinge === 'end' ? o.at + o.w : o.at, s = o.hinge === 'end' ? -1 : 1, c = { x: w.a.x + w.ux * h, y: w.a.y + w.uy * h }, P = [c]; for (let k = 0; k <= 10; k++) { const t = k / 10 * Math.PI / 2; P.push({ x: c.x + (w.ux * s * Math.cos(t) + w.nx * Math.sin(t)) * o.w, y: c.y + (w.uy * s * Math.cos(t) + w.ny * Math.sin(t)) * o.w }); } return P; };
  function ray(o, dx, dy, P) { let m = Infinity; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], ex = b.x - a.x, ey = b.y - a.y, D = dx * ey - dy * ex; if (Math.abs(D) < 1e-9) continue; const t = ((a.x - o.x) * ey - (a.y - o.y) * ex) / D, s = ((a.x - o.x) * dy - (a.y - o.y) * dx) / D; if (t > -1e-6 && s >= -1e-6 && s <= 1 + 1e-6 && t < m) m = Math.max(0, t); } return m; }
  const SEAT = 24, BENCH = { w: 66 * CM, d: 37.2 * CM };
  // free floor behind the keys, over the width of a bench
  function behind(r, p, others = []) { const A = axes(p); let m = Infinity; for (let k = -3; k <= 3; k++) { const o = place(p, k / 3 * BENCH.w / 2, p.d / 2, A); m = Math.min(m, ray(o, A.vx, A.vy, r.p)); for (const q of others) m = Math.min(m, ray(o, A.vx, A.vy, outline(q))); } return m; }
  const seat = p => { const A = axes(p), h = Math.max(18, BENCH.w / 2 + 3); return [[-h, p.d / 2], [h, p.d / 2], [h, p.d / 2 + SEAT], [-h, p.d / 2 + SEAT]].map(q => place(p, q[0], q[1], A)); };
  // OUR ESTIMATE, not a measured point: the middle of the sound-making board. A grand: the middle of the body behind the keys; an upright: the middle of its back; a digital: the middle.
  function soundPoint(p) { const h = p.h || 40; if (p.shape === 'grand') { const L = local(p), cut = p.d / 2 - 16, Q = L.map(q => ({ x: q[0], y: Math.min(q[1], cut) })); let a = 0, x = 0, y = 0; for (let i = 0; i < Q.length; i++) { const m = Q[i], n = Q[(i + 1) % Q.length], c = m.x * n.y - n.x * m.y; a += c; x += (m.x + n.x) * c; y += (m.y + n.y) * c; } const o = place(p, x / (3 * a), y / (3 * a)); return { ...o, z: Math.min(28, h) }; } if (p.type === 'upright' || p.type === 'small') return { ...place(p, 0, -p.d / 2), z: h / 2 }; return { ...place(p, 0, 0), z: h * .8 }; }
  function checks(r, p, all = [], say = v => v.toFixed(1) + '″') {
    const O = outline(p), W = walls(r), out = [], add = (k, id, t, long) => out.push({ k, id, t, long }), others = all.filter(q => q.id !== p.id);
    if (!inside(r.p, O)) { const f = anyFit(r, p); add('bad', 'fit', f ? `Doesn’t fit at this angle. It fits at ${Math.round(f.a)}°.` : 'Doesn’t fit in this room at any angle.', f ? 'Turn it, or use Move it to where it fits.' : 'Pick a shorter piano or another room.'); if (f) out[0].fix = f; }
    if (others.some(q => overlap(O, outline(q)))) add('bad', 'over', 'Overlaps another piano.');
    for (const o of r.o || []) if (o.k === 'door' && overlap(O, door(r, o))) { add('bad', 'door', 'Blocks the door’s swing.'); break; }
    const b = behind(r, p, others); if (!out.some(k => k.id === 'fit') && b < SEAT - .01) add('warn', 'seat', `Only ${say(b)} behind the keys. Leave about ${say(SEAT)}.`, 'Yamaha says to add about 2 ft in front of the keys for the bench.');
    if (/^(upright|grand|small|square)$/.test(p.type) || p.wood) for (const o of r.o || []) if (o.k === 'window') { const g = gapTo(r, p, o.wall, O, W); if (g && g.g < 12 && Math.max(g.t0, Math.min(...O.map(q => (q.x - W[o.wall].a.x) * W[o.wall].ux + (q.y - W[o.wall].a.y) * W[o.wall].uy))) < o.at + o.w && Math.max(...O.map(q => (q.x - W[o.wall].a.x) * W[o.wall].ux + (q.y - W[o.wall].a.y) * W[o.wall].uy)) > o.at) { add('tip', 'window', 'Right at a window.', 'Yamaha, Kawai and Steinert say to keep a piano out of the sun and away from windows and vents.'); break; } }
    if (p.shape === 'grand' && p.type !== 'dgrand' && p.lid !== 'closed') { const A = axes(p), R = ray(place(p, p.w / 2, 0, A), A.ux, A.uy, r.p), L = ray(place(p, -p.w / 2, 0, A), -A.ux, -A.uy, r.p); if (R < 36 && R < L) add('tip', 'lid', `The lid opens toward a wall ${say(R)} away.`, 'Piano Buyer and Thomann say to open the lid into the room.'); }
    return out;
  }

  /* ---- a first place ---- the best free spot for a piano added with a tap */
  const HAND = 4;
  function firstPlace(r, p, all = []) {
    const W = walls(r), C = []; if (p.shape !== 'grand') for (const w of [...W].sort((a, b) => b.len - a.len)) for (const f of [.5, .3, .7, .2, .8]) C.push(() => { const g = toWall(r, { ...p, x: w.a.x + w.ux * w.len * f + w.nx * 30, y: w.a.y + w.uy * w.len * f + w.ny * 30 }, w.i, p.type === 'upright' || p.type === 'small' ? HAND : 0); return g; });
    else { const b = box(r.p), c = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; for (const [fx, fy] of [[.5, .5], [.4, .5], [.6, .5], [.5, .4], [.5, .6], [.35, .4], [.65, .6], [.3, .6], [.7, .35]]) for (const a of [0, 45, 315, 90, 270, 180, 135, 225]) C.push(() => settle(r, { ...p, a, x: b[0] + (b[2] - b[0]) * fx, y: b[1] + (b[3] - b[1]) * fy })); }
    let best = null; const score = { bad: 100, warn: 10, tip: 1 }; for (const f of C) { const q = f(); if (!q) continue; const s = checks(r, q, all).reduce((n, k) => n + score[k.k], 0); if (!best || s < best.s) best = { q, s }; if (!s) break; } if (best) return best.q; const b = box(r.p); return anyFit(r, p) || { ...p, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 };
  }
  let seq = 0; const uid = () => 'p' + (++seq) + Math.random().toString(36).slice(2, 6);
  function make(type, id, more = {}) { const m = id ? model(id) : null, T = TYPES[type]; return { id: uid(), type, model: m ? m.id : null, name: m ? (m.brand + ' ' + m.name).trim() : 'My ' + T.name.toLowerCase(), shape: T.shape, w: m.w, d: m.d, h: m.h, keys: m.keys || 88, src: m.src, x: 0, y: 0, a: 0, lid: type === 'grand' ? 'open' : 'closed', bench: type !== 'stage', lock: false, note: null, show: { gap: true, angle: true, size: false }, ...more }; }
  // another model in the same place: the keyboard's middle stays where it is, so the player's seat does not move
  function swap(r, p, type, id) { const n = make(type, id), q = { ...n, id: p.id, a: p.a, lock: p.lock, note: p.note, show: p.show, refs: p.refs, bench: p.type === type ? p.bench : n.bench, lid: p.type === type ? p.lid : n.lid }, f = place(p, 0, p.d / 2), A = axes(q); q.x = f.x - A.vx * q.d / 2; q.y = f.y - A.vy * q.d / 2; return settle(r, q) || q; }
  // a typed or pulled size: the side opposite to the one that moves stays. A listed piano becomes your own size.
  function resize(r, p, k, val, from) { const v = Math.min(LIM[k][1], Math.max(LIM[k][0], val)), q = { ...p, [k]: v }; if (p.model) { q.base = p.name; q.name = 'My ' + TYPES[p.type].name.toLowerCase(); q.model = null; q.src = 'own'; } if (k !== 'h') { const A = axes(p), s = (v - p[k]) / 2 * (from || (k === 'd' ? -1 : 1)); if (k === 'd') { q.x += A.vx * s; q.y += A.vy * s; } else { q.x += A.ux * s; q.y += A.uy * s; } } return q; }

  /* ---- the plain sizes ---- all most people ever see. The names are the trade's own; no body fixes the lengths, so each size is a usual one of its class (STUDY.md) */
  const SIZES = {
    baby: { type: 'grand', name: 'Baby', full: 'Baby grand', w: 59, d: 63, h: 40 }, parlor: { type: 'grand', name: 'Parlor', full: 'Parlor grand', w: 59, d: 74, h: 40 }, concert: { type: 'grand', name: 'Concert', full: 'Concert grand', w: 62, d: 108, h: 40 },
    console: { type: 'upright', name: 'Console', full: 'Console upright', w: 58, d: 24, h: 42 }, full: { type: 'upright', name: 'Full size', full: 'Full-size upright', w: 60, d: 25, h: 48 },
  };
  const KINDS = { grand: ['baby', 'parlor', 'concert'], upright: ['console', 'full'] };
  function plain(key) { const z = SIZES[key]; return { id: uid(), type: z.type, size: key, model: null, name: z.full, shape: TYPES[z.type].shape, w: z.w, d: z.d, h: z.h, keys: 88, src: 'plain', x: 0, y: 0, a: 0, lid: 'closed' }; }
  // the point a piano turns about: the middle of its area, so it turns on the spot
  function middle(p) { if (p.shape !== 'grand') return { x: p.x, y: p.y }; const L = local(p); let a = 0, u = 0, v = 0; for (let i = 0; i < L.length; i++) { const m = L[i], n = L[(i + 1) % L.length], c = m[0] * n[1] - n[0] * m[1]; a += c; u += (m[0] + n[0]) * c; v += (m[1] + n[1]) * c; } return place(p, u / (3 * a), v / (3 * a)); }
  // turned on the spot by deg. A wall in the way pushes it off just as far as it needs; turning back brings it back, because every step starts from p
  const spin = (r, p, deg) => { const q = turn(p, deg, middle(p)); return inside(r.p, outline(p)) ? push(r, q) : q; };
  // how far from lying straight with any wall, -45 to 45
  function offStraight(r, a) { let m = 99; for (const w of walls(r)) { const k = Math.atan2(w.uy, w.ux) * 180 / Math.PI, d = ((a - k) % 90 + 135) % 90 - 45; if (Math.abs(d) < Math.abs(m)) m = d; } return m; }
  // a listed model; makers that give no height get the usual one
  function listed(id) { const m = model(id); return m && { id: uid(), type: m.type, size: null, model: m.id, name: (m.brand + ' ' + m.name).trim(), shape: TYPES[m.type].shape, w: m.w, d: m.d, h: m.h || 40, keys: m.keys || 88, src: m.src, x: 0, y: 0, a: 0, lid: 'closed' }; }
  // another piano in the same place: the middle of the keyboard stays, so the player's seat does not move
  function become(r, p, n) { const q = { ...n, id: p.id, a: p.a }, f = place(p, 0, p.d / 2), A = axes(q); q.x = f.x - A.vx * q.d / 2; q.y = f.y - A.vy * q.d / 2; return settle(r, q) || q; }

  const ft = v => v * 12, RECT = (w, h) => [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
  const ROOMS = {
    living: { name: 'Living room', p: RECT(ft(18), ft(14)), o: [{ k: 'door', wall: 2, at: 18, w: 32, hinge: 'start' }, { k: 'window', wall: 0, at: 66, w: 72 }] },
    slant: { name: 'Slanted wall', p: [{ x: 0, y: 0 }, { x: ft(11), y: 0 }, { x: ft(16), y: ft(5) }, { x: ft(16), y: ft(13) }, { x: 0, y: ft(13) }], o: [{ k: 'door', wall: 4, at: 14, w: 32, hinge: 'end' }, { k: 'window', wall: 0, at: 36, w: 60 }] },
    ell: { name: 'L-shape', p: [{ x: 0, y: 0 }, { x: ft(11), y: 0 }, { x: ft(11), y: ft(7) }, { x: ft(20), y: ft(7) }, { x: ft(20), y: ft(16) }, { x: 0, y: ft(16) }], o: [{ k: 'door', wall: 1, at: 30, w: 32, hinge: 'start' }, { k: 'window', wall: 4, at: 80, w: 72 }] },
    tiny: { name: 'Small room', p: RECT(ft(7), ft(6)), o: [{ k: 'door', wall: 2, at: 8, w: 28, hinge: 'start' }] },
  };
  return { CM, LIST, TYPES, SOURCES, LIM, SEAT, BENCH, HAND, ROOMS, model, local, outline, axes, place, toLocal, sides, walls, wallName, inPoly, closest, area, box, inside, overlap, push, settle, anyFit, gapTo, allGaps, pair, setGap, maxGap, ends, setEnd, turn, toWall, door, ray, behind, seat, soundPoint, checks, firstPlace, middle, spin, offStraight, SIZES, KINDS, plain, listed, become, make, swap, resize, norm, across, turns };
})();
if (typeof module !== 'undefined') module.exports = Piano;

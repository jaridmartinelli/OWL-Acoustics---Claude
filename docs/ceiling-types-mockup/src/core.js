/* Ceilings: shapes, sizes, geometry and the two flat drawings. No page code in here, so node can test it.
   Lengths are inches. The plan has y down; walls run so that the room is on the left-hand normal (nx, ny). z is height above the floor.
   Every ceiling becomes a set of flat, convex pieces {p: [[x,y]…], a, b, c} with z = a·x + b·y + c. Everything else (walls, steps, 3D, side view, volume) is read off those pieces. */
const CT = (() => {
const T = 4.5, FIVE = 60, SEVEN = 84, MAXH = 480, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), EPS = 1e-6;

/* ---------- sizes as text ---------- */
const FR = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];
function parts(v) { let e = Math.round(Math.max(0, v) * 8); const ft = Math.floor(e / 96); e -= ft * 96; return { ft, in: Math.floor(e / 8), fr: e % 8 }; }
const inText = p => (p.in || !p.fr ? p.in : '') + FR[p.fr];
function fmt(v) { const p = parts(v); return (p.ft ? p.ft + '′ ' : '') + inText(p) + '″'; }

/* ---------- rooms to try it in ---------- */
const ROOMS = {
  rect: { name: 'Rectangle', p: [[0, 0], [168, 0], [168, 144], [0, 144]], o: [{ k: 'door', w: 1, pos: 56, wd: 32, up: 0, ht: 80 }, { k: 'window', w: 3, pos: 54, wd: 36, up: 36, ht: 48 }] },
  slant: { name: 'Slanted wall', p: [[0, 0], [126, 0], [168, 48], [168, 150], [0, 150]], o: [{ k: 'door', w: 2, pos: 34, wd: 32, up: 0, ht: 80 }, { k: 'window', w: 4, pos: 57, wd: 36, up: 36, ht: 48 }] },
  l: { name: 'L-shape', p: [[0, 0], [204, 0], [204, 108], [108, 108], [108, 168], [0, 168]], o: [{ k: 'door', w: 1, pos: 38, wd: 32, up: 0, ht: 80 }, { k: 'window', w: 5, pos: 66, wd: 36, up: 36, ht: 48 }] },
};
function walls(p) { return p.map(([x, y], i) => { const [X, Y] = p[(i + 1) % p.length], len = Math.hypot(X - x, Y - y), ux = (X - x) / len, uy = (Y - y) / len; return { i, x, y, X, Y, len, ux, uy, nx: -uy, ny: ux }; }); }
const at = (w, d, z = 0) => [w.x + w.ux * d + w.nx * z, w.y + w.uy * d + w.ny * z];
const areaOf = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
function tris(p) {   // ears, so that every piece that is cut later is convex
  const q = p.map(v => v.slice()), out = [], cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 200;
  while (q.length > 3 && guard--) for (let i = 0; i < q.length; i++) { const a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length]; if (cross(a, b, c) <= EPS) continue; if (q.some(v => v !== a && v !== b && v !== c && cross(a, b, v) > -EPS && cross(b, c, v) > -EPS && cross(c, a, v) > -EPS)) continue; out.push([a, b, c]); q.splice(i, 1); break; }
  out.push(q); return out;
}
/* keeps the part of a convex shape where n·p <= d */
function cut(p, nx, ny, d) { const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = nx * a[0] + ny * a[1] - d, db = nx * b[0] + ny * b[1] - d; if (da <= EPS) out.push(a); if (da < -EPS && db > EPS || da > EPS && db < -EPS) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out.length > 2 && areaOf(out) > .01 ? out : null; }
/* the room's outline moved in by d on every side; null when that much does not fit */
function inset(p, d) {
  if (d < .01) return p.map(v => v.slice()); const W = walls(p), n = W.length, q = W.map((w, i) => { const v = W[(i + n - 1) % n], k = d / (1 + v.nx * w.nx + v.ny * w.ny); return [w.x + (v.nx + w.nx) * k, w.y + (v.ny + w.ny) * k]; });
  for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; if ((b[0] - a[0]) * W[i].ux + (b[1] - a[1]) * W[i].uy < 1) return null; if (!inside(p, a[0], a[1])) return null; for (const w of W) { const t = clamp((a[0] - w.x) * w.ux + (a[1] - w.y) * w.uy, 0, w.len), c = at(w, t); if (Math.hypot(a[0] - c[0], a[1] - c[1]) < d - .01) return null; } } return q;
}
const mostIn = p => { let a = 0, b = 600; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (inset(p, m)) a = m; else b = m; } return Math.floor(a * 8) / 8; };

/* ---------- the types ----------
   say: one plain line. refl: what the Android app's reflection step can use today. modes: its room modes step. */
const TYPES = [
  { k: 'flat', name: 'Flat', say: 'One height everywhere.', refl: 'yes', modes: 1 },
  { k: 'slope', name: 'One slope', say: 'Low on one side, high on the other.', refl: 'yes' },
  { k: 'peak', name: 'Peak', say: 'Two slopes that meet. Also called vaulted or cathedral.', refl: 'yes' },
  { k: 'attic', name: 'Attic', say: 'Low walls, slopes, and a flat part on top.', refl: 'yes' },
  { k: 'steps', name: 'Steps', say: 'A ledge along the walls, higher in the middle. Also called tray.', refl: 'yes' },
  { k: 'arch', name: 'Arch', say: 'One curve from wall to wall.', refl: 'no' },
  { k: 'other', name: 'Other', say: 'None of these? Describe it in a note.', refl: 'no' },
];
const PARTS = { sky: { name: 'Skylight shaft', say: 'The hole up to a roof window.' }, dormer: { name: 'Dormer', say: 'A box out of the slope.' }, drop: { name: 'Lower part', say: 'A piece of ceiling that hangs lower.' }, beam: { name: 'Beams', say: 'They hang below the ceiling.' } };
const type = k => TYPES.find(t => t.k === k), turns = k => k === 'slope' ? 360 : k === 'peak' || k === 'attic' || k === 'arch' ? 180 : 0, slopes = k => k === 'slope' || k === 'peak' || k === 'attic';

/* A side and B side: the ceiling's shape runs from the A side (s = 0) to the B side (s = span); t runs along the ridge. */
function frame(p, dir) { const r = dir * Math.PI / 180, vx = Math.round(Math.cos(r) * 1e9) / 1e9, vy = Math.round(Math.sin(r) * 1e9) / 1e9, ux = vy, uy = -vx, S = p.map(q => q[0] * vx + q[1] * vy), U = p.map(q => q[0] * ux + q[1] * uy), s0 = Math.min(...S), t0 = Math.min(...U); return { dir, vx, vy, ux, uy, s0, t0, span: Math.max(...S) - s0, len: Math.max(...U) - t0, s: q => q[0] * vx + q[1] * vy - s0, t: q => q[0] * ux + q[1] * uy - t0, xy: (s, t) => [vx * (s + s0) + ux * (t + t0), vy * (s + s0) + uy * (t + t0)] }; }
function dirs(p, mod) { const out = []; for (const w of walls(p)) { const d = (Math.round(Math.atan2(w.ny, w.nx) * 180 / Math.PI * 1000) / 1000 + 360) % mod; if (!out.some(e => Math.abs(e - d) < .5 || Math.abs(Math.abs(e - d) - mod) < .5)) out.push(d % mod); } return out.sort((a, b) => a - b); }

/* first sizes: a start to change, never a measurement (they stay marked as guesses until typed) */
const q8 = v => Math.round(v * 8) / 8;
function first(k, F, p) {
  const m = F.span; switch (k) {
    case 'flat': return { h: 96 }; case 'slope': return { a: 72, b: 108 }; case 'peak': return { a: 84, b: 84, top: 132, at: q8(m / 2) };
    case 'attic': return { a: 48, b: 48, top: 92, at: Math.round(m * .32), flat: q8(m - 2 * Math.round(m * .32)) };
    case 'steps': { const e = Math.min(18, Math.floor(mostIn(p) / 3)); return { h: [97.25, 106, 114], in: [e, Math.round(e * .6)], run: 0 }; }
    case 'arch': return { a: 84, top: Math.min(120, 84 + Math.floor(m / 2 - 1)), curve: 'round' }; default: return { note: '' };
  }
}
const start = (room = 'rect') => { const p = ROOMS[room].p, d = 90, F = frame(p, d); return { room, type: 'attic', dir: d, sz: { attic: first('attic', F, p) }, set: {}, parts: [], o: ROOMS[room].o.map(o => ({ ...o })), n: 0 }; };
const poly = st => ROOMS[st.room].p, frameOf = st => frame(poly(st), st.dir), sizesOf = st => st.sz[st.type];
const copy = st => JSON.parse(JSON.stringify(st));
function withType(st, k) { const q = copy(st); if (turns(k)) { const list = dirs(poly(q), turns(k)), near = (a, b) => { const d = Math.abs(a - b) % turns(k); return Math.min(d, turns(k) - d); }; q.dir = list.reduce((a, b) => near(b, st.dir) < near(a, st.dir) - .01 ? b : a); refit(q, st); } q.type = k; if (!q.sz[k]) q.sz[k] = first(k, frameOf(q), poly(q)); if (!slopes(k)) q.parts = q.parts.filter(o => o.k !== 'dormer'); q.parts = q.parts.map(o => settle(q, o)); return q; }
/* another direction or room: distances across keep their share, and count as guesses again */
function refit(q, st) { const A = frameOf(st), B = frameOf(q), f = B.span / A.span, g = B.len / A.len; if (Math.abs(f - 1) < 1e-6 && Math.abs(g - 1) < 1e-6) return; for (const k of ['peak', 'attic']) if (q.sz[k]) { const z = q.sz[k], even = Math.abs(2 * z.at + (z.flat || 0) - A.span) < .02; z.at = even && k === 'peak' ? B.span / 2 : clamp(Math.round(z.at * f), 0, B.span); if (k === 'attic') z.flat = even ? Math.max(0, B.span - 2 * z.at) : Math.min(Math.round(z.flat * f), B.span - z.at); for (const e of ['at', 'flat']) delete q.set[k + '.' + e]; } if (q.sz.arch && q.sz.arch.curve === 'round') q.sz.arch.top = Math.min(q.sz.arch.top, q.sz.arch.a + Math.floor(B.span / 2)); for (const o of q.parts) { o.s = q8(o.s * f); o.t = q8(o.t * g); } }
function turn(st) { const m = turns(st.type); if (!m) return st; const list = dirs(poly(st), m), i = list.findIndex(d => Math.abs(d - st.dir) < .5), q = copy(st); q.dir = list[(i + 1) % list.length]; refit(q, st); q.parts = q.parts.map(o => settle(q, o)); return q; }
function toRoom(st, room) { const q = copy(st); q.room = room; q.o = ROOMS[room].o.map(o => ({ ...o })); const m = turns(q.type) || 360, list = dirs(poly(q), m), near = d => { const e = Math.abs(d - st.dir) % m; return Math.min(e, m - e); }; q.dir = list.reduce((a, b) => near(b) < near(a) - .01 ? b : a); refit(q, st); if (q.sz.steps) { const most = mostIn(poly(q)), z = q.sz.steps; let sum = z.in.reduce((a, b) => a + b, 0) + z.run; if (sum > most) { const f = most / sum * .9; z.in = z.in.map(v => Math.max(2, Math.floor(v * f))); z.run = Math.floor(z.run * f); for (const k of Object.keys(q.set)) if (/^steps\.(in|run)/.test(k)) delete q.set[k]; } } q.parts = q.parts.map(o => settle(q, o)); return q; }

/* ---------- the ceiling as flat pieces ---------- */
function bands(k, z, m) {
  if (k === 'slope') return [[0, z.a, m, z.b]]; if (k === 'peak') return [[0, z.a, z.at, z.top], [z.at, z.top, m, z.b]];
  if (k === 'attic') return [[0, z.a, z.at, z.top], [z.at, z.top, z.at + z.flat, z.top], [z.at + z.flat, z.top, m, z.b]].filter(b => b[2] - b[0] > .05);
  const n = 20, r = z.top - z.a, h = m / 2, rho = (h * h + r * r) / (2 * r), f = s => z.curve === 'oval' ? z.a + r * Math.sqrt(Math.max(0, 1 - ((s - h) / h) ** 2)) : z.a + Math.sqrt(Math.max(0, rho * rho - (s - h) ** 2)) - (rho - r), at = i => h - h * Math.cos(Math.PI * i / n);
  return Array.from({ length: n }, (_, i) => [at(i), f(at(i)), at(i + 1), f(at(i + 1))]);
}
function base(st) {
  const p = poly(st), F = frameOf(st), z = sizesOf(st), k = st.type, out = [];
  if (k === 'flat') return tris(p).map(q => ({ p: q, a: 0, b: 0, c: z.h })); if (k === 'other') return [];
  if (k === 'steps') {
    let from = p, d = 0; z.in.forEach((e, i) => { d += e; const to = inset(p, d); ring(from, to, z.h[i], z.h[i]); from = to; if (z.run > .05) { const up = inset(p, d + z.run); ring(from, up, z.h[i], z.h[i + 1], z.run); from = up; if (i < z.in.length - 1) d += 0; } });
    function ring(A, B, h0, h1, run) { const W = walls(A); A.forEach((a, i) => { const j = (i + 1) % A.length, w = W[i], g = run ? (h1 - h0) / run : 0; out.push({ p: [a, A[j], B[j], B[i]], a: g * w.nx, b: g * w.ny, c: h0 - g * (w.nx * w.x + w.ny * w.y) }); }); }
    for (const q of tris(from)) out.push({ p: q, a: 0, b: 0, c: z.h[z.in.length] }); return out;
  }
  const T3 = tris(p); bands(k, z, F.span).forEach(([s0, h0, s1, h1]) => { const g = (h1 - h0) / (s1 - s0); for (const t of T3) { let q = cut(t, -F.vx, -F.vy, -(s0 + F.s0)); q = q && cut(q, F.vx, F.vy, s1 + F.s0); if (q) out.push({ p: q, a: g * F.vx, b: g * F.vy, c: h0 - g * (s0 + F.s0), arc: k === 'arch' }); } }); return out;
}
const zOf = (q, x, y) => q.a * x + q.b * y + q.c, low = q => Math.min(...q.p.map(v => zOf(q, v[0], v[1]))), high = q => Math.max(...q.p.map(v => zOf(q, v[0], v[1])));
/* keeps the part of a piece that is lower (sign 1) or higher (sign -1) than h */
function level(q, h, sign) { if (Math.abs(q.a) < 1e-9 && Math.abs(q.b) < 1e-9) return sign * (q.c - h) <= EPS ? q : null; const p = cut(q.p, sign * q.a, sign * q.b, sign * (h - q.c)); return p && { ...q, p }; }
/* the footprint of an add-on, in s and t */
function rects(st, o, F = frameOf(st)) {
  if (o.k === 'dormer') { const z = sizesOf(st), up = st.type === 'slope' ? z.b : z.top, run = o.side === 'b' ? F.span - z.at - (z.flat || 0) : st.type === 'slope' ? F.span : z.at, lo = o.side === 'b' ? z.b : z.a, d = Math.max(1, run * clamp((o.v - lo) / Math.max(1, up - lo), 0, 1)); return [o.side === 'b' ? [F.span - d, F.span, o.t - o.w / 2, o.t + o.w / 2] : [0, d, o.t - o.w / 2, o.t + o.w / 2]]; }
  if (o.k === 'beam') { const L = o.way === 's' ? F.len : F.span, n = o.n; return Array.from({ length: n }, (_, i) => { const c = n === 1 ? (o.way === 's' ? o.t : o.s) : L * (i + 1) / (n + 1); return o.way === 's' ? [0, F.span, c - o.w / 2, c + o.w / 2] : [c - o.w / 2, c + o.w / 2, 0, F.len]; }); }
  return [[o.s - o.l / 2, o.s + o.l / 2, o.t - o.w / 2, o.t + o.w / 2]];
}
function add(list, st, o, F) {
  for (const [s0, s1, t0, t1] of rects(st, o, F)) { const next = [], E = [[-F.vx, -F.vy, -(s0 + F.s0)], [F.vx, F.vy, s1 + F.s0], [-F.ux, -F.uy, -(t0 + F.t0)], [F.ux, F.uy, t1 + F.t0]];
    for (const q of list) { let rest = q.p; for (const [a, b, d] of E) { if (!rest) break; const off = cut(rest, -a, -b, -d); if (off) next.push({ ...q, p: off }); rest = cut(rest, a, b, d); } if (!rest) continue; const r = { ...q, p: rest, part: o.id };
      if (o.k === 'sky') next.push({ ...r, c: r.c + o.v, arc: false }); else if (o.k === 'beam') next.push({ ...r, c: r.c - o.v, arc: false }); else { const up = o.k === 'dormer', keep = level(r, o.v, up ? -1 : 1), change = level(r, o.v, up ? 1 : -1); if (keep) next.push({ ...keep, part: q.part }); if (change) next.push({ ...change, a: 0, b: 0, c: o.v, arc: false }); } }
    list = next; }
  return list;
}
function build(st) {
  const p = poly(st), F = frameOf(st), W = walls(p); let P = base(st); const idle = []; for (const o of st.parts) { P = add(P, st, o, F); if ((o.k === 'drop' || o.k === 'dormer') && !P.some(q => q.part === o.id)) idle.push(o.id); }
  for (const q of P) { const X = q.p.map(v => v[0]), Y = q.p.map(v => v[1]); q.x0 = Math.min(...X); q.x1 = Math.max(...X); q.y0 = Math.min(...Y); q.y1 = Math.max(...Y); }
  const find = (x, y) => { for (const q of P) { if (x < q.x0 - .01 || x > q.x1 + .01 || y < q.y0 - .01 || y > q.y1 + .01) continue; let ok = true; const s = Math.sign((q.p[1][0] - q.p[0][0]) * (q.p[2][1] - q.p[0][1]) - (q.p[1][1] - q.p[0][1]) * (q.p[2][0] - q.p[0][0])) || 1; for (let i = 0; i < q.p.length && ok; i++) { const a = q.p[i], b = q.p[(i + 1) % q.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (s * ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / l < -.004) ok = false; } if (ok) return q; } return null; };
  const steps = [], lines = [], tops = [];   // upright faces between two heights, edges to draw, and what stands on each wall
  P.forEach((q, qi) => { const c = [q.p.reduce((s, v) => s + v[0], 0) / q.p.length, q.p.reduce((s, v) => s + v[1], 0) / q.p.length];
    q.p.forEach((a, i) => { const b = q.p[(i + 1) % q.p.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < .03) return; const ux = dx / L, uy = dy / L; let nx = -uy, ny = ux; if ((c[0] - a[0]) * nx + (c[1] - a[1]) * ny > 0) { nx = -nx; ny = -ny; }   // n points out of this piece
      const cuts = [0, L], lo = [Math.min(a[0], b[0]) - .05, Math.min(a[1], b[1]) - .05], hi = [Math.max(a[0], b[0]) + .05, Math.max(a[1], b[1]) + .05];
      for (const r of P) { if (r === q || r.x1 < lo[0] || r.x0 > hi[0] || r.y1 < lo[1] || r.y0 > hi[1]) continue; for (const v of r.p) { const t = (v[0] - a[0]) * ux + (v[1] - a[1]) * uy; if (t > .02 && t < L - .02 && Math.abs((v[0] - a[0]) * nx + (v[1] - a[1]) * ny) < .02) cuts.push(t); } }
      cuts.sort((x, y) => x - y); let t0 = 0; for (const t1 of cuts) { if (t1 - t0 < .02) continue; const m = (t0 + t1) / 2, x = a[0] + ux * m + nx * .02, y = a[1] + uy * m + ny * .02, A = [a[0] + ux * t0, a[1] + uy * t0], B = [a[0] + ux * t1, a[1] + uy * t1], za = zOf(q, ...A), zb = zOf(q, ...B), r = find(x, y); t0 = t1;
        if (!r) { let w = null, best = .1; for (const e of W) { const d = Math.abs((x - e.x) * e.nx + (y - e.y) * e.ny), g = (x - e.x) * e.ux + (y - e.y) * e.uy; if (d < best && g > -.1 && g < e.len + .1) { best = d; w = e; } } if (!w) continue; const d = v => (v[0] - w.x) * w.ux + (v[1] - w.y) * w.uy, da = d(A), db = d(B); tops.push(da < db ? { w: w.i, d0: da, d1: db, z0: za, z1: zb } : { w: w.i, d0: db, d1: da, z0: zb, z1: za }); lines.push({ k: 'top', a: [...A, za], b: [...B, zb], w: w.i }); continue; }
        const ya = zOf(r, ...A), yb = zOf(r, ...B); if (Math.abs(za - ya) > .05 || Math.abs(zb - yb) > .05) { if (za + zb > ya + yb) { steps.push({ q: [[...A, ya], [...B, yb], [...B, zb], [...A, za]], n: [-nx, -ny], part: q.part || r.part }); lines.push({ k: 'step', a: [...A, za], b: [...B, zb] }, { k: 'step', a: [...A, ya], b: [...B, yb], low: 1 }); } }
        else if (P.indexOf(r) > qi && (Math.abs(r.a - q.a) > 1e-6 || Math.abs(r.b - q.b) > 1e-6) && !(r.arc && q.arc)) lines.push({ k: 'fold', a: [...A, za], b: [...B, zb] }); } }); });
  let vol = 0, a7 = 0, a5 = 0; const area = areaOf(p), dark = [], dim = [], rims = [];
  for (const q of P) { const A = q.p[0]; for (let i = 1; i < q.p.length - 1; i++) { const b = q.p[i], c = q.p[i + 1]; vol += areaOf([A, b, c]) * (zOf(q, ...A) + zOf(q, ...b) + zOf(q, ...c)) / 3; } const u5 = level(q, FIVE, 1), u7 = level(q, SEVEN, 1); if (u5 && low(u5) < FIVE - .01) dark.push(u5.p); if (u7 && low(u7) < SEVEN - .01) { const m = level(u7, FIVE, -1); if (m) dim.push(m.p); }
    for (const [h, k] of [[SEVEN, 7], [FIVE, 5]]) { const ok = level(q, h, -1); if (ok) { if (k === 7) a7 += areaOf(ok.p); else a5 += areaOf(ok.p); } if (low(q) < h - .01 && high(q) > h + .01) { const hit = []; q.p.forEach((a, i) => { const b = q.p[(i + 1) % q.p.length], x = zOf(q, ...a) - h, y = zOf(q, ...b) - h; if (x <= 0 && y > 0 || x > 0 && y <= 0) { const t = x / (x - y); hit.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); if (hit.length === 2) rims.push({ h: k, a: hit[0], b: hit[1] }); } } }
  for (const s of steps) for (const [h, k] of [[SEVEN, 7], [FIVE, 5]]) if ((s.q[0][2] + s.q[1][2]) / 2 < h - .01 && (s.q[2][2] + s.q[3][2]) / 2 >= h - .01) rims.push({ h: k, a: s.q[0].slice(0, 2), b: s.q[1].slice(0, 2), step: 1 });
  const joined = []; for (const r of rims) { const L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]); if (L < .05) continue; let ux = (r.b[0] - r.a[0]) / L, uy = (r.b[1] - r.a[1]) / L; if (ux < -1e-6 || Math.abs(ux) < 1e-6 && uy < 0) { ux = -ux; uy = -uy; } const c = -uy * r.a[0] + ux * r.a[1], ts = [r.a, r.b].map(q => ux * q[0] + uy * q[1]); let e = { h: r.h, step: r.step, ux, uy, c, t0: Math.min(...ts), t1: Math.max(...ts) }; for (let i = joined.length - 1; i >= 0; i--) { const j = joined[i]; if (j.h === e.h && !j.step === !e.step && Math.abs(j.ux - e.ux) + Math.abs(j.uy - e.uy) < .001 && Math.abs(j.c - e.c) < .05 && j.t0 < e.t1 + .1 && j.t1 > e.t0 - .1) { e = { ...e, t0: Math.min(e.t0, j.t0), t1: Math.max(e.t1, j.t1) }; joined.splice(i, 1); } } joined.push(e); }
  rims.length = 0; for (const e of joined) rims.push({ h: e.h, step: e.step, a: [e.ux * e.t0 - e.uy * e.c, e.uy * e.t0 + e.ux * e.c], b: [e.ux * e.t1 - e.uy * e.c, e.uy * e.t1 + e.ux * e.c] });
  const over = (w, d0, d1) => { let z = Infinity; for (const t of tops) { if (t.w !== w || t.d1 < d0 + .01 || t.d0 > d1 - .01) continue; const g = (t.z1 - t.z0) / (t.d1 - t.d0); for (const d of [Math.max(d0, t.d0), Math.min(d1, t.d1)]) z = Math.min(z, t.z0 + g * (d - t.d0)); } return z; };
  const clash = st.o.map((o, i) => { const z = over(o.w, o.pos, o.pos + o.wd); return o.up + o.ht > z + .05 ? { i, have: z } : null; }).filter(Boolean);
  return { p, F, W, P, steps, lines, tops, vol: P.length ? vol / 1728 : null, area: area / 144, a7: a7 / 144, a5: a5 / 144, dark, dim, rims, over, clash, idle, find, z: (x, y) => { const q = find(x, y); return q ? zOf(q, x, y) : null; }, topMost: Math.max(0, ...P.map(high)) };
}
/* what lies above a line across the room at t: [[s0, z0, s1, z1]…] */
function section(B, t) { const F = B.F, out = []; for (const q of B.P) { let a = -1e9, b = 1e9, hit = true; const o = F.xy(0, t), n = q.p.length, s = Math.sign((q.p[1][0] - q.p[0][0]) * (q.p[2][1] - q.p[0][1]) - (q.p[1][1] - q.p[0][1]) * (q.p[2][0] - q.p[0][0])) || 1; for (let i = 0; i < n; i++) { const u = q.p[i], v = q.p[(i + 1) % n], ex = s * (v[0] - u[0]), ey = s * (v[1] - u[1]), k = ex * F.vy - ey * F.vx, c = ex * (o[1] - u[1]) - ey * (o[0] - u[0]); if (Math.abs(k) < 1e-9) { if (c < -1e-7) hit = false; continue; } const x = -c / k; if (k > 0) a = Math.max(a, x); else b = Math.min(b, x); } if (hit && b - a > .01) out.push([a, zOf(q, ...F.xy(a, t)), b, zOf(q, ...F.xy(b, t)), q]); } return out.sort((x, y) => x[0] - y[0]).filter((e, i, l) => !i || e[2] > l[i - 1][2] + .005); }
function cutAt(st, B, part) {   // where the side view looks: through what is picked, else where the room is widest
  const F = B.F, cover = t => section(B, t).reduce((a, e) => a + e[2] - e[0], 0), o = part && st.parts.find(q => q.id === part); if (o && o.k !== 'beam') return clamp(o.t, .5, F.len - .5); if (o && o.k === 'beam' && o.way === 's') return clamp((rects(st, o, F)[0][2] + rects(st, o, F)[0][3]) / 2, .5, F.len - .5);
  if (!B.P.length) return F.len / 2; let best = null; const over = t => st.parts.some(q => rects(st, q, F).some(r => t > r[2] - 1 && t < r[3] + 1)); for (let i = 1; i < 24; i++) { const t = F.len * i / 24, c = cover(t) - Math.abs(t - F.len / 2) * .02 - (over(t) ? 5 : 0); if (!best || c > best.c) best = { c, t }; } return best.t;
}

/* ---------- sizes: name, value, where it is measured, and what a new value does ---------- */
/* line: from and to as [s, z] in the side view (kind 'z', 's', 'slant') or [s, t] on the plan (kind 'plan'). where: left, right, under, on */
function sizes(st, B, t0) {
  const z = sizesOf(st), m = B.F.span, k = st.type, out = [], put = (key, name, v, kind, a, b, where, more = {}) => out.push({ key, name, v, kind, a, b, where, guess: !st.set[k + '.' + key], ...more }), run = (a, b) => Math.hypot(a, b);
  if (k === 'flat') put('h', 'Ceiling height', z.h, 'z', [0, 0], [0, z.h], 'left');
  if (k === 'slope') { put('a', 'A side, low', z.a, 'z', [0, 0], [0, z.a], 'left'); put('b', 'B side, high', z.b, 'z', [m, 0], [m, z.b], 'right'); put('sa', 'Along the slope', run(m, z.b - z.a), 'slant', [0, z.a], [m, z.b], 'on', { calc: 1 }); }
  if (k === 'peak' || k === 'attic') { const c = k === 'peak' ? z.at : z.at + z.flat / 2, e = k === 'peak' ? z.at : z.at + z.flat, word = k === 'peak' ? 'peak' : 'flat part';
    put('a', 'A wall', aEnd(st), 'z', [0, 0], [0, aEnd(st)], 'left'); put('b', 'B wall', bEnd(st, m), 'z', [m, 0], [m, bEnd(st, m)], 'right'); put('top', k === 'peak' ? 'Peak height' : 'Flat part height', z.top, 'z', [c, 0], [c, z.top], 'on');
    put('at', 'A wall to ' + word, z.at, 's', [0, 0], [z.at, 0], 'under'); if (k === 'attic') put('flat', 'Flat part width', z.flat, 's', [z.at, 0], [e, 0], 'under');
    if (z.at > .05) put('sa', 'A slope length', run(z.at, z.top - z.a), 'slant', [0, z.a], [z.at, z.top], 'on', { calc: 1 }); if (m - e > .05) put('sb', 'B slope length', run(m - e, z.top - z.b), 'slant', [e, z.top], [m, z.b], 'on', { calc: 1 }); }
  if (k === 'steps') { put('h0', 'Ledge height', z.h[0], 'z', [0, 0], [0, z.h[0]], 'left'); let d = 0; z.in.forEach((e, i) => { const n = i + 1, next = d + e, more = i < z.in.length - 1 ? z.in[i + 1] : Math.max(20, m / 2 - next); put('h' + n, z.in.length > 1 ? `Step ${n} height` : 'Middle height', z.h[n], 'z', [next + Math.min(more * .5, m / 2 - next), 0], [next + Math.min(more * .5, m / 2 - next), z.h[n]], 'on'); put('in' + n, i ? `Step ${n} in` : (z.in.length > 1 ? 'Step 1 in' : 'In from the wall'), e, 's', [d, 0], [next, 0], 'under'); d = next; }); put('run', 'Step slant', z.run, 's', [d, 0], [d + z.run, 0], 'under', { zero: 'Straight' }); }
  if (k === 'arch') { put('a', 'Side height', z.a, 'z', [0, 0], [0, z.a], 'left'); put('top', 'Top height', z.top, 'z', [m / 2, 0], [m / 2, z.top], 'on'); }
  return out;
}
const aEnd = st => { const z = sizesOf(st); return st.type === 'attic' && z.at < .05 ? z.top : z.a; }, bEnd = (st, m) => { const z = sizesOf(st); return st.type === 'attic' && m - z.at - z.flat < .05 ? z.top : z.b; };
function partSizes(st, B, o) {
  const F = B.F, r = rects(st, o, F)[0], out = [], put = (key, name, v, kind, a, b, where, more = {}) => out.push({ key, name, v, kind, a, b, where, part: o.id, guess: !st.set[o.id + '.' + key], ...more }), mid = (r[2] + r[3]) / 2, sc = (r[0] + r[1]) / 2;
  const zAt = (s, t) => { const v = B.z(...F.xy(clamp(s, .3, F.span - .3), clamp(t, .3, F.len - .3))); return v === null ? 0 : v; };
  if (o.k === 'sky' || o.k === 'drop') { put('w', 'Width', o.w, 'plan', [r[1], r[2]], [r[1], r[3]], 'on'); put('l', 'Length', o.l, 'plan', [r[0], r[3]], [r[1], r[3]], 'on'); if (o.k === 'sky') put('v', 'Shaft depth', o.v, 'z', [sc, zAt(sc, mid) - o.v], [sc, zAt(sc, mid)], 'on'); else put('v', 'Height above floor', o.v, 'z', [sc, 0], [sc, o.v], 'on'); put('fs', 'From the A side', Math.max(0, r[0]), 'plan', [0, mid], [r[0], mid], 'on'); put('ft', 'From the end wall', Math.max(0, r[2]), 'plan', [sc, 0], [sc, r[2]], 'on'); }
  if (o.k === 'dormer') { const s = o.side === 'b' ? F.span : 0, h = o.side === 'b' ? F.span * .97 : F.span * .03; put('w', 'Width', o.w, 'plan', [s, r[2]], [s, r[3]], 'on'); put('v', 'Height above floor', o.v, 'z', [h, 0], [h, o.v], o.side === 'b' ? 'right' : 'left'); put('ft', 'From the end wall', Math.max(0, r[2]), 'plan', [s, 0], [s, r[2]], 'on'); }
  if (o.k === 'beam') { const a = o.way === 's'; put('w', 'Beam width', o.w, 'plan', a ? [sc, r[2]] : [r[0], mid], a ? [sc, r[3]] : [r[1], mid], 'on'); const s = a ? F.span / 2 : sc; put('v', 'Hangs down', o.v, 'z', [s, zAt(s, a ? mid : F.len / 2)], [s, zAt(s, a ? mid : F.len / 2) + o.v], 'on'); if (o.n === 1) a ? put('ft', 'From the end wall', Math.max(0, r[2]), 'plan', [sc, 0], [sc, r[2]], 'on') : put('fs', 'From the A side', Math.max(0, r[0]), 'plan', [0, mid], [r[0], mid], 'on'); }
  return out;
}
/* a new value: the changed state, or why not. Heights stop at 40 ft, as in the builder. */
function put(st, key, v, quiet) {
  const q = copy(st), z = sizesOf(q), F = frameOf(q), m = F.span, k = q.type, no = err => ({ err }), done = (...also) => { if (!quiet) for (const e of [key, ...also]) q.set[k + '.' + e] = 1; return { st: q }; };
  if (!isFinite(v) || v < 0) return no('Type a size.'); const tall = /^(h\d*|a|b|top)$/.test(key); if (tall && v > MAXH) return no('40′ is the most.');
  if (k === 'flat') { if (v < 12) return no('At least 1′.'); z.h = v; return done(); }
  if (k === 'slope') { if (key === 'sa') { if (v < m) return no(`At least ${fmt(m)}, the width of the room.`); const h = z.a + Math.sqrt(v * v - m * m); if (h > MAXH) return no('The high side would pass 40′.'); z.b = h; delete q.set['slope.b']; return done(); } if (key === 'a' && v > z.b) return no(`The B side is lower (${fmt(z.b)}). Tap Turn, or raise B first.`); if (key === 'b' && v < Math.max(z.a, 12)) return no(`At least ${fmt(Math.max(z.a, 12))}, the A side.`); z[key] = v; return done(); }
  if (k === 'peak' || k === 'attic') { const word = k === 'peak' ? 'peak' : 'flat part', end = k === 'peak' ? 0 : z.flat;
    if (key === 'a' || key === 'b') { const wall = key.toUpperCase(); if (key === 'a' && k === 'attic' && z.at < .05 || key === 'b' && k === 'attic' && m - z.at - z.flat < .05) return no(`The flat part reaches the ${wall} wall, so it has the same height.`); if (v > z.top - 1) return no(`Lower than the ${word} (${fmt(z.top)}).`); z[key] = v; return done(); }
    if (key === 'top') { const w = Math.max(z.a, z.b); if (v < w + 1) return no(`Higher than the walls (${fmt(w)}).`); z.top = v; return done(); }
    if (key === 'at') { if (k === 'peak' ? v < 1 || v > m - 1 : v + z.flat > m + .01) return no(k === 'peak' ? `Between 1″ and ${fmt(m - 1)}.` : `${fmt(m - z.flat)} at most, with this flat part.`); z.at = v; return done(); }
    if (key === 'flat') { if (v > m - z.at + .01) return no(`${fmt(m - z.at)} at most.`); if (v < 1) return no('No flat part? Pick Peak.'); z.flat = Math.min(v, m - z.at); return done(); }
    const h = z.top - z[key === 'sa' ? 'a' : 'b'], far = key === 'sa' ? m - end - (k === 'peak' ? 1 : 0) : m - (k === 'attic' ? z.at : 0) - 1; if (v < h + .1) return no(`Longer than ${fmt(h)}, the height it climbs.`); const r = Math.sqrt(v * v - h * h); if (r > far + .01) return no(`${fmt(Math.hypot(far, h))} at most here.`);
    if (key === 'sa') { z.at = Math.min(r, far); delete q.set[k + '.at']; } else if (k === 'peak') { z.at = Math.max(1, m - r); delete q.set[k + '.at']; } else { z.flat = m - z.at - r; delete q.set[k + '.flat']; } return done(); }
  if (k === 'steps') { if (key[0] === 'h') { const i = +key.slice(1); if (v < 12) return no('At least 1′.'); if ([z.h[i - 1], z.h[i + 1]].some(h => h !== undefined && i - 1 < z.in.length && Math.abs(h - v) < .5) && i <= z.in.length) return no('The same as the next one, so there is no step.'); z.h[i] = v; return done(); }
    const most = mostIn(poly(q)), i = +key.slice(2) - 1, others = z.in.reduce((a, b, j) => a + (key !== 'run' && j === i ? 0 : b), 0) + (key === 'run' ? 0 : z.run), room = Math.floor((most - others) * 8) / 8; if (v > room) return no(room > 0 ? `${fmt(room)} at most in this room.` : 'No space left for that.'); if (key === 'run') { const tight = Math.min(...z.in.slice(1), 1e9); if (v > tight - 1) return no(`Less than ${fmt(tight)}, the next step.`); z.run = v; return done(); } if (v < 1) return no('At least 1″.'); if (i && v < z.run + 1) return no(`More than ${fmt(z.run)}, the slant.`); z.in[i] = v; return done(); }
  if (k === 'arch') { const a = key === 'a' ? v : z.a, top = key === 'top' ? v : z.top; if (top < a + 1) return no(key === 'a' ? `Lower than the top (${fmt(z.top)}).` : `Higher than the sides (${fmt(z.a)}).`); if (z.curve === 'round' && top - a > m / 2 + .01) return no(`A round curve rises ${fmt(m / 2)} at most here. Pick Oval.`); z[key] = v; return done(); }
  return no('');
}
function steps(st, d) { const q = copy(st), z = q.sz.steps, n = z.in.length + d; if (n < 1 || n > 3) return { err: n < 1 ? 'No steps? Pick Flat.' : 'Three steps are the most here.' }; if (d < 0) { z.in.pop(); delete q.set['steps.in' + (n + 1)]; delete q.set['steps.h' + (n + 1)]; if (z.h.length > n + 1) z.h.length = n + 1; } else { const left = mostIn(poly(q)) - z.in.reduce((a, b) => a + b, 0) - z.run, e = Math.min(10, Math.floor(left * .5)); if (e < Math.max(2, z.run + 1)) return { err: 'No space for another step.' }; z.in.push(e); z.h[n] = z.h[n - 1] + (z.h[n - 1] >= z.h[0] ? 8 : -8); if (z.h[n] > MAXH || z.h[n] < 12) return { err: 'No height left for another step.' }; } return { st: q }; }
function curve(st, c) { const q = copy(st), z = q.sz.arch, m = frameOf(q).span; if (c === 'round' && z.top - z.a > m / 2) return { err: `Too high for a round curve: ${fmt(z.a + m / 2)} is the most.` }; z.curve = c; return { st: q }; }
function same(st) { const q = copy(st), z = sizesOf(q), m = frameOf(q).span; z.b = z.a; if (st.set[q.type + '.a']) q.set[q.type + '.b'] = 1; else delete q.set[q.type + '.b']; if (q.type === 'peak') { z.at = m / 2; } else { if (z.at > m / 2 - .5) return { err: 'Then the two slopes would meet. Pick Peak.' }; z.flat = m - 2 * z.at; } delete q.set[q.type + '.flat']; if (q.type === 'peak') delete q.set['peak.at']; return { st: q }; }

/* ---------- what a finger can take hold of in the side view ---------- */
function grips(st) {
  const z = sizesOf(st), m = frameOf(st).span, k = st.type, g = (id, s, h, kx, kz) => ({ id, s, z: h, kx, kz }); if (k === 'flat') return [g('h', m / 2, z.h, null, 'h')]; if (k === 'slope') return [g('a', 0, z.a, null, 'a'), g('b', m, z.b, null, 'b')];
  if (k === 'peak') return [g('a', 0, z.a, null, 'a'), g('top', z.at, z.top, 'at', 'top'), g('b', m, z.b, null, 'b')];
  if (k === 'attic') return [z.at > .05 && g('a', 0, z.a, null, 'a'), g('at', z.at, z.top, 'at', 'top'), g('flat', z.at + z.flat, z.top, 'flat', 'top'), m - z.at - z.flat > .05 && g('b', m, z.b, null, 'b')].filter(Boolean);
  if (k === 'steps') { let d = 0; return [g('h0', 0, z.h[0], null, 'h0'), ...z.in.map((e, i) => { d += e; return g('h' + (i + 1), d + z.run, z.h[i + 1], 'in' + (i + 1), 'h' + (i + 1)); })]; } if (k === 'arch') return [g('a', 0, z.a, null, 'a'), g('top', m / 2, z.top, null, 'top')]; return [];
}
/* a grip held at (s, z): whole inches, catching on whole feet, on the same height as the other side, on the middle and on equal sides. px = pixels per inch */
function drag(st, id, s, h, px) {
  const g = grips(st).find(e => e.id === id), z = sizesOf(st), m = frameOf(st).span; let say = '', q = st; if (!g) return { st, say }; const near = (v, list) => { for (const [t, w] of list) if (t !== undefined && t !== null && Math.abs(v - t) * px < 7) { say = w; return t; } const r = Math.round(v), f = Math.round(v / 12) * 12; return Math.abs(v - f) * px < 5 ? f : r; };
  const set = (key, v) => { const n = put(q, key, v, 1); if (n.st) { q = n.st; delete q.set[q.type + '.' + key]; return true; } return false; };
  if (g.kz) { const k = g.kz, other = k === 'a' ? z.b : k === 'b' ? z.a : null, v = near(Math.max(0, h), [[other, 'Same height as the other side'], [st.type === 'steps' ? null : 84, '7′ high']]); if (!set(k, v)) { const lim = k === 'a' || k === 'b' ? Math.min(Math.max(v, 0), (z.top || z.b) - 1) : v; if (lim !== v) set(k, Math.floor(lim)); else if (st.type === 'arch' && k === 'top') set(k, Math.min(v, z.a + Math.floor(m / 2))); } }
  if (g.kx) { const k = g.kx; if (st.type === 'peak') set(k, near(clamp(s, 1, m - 1), [[m / 2, 'In the middle']])); else if (k === 'at') { const end = z.at + z.flat, v = near(clamp(s, 0, end - 1), [[m - end, 'Same on both sides'], [0, 'Flat up to the wall']]), n = copy(q), w = sizesOf(n); w.at = v; w.flat = end - v; delete n.set['attic.at']; delete n.set['attic.flat']; q = n; } else if (k === 'flat') { const e = near(clamp(s, z.at + 1, m), [[m - z.at, 'Same on both sides'], [m, 'Flat up to the wall']]); set('flat', e - z.at); } else { const i = +k.slice(2) - 1, d = z.in.slice(0, i).reduce((a, b) => a + b, 0) + z.run; let v = near(Math.max(1, s - d), [[i ? null : z.in[0], '']]); if (!set(k, v)) { const next = put(q, k, 1e4), lim = mostIn(poly(q)) - z.in.reduce((a, b, j) => a + (j === i ? 0 : b), 0) - z.run; void next; set(k, Math.max(1, Math.floor(Math.min(v, lim)))); } } }
  return { st: q, say };
}

/* ---------- add-ons ---------- */
function settle(st, o) { const F = frameOf(st), q = { ...o }; if (q.k === 'dormer') { q.w = Math.min(q.w, F.len - 2); q.t = clamp(q.t, q.w / 2, F.len - q.w / 2); if (st.type === 'slope') q.side = 'a'; const z = sizesOf(st); if (z && slopes(st.type)) { const hi = st.type === 'slope' ? z.b : z.top, lo = q.side === 'b' ? z.b : z.a; if (q.v > hi || q.v <= lo) q.v = Math.max(lo + 1, Math.min(hi, lo + (hi - lo) * .85)); q.v = q8(q.v); } return q; } if (q.k === 'beam') { q.w = Math.min(q.w, 36); q.s = clamp(q.s, q.w / 2, F.span - q.w / 2); q.t = clamp(q.t, q.w / 2, F.len - q.w / 2); return q; } q.w = Math.min(q.w, F.len - 1); q.l = Math.min(q.l, F.span - 1); q.s = clamp(q.s, q.l / 2, F.span - q.l / 2); q.t = clamp(q.t, q.w / 2, F.len - q.w / 2); if (!inside(poly(st), ...F.xy(q.s, q.t))) { let best = null; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const s = F.span * i / 12, t = F.len * j / 12; if (inside(poly(st), ...F.xy(s, t))) { const d = Math.hypot(s - q.s, t - q.t); if (!best || d < best.d) best = { d, s, t }; } } if (best) { q.s = q8(clamp(best.s, q.l / 2, F.span - q.l / 2)); q.t = q8(clamp(best.t, q.w / 2, F.len - q.w / 2)); } } return q; }
/* the highest ceiling over an add-on's footprint, without that add-on */
function topOver(st, o) { const F = frameOf(st), [s0, s1, t0, t1] = rects(st, o, F)[0]; let z = 0; for (const p of build({ ...st, parts: st.parts.filter(e => e.id !== o.id) }).P) { let r = p.p; for (const [a, b, d] of [[-F.vx, -F.vy, -(s0 + F.s0)], [F.vx, F.vy, s1 + F.s0], [-F.ux, -F.uy, -(t0 + F.t0)], [F.ux, F.uy, t1 + F.t0]]) r = r && cut(r, a, b, d); if (r) z = Math.max(z, high({ ...p, p: r })); } return z; }
function addPart(st, k) {
  if (st.type === 'other') return { err: 'Pick a ceiling type first.' }; if (k === 'dormer' && !slopes(st.type)) return { err: 'A dormer needs a slope. Pick One slope, Peak or Attic.' }; if (st.parts.length >= 6) return { err: 'Six add-ons are the most here.' }; if (k === 'beam' && st.parts.some(o => o.k === 'beam')) return { err: 'Beams are there already. Tap them to change them.' };
  const q = copy(st), F = frameOf(q), B = build(q), z = sizesOf(q), id = 'p' + ++q.n, n = q.parts.filter(o => o.k === k).length, spot = [.5, .28, .72, .4, .6, .16][n % 6]; let o;
  if (k === 'sky') { const s = st.type === 'attic' ? z.at + z.flat / 2 : st.type === 'peak' ? z.at * .55 : F.span * .5; o = { id, k, w: 24, l: st.type === 'attic' ? Math.min(30, Math.max(12, z.flat - 6)) : 36, v: 24, s: q8(s), t: q8(F.len * spot) }; }
  if (k === 'dormer') { const lo = z.a, hi = st.type === 'slope' ? z.b : z.top, b = n % 2 && st.type !== 'slope'; o = { id, k, side: b ? 'b' : 'a', w: 48, v: q8(Math.round(lo + (hi - lo) * .9)), t: q8(F.len * spot) }; }
  if (k === 'drop') { o = { id, k, w: Math.round(F.len * .5), l: 24, v: 0, s: q8(F.span * (slopes(st.type) || st.type === 'arch' ? .5 : .5 / (F.span / 24))), t: q8(F.len * .5) }; o = settle(q, o); o.v = Math.max(12, Math.round(topOver(q, o) - 12)); }
  if (k === 'beam') o = { id, k, way: 's', n: 3, w: 6, v: 8, s: q8(F.span / 2), t: q8(F.len / 2) };
  q.parts.push(settle(q, o)); return { st: q, id };
}
function putPart(st, id, key, v, quiet) {
  const q = copy(st), o = q.parts.find(p => p.id === id), F = frameOf(q), z = sizesOf(q), no = err => ({ err }); if (!o) return no(''); if (!isFinite(v) || v < 0) return no('Type a size.');
  if (key === 'w') { const most = o.k === 'beam' ? 36 : F.len - 1; if (v < 2) return no('At least 2″.'); if (v > most) return no(`${fmt(most)} at most.`); o.w = v; } if (key === 'l') { if (v < 2) return no('At least 2″.'); if (v > F.span - 1) return no(`${fmt(F.span - 1)} at most.`); o.l = v; }
  if (key === 'v') { if (o.k === 'dormer') { const lo = o.side === 'b' ? z.b : z.a, hi = q.type === 'slope' ? z.b : z.top; if (v <= lo) return no(`Higher than the wall there (${fmt(lo)}).`); if (v > hi) return no(`${fmt(hi)} at most, the top of the ceiling.`); } else if (o.k === 'drop') { const top = topOver(q, o); if (v < 12) return no('At least 1′.'); if (v >= top) return no(`Lower than the ceiling there (${fmt(top)}).`); } else { if (v < 1) return no('At least 1″.'); if (o.k === 'sky' && v > 240) return no('20′ is the most.'); if (o.k === 'beam' && v > 48) return no('4′ is the most.'); } o.v = v; }
  if (key === 'fs') { const h = (o.k === 'beam' ? o.w : o.l) / 2; if (v > F.span - 2 * h + .01) return no(`${fmt(F.span - 2 * h)} at most.`); o.s = v + h; } if (key === 'ft') { if (v > F.len - o.w + .01) return no(`${fmt(F.len - o.w)} at most.`); o.t = v + o.w / 2; }
  const s = settle(q, o); if ((key === 'fs' || key === 'ft') && Math.hypot((s.s || 0) - (o.s || 0), s.t - o.t) > .5) return no('That is outside the room.'); Object.assign(o, s); if (!quiet) q.set[id + '.' + key] = 1; return { st: q };
}
function movePart(st, id, s, t) { const q = copy(st), o = q.parts.find(p => p.id === id), F = frameOf(q); if (!o) return st; if (o.k !== 'dormer') o.s = s; o.t = t; Object.assign(o, settle(q, o)); if (o.k === 'dormer' && st.type !== 'slope') { const n = s > (st.type === 'peak' ? sizesOf(q).at : sizesOf(q).at + sizesOf(q).flat / 2) ? 'b' : 'a'; if (n !== o.side) { o.side = n; Object.assign(o, settle(q, o)); } } delete q.set[id + '.fs']; delete q.set[id + '.ft']; void F; return q; }
function editPart(st, id, f) { const q = copy(st), o = q.parts.find(p => p.id === id); f(o); Object.assign(o, settle(q, o)); return q; }

/* ---------- a door or window the ceiling is too low for ---------- */
function moveOpening(st, i) { const B = build(st), o = st.o[i], W = B.W, c = at(W[o.w], o.pos + o.wd / 2); let best = null; for (const w of W) for (let d = 3; d + o.wd <= w.len - 3 + .01; d += 1) { if (st.o.some((e, j) => j !== i && e.w === w.i && d < e.pos + e.wd + 3 && d + o.wd > e.pos - 3)) continue; if (B.over(w.i, d, d + o.wd) < o.up + o.ht) continue; const p = at(w, d + o.wd / 2), far = Math.hypot(p[0] - c[0], p[1] - c[1]); if (!best || far < best.far) best = { far, w: w.i, d }; } if (!best) return { err: `No wall is tall enough for this ${o.k}.` }; const q = copy(st); q.o[i].w = best.w; q.o[i].pos = best.d; return { st: q }; }
function trimOpening(st, i) { const B = build(st), o = st.o[i], z = Math.floor((B.over(o.w, o.pos, o.pos + o.wd) - 1) * 4) / 4, q = copy(st), least = o.k === 'door' ? 48 : 12; let up = o.up; if (z - up < least && o.k === 'window') up = Math.max(6, z - 24); if (z - up < least) return { err: `The wall is too low there for a ${o.k}.` }; q.o[i].up = up; q.o[i].ht = z - up; return { st: q }; }

return { T, FIVE, SEVEN, MAXH, FR, parts, inText, fmt, clamp, ROOMS, TYPES, PARTS, type, turns, slopes, walls, at, areaOf, inside, inset, mostIn, frame, dirs, start, poly, frameOf, sizesOf, copy, withType, turn, toRoom, bands, build, section, cutAt, rects, sizes, partSizes, put, steps, curve, same, addPart, putPart, movePart, editPart, moveOpening, trimOpening, zOf, grips, drag, topOver, partsAt: (st, x, y, r = 0) => { const F = frameOf(st), s = F.s([x, y]), t = F.t([x, y]); return st.parts.filter(o => rects(st, o, F).some(e => s > e[0] - r && s < e[1] + r && t > e[2] - r && t < e[3] + r)); } };
})();
if (typeof module !== 'undefined') module.exports = CT;

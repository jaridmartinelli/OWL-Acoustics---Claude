/* Alignment lines for a piano. Inches, y down, degrees clockwise, as in core.js.
   Plain lines: the middle between two facing walls.
   Sound lines, only where acousticians give a rule (sources in DESIGN.md), all worked out from the room's own walls:
     ear   the player's ears 38% along the room's longer way
     wall  an upright with its back on a short wall, its middle 1/5 or 1/3 along that wall
     nook  a grand with its straight side across a square corner at 45 degrees, 1/5 or 1/3 of the way to the opposite corner */
const Guides = (() => {
  const P = typeof Piano !== 'undefined' ? Piano : require('./core.js'), EAR = 20, FAR = 1e5, D2 = Math.PI / 180;   // EAR: the ears are about 20 in behind the front of the keys
  const ears = p => P.place(p, 0, p.d / 2 + EAR);
  // from a point, straight on to the first wall
  function hit(W, o, x, y) { let m = null; for (const w of W) { const k = x * w.uy - y * w.ux; if (Math.abs(k) < 1e-9) continue; const ax = w.a.x - o.x, ay = w.a.y - o.y, t = (ax * w.uy - ay * w.ux) / k, s = (ax * y - ay * x) / k; if (t > 1e-6 && s > -1e-6 && s < w.len + 1e-6 && (!m || t < m.t)) m = { t, w }; } return m; }
  // the two facing walls on both sides of a point, for every direction the walls have
  function pairs(r, o) {
    if (!P.inPoly(r.p, o.x, o.y)) return []; const W = P.walls(r), out = []; for (const w of W) {
      if (out.some(k => Math.abs(k.ux * w.uy - k.uy * w.ux) < 1e-3)) continue; const a = hit(W, o, -w.nx, -w.ny), b = hit(W, o, w.nx, w.ny), par = h => h && Math.abs(h.w.ux * w.uy - h.w.uy * w.ux) < 1e-3;
      if (par(a) && par(b)) out.push({ ux: w.ux, uy: w.uy, nx: w.nx, ny: w.ny, a: a.t, b: b.t, len: a.t + b.t });
    } return out;
  }
  // the line through o along u, as far as the walls let it go
  function across(r, o, ux, uy) { const W = P.walls(r), a = hit(W, o, -ux, -uy), b = hit(W, o, ux, uy), A = a ? a.t : 0, B = b ? b.t : 0; return [{ x: o.x - ux * A, y: o.y - uy * A }, { x: o.x + ux * B, y: o.y + uy * B }]; }
  const vert = k => Math.abs(k.uy) > .999 ? 'left to right' : Math.abs(k.ux) > .999 ? 'top to bottom' : 'between two walls';
  // square corners that look into the room, with the corner opposite
  function nooks(r) {
    const n = r.p.length, W = P.walls(r), out = []; for (let i = 0; i < n; i++) {
      const c = r.p[i], u = W[(i + n - 1) % n], v = W[i]; if (Math.abs(u.ux * v.ux + u.uy * v.uy) > .02) continue; const bx = u.nx + v.nx, by = u.ny + v.ny, l = Math.hypot(bx, by), b = { x: bx / l, y: by / l }; if (!P.inPoly(r.p, c.x + b.x * 2, c.y + b.y * 2)) continue;
      let far = null; for (const q of r.p) { const dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy); if (d < 1 || (dx * b.x + dy * b.y) / d < Math.cos(25 * D2) || far && far.d >= d) continue; const h = hit(W, { x: c.x + b.x * .01, y: c.y + b.y * .01 }, dx / d, dy / d); if (h && h.t > d - 1) far = { d, q }; }
      if (far) out.push({ c, b, d: far.d, a: Math.atan2(b.y, b.x) / D2, u, v });
    } return out;
  }
  const off = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
  /* every line that could matter for the piano as it stands: how far it is (d, inches along n), what it says and what to draw */
  function all(r, p) {
    const out = [], O = P.outline(p), c = { x: p.x, y: p.y }, add = (id, kind, n, d, say, lines, more) => out.push({ id, kind, nx: n.x, ny: n.y, d, say, lines, ...more });
    for (const k of pairs(r, c)) { let lo = FAR, hi = -FAR; for (const q of O) { const t = (q.x - c.x) * k.nx + (q.y - c.y) * k.ny; lo = Math.min(lo, t); hi = Math.max(hi, t); } const m = (k.b - k.a) / 2, d = m - (lo + hi) / 2; add('mid' + vert(k), 'mid', { x: k.nx, y: k.ny }, d, 'Centered ' + vert(k), () => [across(r, { x: c.x + k.nx * m, y: c.y + k.ny * m }, k.ux, k.uy)]); }
    const e = ears(p), E = pairs(r, e), long = Math.max(0, ...E.map(k => k.len)); for (const k of E) if (k.len > long * .97) for (const f of [.38, .62]) { const d = f * k.len - k.a; add('ear' + f + vert(k), 'ear', { x: k.nx, y: k.ny }, d, 'Player’s ears 38% along the room', () => [across(r, { x: e.x + k.nx * d, y: e.y + k.ny * d }, k.ux, k.uy)], { at: 1 }); }
    const A = P.axes(p); if (p.shape !== 'grand') for (const w of P.walls(r)) {
      if (A.vx * w.nx + A.vy * w.ny < .9999) continue; const gap = (p.x - w.a.x) * w.nx + (p.y - w.a.y) * w.ny - p.d / 2; if (gap > 14 || gap < -1) continue; const t = (p.x - w.a.x) * w.ux + (p.y - w.a.y) * w.uy; if (t < 0 || t > w.len) continue;
      const into = hit(P.walls(r), { x: p.x, y: p.y }, w.nx, w.ny), deep = into ? into.t + gap + p.d / 2 : 0; if (w.len > deep * 1.02) continue;   // the rule is for the short wall
      for (const [f, s] of [[1 / 5, '1/5'], [1 / 3, '1/3'], [2 / 3, '1/3'], [4 / 5, '1/5']]) { const d = f * w.len - t, q = { x: w.a.x + w.ux * f * w.len, y: w.a.y + w.uy * f * w.len }; add('wall' + w.i + f.toFixed(2), 'wall', { x: w.ux, y: w.uy }, d, `${s} along the short wall`, () => [across(r, { x: q.x + w.nx * .01, y: q.y + w.ny * .01 }, w.nx, w.ny)]); }
    }
    if (p.shape === 'grand') for (const k of nooks(r)) {
      if (Math.abs(off(p.a, k.a)) > .6) continue; const m = P.place(p, -p.w / 2, 0), s = (m.x - k.c.x) * k.b.x + (m.y - k.c.y) * k.b.y, side = { x: -k.b.y, y: k.b.x }, gap = w => Math.min(...O.map(o => (o.x - w.a.x) * w.nx + (o.y - w.a.y) * w.ny)), q = (gap(k.u) - gap(k.v)) / ((side.x * k.u.nx + side.y * k.u.ny) - (side.x * k.v.nx + side.y * k.v.ny)); if (s < 0 || s > k.d * .5 || Math.abs(q) > 24) continue;   // q: both ends as far from their walls
      const ray = () => [k.c, { x: k.c.x + k.b.x * k.d * .5, y: k.c.y + k.b.y * k.d * .5 }]; add('nook' + k.a, 'nook', side, -q, 'Square across the corner', () => [ray()]);
      for (const [f, t] of [[1 / 5, '1/5'], [1 / 3, '1/3']]) { const z = { x: k.c.x + k.b.x * k.d * f, y: k.c.y + k.b.y * k.d * f }; add('nook' + k.a + t, 'nook', k.b, f * k.d - s, `${t} of the way from corner to corner`, () => [ray(), [{ x: z.x - side.x * 14, y: z.y - side.y * 14 }, { x: z.x + side.x * 14, y: z.y + side.y * 14 }]], { needs: 'nook' + k.a }); }
    }
    return out;
  }
  const RANK = { nook: 0, wall: 0, ear: 1, mid: 2 };
  // the lines this piano is on right now
  function on(r, p, tol = .06) { const L = all(r, p).filter(k => Math.abs(k.d) <= tol); return L.filter(k => !k.needs || L.some(q => q.id === k.needs)).sort((a, b) => RANK[a.kind] - RANK[b.kind] || (b.needs ? 1 : 0) - (a.needs ? 1 : 0)); }
  /* a gentle catch: a piano within tol inches of one line, or of two that cross, goes onto them. Never out of the room */
  function snap(r, p, tol) {
    const L = all(r, p).filter(k => Math.abs(k.d) <= tol).sort((a, b) => Math.abs(a.d) + RANK[a.kind] * tol * .15 - Math.abs(b.d) - RANK[b.kind] * tol * .15), go = (x, y) => { const q = { ...p, x: p.x + x, y: p.y + y }; return P.inside(r.p, P.outline(q)) ? q : null; };
    for (const a of L) { if (a.needs && !L.some(k => k.id === a.needs)) continue;
      const mate = a.needs ? L.filter(k => k.id === a.needs) : L; for (const b of mate) { const x = a.nx * b.ny - a.ny * b.nx; if (b === a || Math.abs(x) < .3) continue; const q = go((a.d * b.ny - b.d * a.ny) / x, (a.nx * b.d - b.nx * a.d) / x); if (q && Math.hypot(q.x - p.x, q.y - p.y) <= tol * 1.6) return q; }
      if (a.needs) continue; const q = go(a.nx * a.d, a.ny * a.d); if (q) return q; }
    return p;
  }
  /* angles worth a catch near deg from p0: straight with a wall, across a corner, or the player's ears crossing the 38% line */
  function angle(r, p0, deg, tol) {
    const c = P.middle(p0), at = d => P.turn(p0, d, c), o = P.offStraight(r, p0.a + deg); if (Math.abs(o) <= tol) return deg - o;
    if (p0.shape === 'grand') for (const k of nooks(r)) { const d = off(p0.a + deg, k.a); if (Math.abs(d) <= tol && all(r, at(deg - d)).some(q => q.kind === 'nook' && !q.needs && Math.abs(q.d) < 12)) return deg - d; }
    let best = null; for (const k of all(r, at(deg))) {
      if (k.kind !== 'ear') continue; const f = d => { const q = all(r, at(d)).find(z => z.id === k.id); return q ? q.d : NaN; }; let a = deg, b = deg + .5, fa = k.d, fb = f(b); for (let i = 0; i < 12 && Math.abs(fb) > 1e-6; i++) { const n = b - fb * (b - a) / (fb - fa || 1e-9); a = b; fa = fb; b = n; if (!(Math.abs(b - deg) < 12)) break; fb = f(b); }
      if (Math.abs(fb) < 1e-3 && Math.abs(b - deg) <= tol && (best === null || Math.abs(b - deg) < Math.abs(best - deg))) best = b;
    } return best === null ? deg : best;
  }
  return { EAR, ears, pairs, nooks, all, on, snap, angle, across };
})();
if (typeof module !== 'undefined') module.exports = Guides;

/* Copied from the doors and windows mockup (owl-builder/doors-windows-mockup/src/core.js); only the piano layer in draw() is new.
   Doors and windows on the chart: the shapes, the snapping, the numbers and the drawing. No page code in here, so node can test it.
   Lengths are inches. A wall runs from a to b; d is the distance along it, z the distance into the room (0 = the wall's inside face, -T = its outside face). */
const DW = (() => {
const T = 4.5, CEIL = 96, MINW = 12, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), GAP = 18, ROW = 15, PAD = 17, TOUCH = 27;

/* ---------- sizes as text ---------- */
const FR = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];
function parts(v) { let e = Math.round(Math.max(0, v) * 8); const ft = Math.floor(e / 96); e -= ft * 96; return { ft, in: Math.floor(e / 8), fr: e % 8 }; }
const inText = p => (p.in || !p.fr ? p.in : '') + FR[p.fr];
function fmt(v) { const p = parts(v); return (p.ft ? p.ft + '′ ' : '') + inText(p) + '″'; }

/* ---------- the 12 types ----------
   wd, up, ht: the sizes in the owner's Floor Plan Creator shots. side: -1 opens outside, 1 inside. grip: where the round 4-way handle sits.
   menu: Floor Plan Creator's own rows, in its order. short: the trimmed menu. */
const H = 78.75, BASE = ['top', 'up', 'ht'], END = ['color', 'blocks', 'tag', 'note', 'show'], S_END = ['note', 'show'];
const TYPES = [
  { k: 'door', about: 'Swings on one side.', name: 'Door', wd: 31.5, side: -1, turns: 4, grip: 'Tip of the open door', menu: [...BASE, 'split', 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: 'Your menu 2:15' },
  { k: 'window', about: 'Glass in the wall.', name: 'Window', wd: 35.5, up: 39.25, ht: 39.5, turns: 0, menu: [...BASE, 'handle', 'sillIn', 'sillD', 'sillOut', ...END], short: [...BASE, 'state', ...S_END], src: 'Your menu 2:14' },
  { k: 'opening', about: 'A gap with no door.', name: 'Opening', wd: 31.5, turns: 0, menu: [...BASE, 'arch', ...END], short: [...BASE, 'arch', ...S_END], src: '' },
  { k: 'double', about: 'Two doors that swing apart.', name: 'Double', full: 'Double door', wd: 59, side: -1, turns: 2, grip: 'Tip of one door', menu: [...BASE, 'split', 'style', 'closed3d', ...END], short: [...BASE, 'split', 'state', 'mat', ...S_END], src: 'Your shot 2:19' },
  { k: 'garage', about: 'One big door that tips up under the ceiling.', name: 'Garage', full: 'Garage door', wd: 98.5, side: 1, turns: 2, grip: 'Middle of the far dashed edge', menu: [...BASE, 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: 'Your shots 2:17 and 2:18' },
  { k: 'roller', about: 'Rolls up into a drum above the opening.', name: 'Roller', full: 'Roller door', wd: 98.5, side: 1, turns: 4, grip: 'Motor end of the drum', menu: [...BASE, 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: 'Your shots 2:20' },
  { k: 'sliding', about: 'Two panels that slide past each other.', name: 'Sliding', full: 'Sliding door', wd: 31.5, side: 1, turns: 2, grip: 'Middle of the panels', menu: [...BASE, 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: 'Your shots 2:21' },
  { k: 'barn', about: 'Hangs on a track and slides along the wall.', name: 'Barn', full: 'Barn door', wd: 31.5, side: 1, turns: 4, grip: 'Far end of the track', menu: [...BASE, 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: '' },
  { k: 'folding', about: 'Folds up to one side.', name: 'Folding', full: 'Folding door', wd: 31.5, side: -1, turns: 4, grip: 'The fold', menu: [...BASE, 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: '' },
  { k: 'dfolding', about: 'Folds up to both sides.', name: 'Double folding', full: 'Double folding door', wd: 31.5, side: -1, turns: 2, grip: 'One of the folds', menu: [...BASE, 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: '' },
  { k: 'pocket', about: 'Slides into the wall.', name: 'Pocket', full: 'Pocket door', wd: 31.5, turns: 2, grip: 'Far end of the pocket', menu: [...BASE, 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: '' },
  { k: 'dpocket', about: 'Two halves that slide into the wall.', name: 'Double pocket', full: 'Double pocket door', wd: 31.5, turns: 0, menu: [...BASE, 'style', 'closed3d', ...END], short: [...BASE, 'state', 'mat', ...S_END], src: '', guess: 1 },
];
const type = k => TYPES.find(t => t.k === k), title = o => type(o.k).full || type(o.k).name;
let serial = 0;
function make(k, more) {
  const t = type(k);
  return { id: 'o' + (++serial), k, w: 0, pos: 0, wd: t.wd, up: t.up || 0, ht: t.ht || H, end: 0, side: t.side || 1, split: 50, style: 'Solid door', closed3d: false, handle: 'Right', sillIn: '0', sillD: 6, sillOut: true, arch: false,
    color: '0', blocks: false, tag: '', note: '', noteOn: false, show: false, state: k === 'opening' ? 'Open' : 'Closed', mat: k === 'window' ? 'Glass' : 'Solid', lockP: false, lockS: false, ...more };
}
const seen = n => { serial = Math.max(serial, n); };

/* ---------- the room ---------- */
const ROOMS = { square: [[0, 0], [157.5, 0], [157.5, 143.25], [0, 143.25]], odd: [[0, 0], [110, 0], [157.5, 48], [157.5, 143.25], [60, 143.25], [60, 119], [0, 119]] };
function walls(name) {
  const p = typeof name === 'string' ? ROOMS[name] : name;
  return p.map(([x, y], i) => { const [X, Y] = p[(i + 1) % p.length], len = Math.hypot(X - x, Y - y), ux = (X - x) / len, uy = (Y - y) / len; return { i, a: { x, y }, b: { x: X, y: Y }, len, ux, uy, nx: -uy, ny: ux, odd: Math.min(Math.abs(ux), Math.abs(uy)) > .01 }; });
}
const at = (w, d, z) => ({ x: w.a.x + w.ux * d + w.nx * z, y: w.a.y + w.uy * d + w.ny * z });
function outer(W, i) { const a = W[(i + W.length - 1) % W.length], b = W[i], k = T / (1 + a.nx * b.nx + a.ny * b.ny); return { x: b.a.x - (a.nx + b.nx) * k, y: b.a.y - (a.ny + b.ny) * k }; }
const area = W => Math.abs(W.reduce((s, w) => s + w.a.x * w.b.y - w.b.x * w.a.y, 0)) / 288;

/* ---------- free wall, and where a piece goes ---------- */
const onWall = (ops, w, not) => ops.filter(o => o.w === w && o.id !== not).sort((a, b) => a.pos - b.pos);
function spans(W, ops, w, not) { const out = []; let from = 0; for (const o of onWall(ops, w, not)) { if (o.pos - from > .01) out.push([from, o.pos]); from = Math.max(from, o.pos + o.wd); } if (W[w].len - from > .01) out.push([from, W[w].len]); return out; }
const spanOf = (W, ops, o) => spans(W, ops, o.w, o.id).find(([a, b]) => o.pos >= a - .02 && o.pos + o.wd <= b + .02) || [o.pos, o.pos + o.wd];
/* The nearest wall takes the piece, from wherever the finger is, as in Floor Plan Creator. A piece that is too wide for the gap under the finger
   is made narrower there, unless it fits within 24 inches of the finger. */
function land(W, ops, o, p, want, grab, stay, fixed) {
  let best = null;
  for (const w of W) {
    const free = spans(W, ops, w.i, o.id).filter(([a, b]) => b - a >= (fixed ? want - .01 : MINW)); if (!free.length) continue;
    const d = (p.x - w.a.x) * w.ux + (p.y - w.a.y) * w.uy, q = at(w, clamp(d, 0, w.len), 0), far = Math.hypot(p.x - q.x, p.y - q.y) - (stay && stay.w === w.i ? stay.less : 0);
    if (!best || far < best.far) best = { far, w, d, free };
  }
  if (!best) return null; const { w, d, free } = best; let pick = null;
  for (const s of free) { const c = Math.max(0, s[0] - d, d - s[1]) + (s[1] - s[0] < want - .01 ? 24 : 0); if (!pick || c < pick.c) pick = { c, s }; }
  const [a, b] = pick.s, wd = Math.min(want, b - a); return { w: w.i, wd, a, b, pos: clamp(d - grab * wd, a, b - wd), less: wd < want - .01 };
}
/* What a piece catches on. Only a middle or an edge that lines up draws the dashed line (the owner's shots 2:19 and 2:20: a line; 2:21: equal gaps, no line). */
function targets(W, ops, w, wd, id, a, b) {
  const L = W[w].len, m = L / 2, out = [{ pos: m - wd / 2, line: m, say: 'Middle of the wall' }, { pos: m, line: m, say: 'Edge on the middle' }, { pos: m - wd, line: m, say: 'Edge on the middle' }, { pos: a, say: a < .01 ? 'Against the corner' : 'Against the next one' }, { pos: b - wd, say: b > L - .01 ? 'Against the corner' : 'Against the next one' }];
  if (a > .01 || b < L - .01) out.push({ pos: (a + b - wd) / 2, say: 'Same gap on both sides' });
  for (const o of ops) { if (o.id === id || o.w === w) continue; const q = W[o.w]; if (Math.abs(q.ux * W[w].ux + q.uy * W[w].uy) < .999) continue; const to = d => { const p = at(q, d, 0); return (p.x - W[w].a.x) * W[w].ux + (p.y - W[w].a.y) * W[w].uy; }, e = [to(o.pos), to(o.pos + o.wd)].sort((x, y) => x - y), n = 'In line with the ' + title(o).toLowerCase(); out.push({ pos: (e[0] + e[1]) / 2 - wd / 2, line: (e[0] + e[1]) / 2, say: n }, { pos: e[0], line: e[0], say: n }, { pos: e[1] - wd, line: e[1], say: n }); }
  return out.filter(t => t.pos >= a - .01 && t.pos <= b - wd + .01);
}
const near = (list, v, px, s, last) => { let best = null; for (const t of list) { const d = Math.abs(t.pos - v) * s - (t.line !== undefined ? 1 : 0), key = t.say + (t.line ?? ''); if (d <= (key === last ? px + 3 : px) && (!best || d < best.d)) best = { ...t, d, key }; } return best; };
const step = (v, s) => { const k = s >= 3 ? 4 : 2; return Math.round(v * k) / k; };
function slide(W, ops, o, p, want, grab, s, last, fixed) {   // the whole piece, new or picked, under a finger at p
  const g = land(W, ops, o, p, want, grab, { w: o.w, less: last ? 12 / s : 0 }, fixed); if (!g) return null;
  const hit = near(targets(W, ops, g.w, g.wd, o.id, g.a, g.b), g.pos, 7, s, last && last.key), L = W[g.w].len;
  let pos = hit ? hit.pos : g.pos; if (!hit) { pos = pos + g.wd / 2 < L / 2 ? step(pos, s) : L - g.wd - step(L - g.wd - pos, s); pos = clamp(pos, g.a, g.b - g.wd); }
  return { o: { ...o, w: g.w, wd: g.wd, pos }, hit, less: g.less };
}
function pull(W, ops, o, end, d, s, last) {   // one end of a picked piece: end 0 is its start
  const [a, b] = spanOf(W, ops, o), fix = end ? o.pos : o.pos + o.wd, L = W[o.w].len, list = [{ pos: L / 2, line: L / 2, say: 'Edge on the middle' }, { pos: end ? b : a, say: 'Against the ' + ((end ? b > L - .01 : a < .01) ? 'corner' : 'next one') }];
  for (const q of ops) if (q.id !== o.id && q.wd >= MINW) list.push({ pos: end ? fix + q.wd : fix - q.wd, say: 'Same width as the ' + title(q).toLowerCase() });
  const lo = end ? fix + MINW : a, hi = end ? b : fix - MINW, hit = near(list.filter(t => t.pos >= lo - .01 && t.pos <= hi + .01), d, 7, s, last && last.key); let e = hit ? hit.pos : end ? fix + step(d - fix, s) : fix - step(fix - d, s); e = clamp(e, Math.min(lo, hi), Math.max(lo, hi));
  return { o: { ...o, pos: end ? fix : e, wd: Math.abs(e - fix) }, hit };
}
/* which way it opens, from where the round handle is held */
function turnTo(o, d, z) { const t = type(o.k), side = z > -T / 2 ? 1 : -1, end = d > o.pos + o.wd / 2 ? 1 : 0; if (!t.turns) return o; if (o.k === 'pocket') return { ...o, end: end ? 0 : 1 }; if (o.k === 'barn') return { ...o, side, end: end ? 0 : 1 }; return t.turns === 4 ? { ...o, side, end } : { ...o, side }; }
function turnNext(o) { const t = type(o.k); if (!t.turns) return o; if (o.k === 'pocket') return { ...o, end: 1 - o.end }; if (t.turns === 2) return { ...o, side: -o.side }; return o.end ? { ...o, end: 0, side: -o.side } : { ...o, end: 1 }; }
/* barn and pocket doors need wall beside them */
function room4(W, ops, o) {
  const [a, b] = spanOf(W, ops, o), left = o.pos - a, right = b - o.pos - o.wd;
  if (o.k === 'dpocket') { const have = Math.min(left, right); return have < o.wd / 2 - .1 ? { need: o.wd / 2, have, both: 1 } : null; }
  if (o.k !== 'barn' && o.k !== 'pocket') return null; const have = o.end ? left : right; return have < o.wd - .1 ? { need: o.wd, have } : null;
}
function setWidth(W, ops, o, v) {
  const [a, b] = spanOf(W, ops, o); if (v < MINW) return { err: 'At least ' + fmt(MINW) + '.' }; if (v > b - a + .01) return { err: 'Only ' + fmt(b - a) + ' fits here.' };
  const c = o.k === 'door' ? (o.end ? o.pos + o.wd - v : o.pos) : o.pos + (o.wd - v) / 2; return { o: { ...o, wd: v, pos: clamp(c, a, b - v) } };
}
function setUp(o, f, v) {   // bottom and top are measured from the floor; the height is what is between them
  let { up, ht } = o; if (f === 'ht') ht = v; else if (f === 'up') { ht = up + ht - v; up = v; } else ht = v - up;
  if (up + ht > CEIL + .01) return { err: 'The ceiling is ' + fmt(CEIL) + '.' }; if (ht < 6) return { err: f === 'ht' ? 'At least 6″.' : 'Top and bottom would cross.' }; return { o: { ...o, up, ht } };
}

/* ---------- drawing ---------- */
const N = v => +v.toFixed(2), P = p => N(p.x) + ' ' + N(p.y), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const path = (pts, close) => 'M' + pts.map(P).join('L') + (close ? 'Z' : '');
/* the plan symbol of a piece, as lines in wall terms: [d, z] pairs. k = inches per pixel, so thin parts keep a size you can see. */
function symbol(o, t, k) {
  const a = o.pos, b = a + o.wd, L = o.wd, S = o.side, out = [], line = (c, ...q) => out.push([c, q]), box = (c, d0, d1, z0, z1) => out.push([c + ' shut', [[d0, z0], [d1, z0], [d1, z1], [d0, z1]]]), face = S > 0 ? 0 : -t, thin = Math.max(1.6, 2.6 * k);
  const leaf = (h, r, dir) => { const tip = [h, face + S * r], arc = []; for (let i = 0; i <= 24; i++) { const q = i / 24 * Math.PI / 2; arc.push([h + dir * r * Math.cos(q), face + S * r * Math.sin(q)]); } out.push(['fan shut', [[h, face], ...arc]]); out.push(['arc', arc]); if (o.style === 'French door' || o.mat === 'Glass') box('panel', h, h + dir * thin * 1.25, face, face + S * r); else line('leaf', [h, face], tip); };
  const jamb = () => { line('jamb', [a, 0], [a, -t]); line('jamb', [b, 0], [b, -t]); };
  switch (o.k) {
    case 'door': jamb(); o.end ? leaf(b, L, -1) : leaf(a, L, 1); break;
    case 'double': { jamb(); const r = L * o.split / 100; leaf(a, r, 1); leaf(b, L - r, -1); break; }
    case 'window': box('glass', a, b, 0, -t); line('mid', [a, -t / 2], [b, -t / 2]); break;
    case 'opening': jamb(); line('mid', [a, 0], [b, 0]); line('mid', [a, -t], [b, -t]); break;
    case 'garage': { jamb(); const z0 = -t / 2, z1 = z0 + S * o.ht; out.push(['dash shut', [[a, z0], [b, z0], [b, z1], [a, z1]]]); line('dash', [a, z0], [b, z1]); line('dash', [b, z0], [a, z1]); break; }
    case 'roller': { jamb(); const z0 = face + S * Math.max(1, 2 * k), z1 = face + S * Math.max(4.5, 7 * k), m = Math.max(3, 5 * k), e = Math.max(2, 3 * k); line('dash', [a, -t / 2], [b, -t / 2]); box('panel', a, b, z0, z1); o.end ? box('solid', b - m, b, z0 - S * e * .5, z1 + S * e) : box('solid', a, a + m, z0 - S * e * .5, z1 + S * e); break; }
    case 'sliding': { jamb(); const u = Math.max(.9, 1.5 * k), c = [-t * .28, -t * .72], in0 = S > 0 ? 1 : 0; box('panel', a, a + L * .56, c[in0] - u, c[in0] + u); box('panel', b - L * .56, b, c[1 - in0] - u, c[1 - in0] + u); break; }
    case 'barn': { jamb(); const z0 = face + S * Math.max(.6, 1.4 * k), z1 = z0 + S * Math.max(2.2, 4 * k), d0 = o.end ? a - L : b, d1 = o.end ? a : b + L, e = Math.max(1, 1.5 * k); line('mid', [o.end ? a - L - e : a - e, z0], [o.end ? b + e : b + L + e, z0]); box('panel', d0, d1, z0 + S * e, z1 + S * e); break; }
    case 'folding': { jamb(); const f = q => o.end ? b - q * L : a + q * L, z = face + S * L * .24; line('leaf', [f(.02), face], [f(.34), z], [f(.66), face]); break; }
    case 'dfolding': { jamb(); const z = face + S * L * .19; line('leaf', [a + L * .02, face], [a + L * .2, z], [a + L * .38, face]); line('leaf', [b - L * .02, face], [b - L * .2, z], [b - L * .38, face]); break; }
    case 'pocket': case 'dpocket': {
      jamb(); const c = -t / 2, h = Math.max(t * .3, 3 * k), u = Math.max(.7, 1.3 * k), one = (e, r) => { const s = e ? -1 : 1, q = e ? a : b; box('slot', q, q + s * r, c - h, c + h); box('panel', q - s * r / 2, q + s * r / 2, c - u, c + u); };
      if (o.k === 'pocket') one(o.end, L); else { one(0, L / 2); one(1, L / 2); } break;
    }
  }
  return out;
}
/* where the round handle belongs on the symbol, before it steps clear of the other handles */
function gripSpot(o, t) {
  const a = o.pos, b = a + o.wd, L = o.wd, S = o.side, face = S > 0 ? 0 : -t, e = o.end ? b : a;
  return { door: [e, face + S * L], double: [a, face + S * L * o.split / 100], garage: [(a + b) / 2, -t / 2 + S * o.ht], roller: [e, face + S * 3], sliding: [(a + b) / 2, 0], barn: [o.end ? a - L : b + L, face + S * 2], folding: [o.end ? b - L * .34 : a + L * .34, face + S * L * .24], dfolding: [a + L * .2, face + S * L * .19], pocket: [o.end ? a - L : b + L, -t / 2] }[o.k] || null;
}
function pads(W, o, cam, f, block) {   // block: the size box, which no handle may lie under   // in pixels; the two ends first, then the round one
  const w = W[o.w], s = cam.s, px = (d, z) => sc(cam, at(w, d, z)), mid = -T / 2, half = o.wd / 2, c = o.pos + half, apart = Math.max(half, 36 / s), e = [0, 1].map(i => ({ t: 'end', i, d: c + (i ? apart : -apart), z: mid })), g = gripSpot(o, T), out = [];
  for (const p of e) out.push({ ...p, ...px(p.d, p.z), dir: Math.atan2(w.uy, w.ux) });
  if (g) {
    let [d, z] = g; const S = z >= -T / 2 - .01 ? 1 : -1, clear = S > 0 ? (GAP + ROW + (Math.abs(d - c) * s < 30 ? 38 : 22)) / s : T + 26 / s, tooNear = () => out.some(p => Math.hypot(p.d - d, p.z - z) * s < 43); if (o.k !== 'pocket' || Math.abs(d - (o.end ? out[0].d : out[1].d)) * s < 43) { if (o.k === 'pocket' || S > 0) z = Math.max(z, clear); let n = 0; while (tooNear() && n++ < 200) z += S / s; if (S < 0 && tooNear()) z = -T - 44 / s; }
    const g0 = px(g[0], g[1]), keep = q => { if (!f) return q; const k = { x: clamp(q.x, f.x0 + PAD + 2, f.x1 - PAD - 2), y: clamp(q.y, f.y0 + PAD + 2, f.y1 - PAD - 2) }; if (block && k.x < block.x1 + PAD + 2 && k.y < block.y1 + PAD + 2) k.y = block.y1 + PAD + 2; return k; }, m = px(c, mid), seen = !f || m.x > f.x0 && m.x < f.x1 && m.y > f.y0 && m.y < f.y1; let q = px(d, z);
    if (seen) for (const [u, v] of [[d, z], [c, z], [c, S > 0 ? 71 / s : -T - 44 / s], [c, 71 / s], [c + 48 / s, 71 / s]]) { q = keep(px(u, v)); if (out.every(p => Math.hypot(p.x - q.x, p.y - q.y) > 42)) break; }
    out.push({ t: 'grip', d, z, ...q, tie: Math.hypot(q.x - g0.x, q.y - g0.y) > 5 ? g0 : null });
  }
  return out;
}
const sc = (c, p) => ({ x: c.ox + (p.x - c.px) * c.s, y: c.oy + (p.y - c.py) * c.s });
const back = (c, x, y) => ({ x: (x - c.ox) / c.s + c.px, y: (y - c.oy) / c.s + c.py });
function fit(W, f, m = 48) { const O = W.map((w, i) => outer(W, i)), xs = O.map(p => p.x), ys = O.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = clamp(Math.min((f.x1 - f.x0 - 2 * m) / (x1 - x0), (f.y1 - f.y0 - 2 * m) / (y1 - y0)), .4, 5); return { s, px: (x0 + x1) / 2, py: (y0 + y1) / 2, ox: (f.x0 + f.x1) / 2, oy: (f.y0 + f.y1) / 2 }; }
const upright = (ux, uy) => { let d = Math.atan2(uy, ux) * 180 / Math.PI; if (d > 90.5) d -= 180; if (d < -89.5) d += 180; return N(d); };

/* how deep two turned boxes cross (0 = they don't) */
// does the thin line from a label to its door or window run over a piano
function crosses(Q, a, b) { for (let i = 1; i < 40; i++) if (inside(Q.map(([x, y]) => ({ x, y })), a.x + (b.x - a.x) * i / 40, a.y + (b.y - a.y) * i / 40)) return true; return false; }
function sat(A, B) { let m = 1e9; for (const Q of [A, B]) for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ax = (q[1] - p[1]) / l, ay = (p[0] - q[0]) / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const z of A) { const d = z[0] * ax + z[1] * ay; a0 = Math.min(a0, d); a1 = Math.max(a1, d); } for (const z of B) { const d = z[0] * ax + z[1] * ay; b0 = Math.min(b0, d); b1 = Math.max(b1, d); } const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= .5) return 0; m = Math.min(m, o); } return m; }
const boxQ = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const quad = (e, x, y) => { const a = (e.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = e.w / 2, h = e.h / 2; return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); };
const LOOK = { len: [11, 700, 6, 15], short: [9, 600, 6, 13], big: [13, 700, 12, 22], ang: [10, 700, 6, 15], area: [11, 700, 6, 16], note: [11, 500, 8, 15], name: [10, 600, 8, 14] };

/* Owner, Dec 28: a door that swings outward is only a very faint area under the numbers, with no swing line, until it is held or picked. */
const swingsOut = o => o.side < 0 && (o.k === 'door' || o.k === 'double');
/* The whole chart as SVG.
   v: { W: walls, ops, cam, w, h, free, sel, held, others, measure, still }
   held: { mode: new | move | end | grip, id, hit, end, x, y } while a finger is down on a piece; others: stay | hide */
function draw(v) {
  const { W, ops, cam, sel, held } = v, s = cam.s, S = p => sc(cam, p), k = 1 / s, out = [], L = [], solid = [], active = held ? held.id : sel, act = ops.find(o => o.id === active), grab = !!held && (held.mode === 'end' || held.mode === 'grip'), lit = !!act && (!held || grab), hide = v.plain || v.others === 'hide' && !!act;
  const ln = (c, a, b) => `<path class="${c}" d="M${P(a)}L${P(b)}"/>`, label = (cls, text, x, y, more) => { const f = LOOK[cls], e = { cls, text, x, y, w: Math.ceil(v.measure(text, f[0], f[1])) + f[2], h: f[3], rot: 0, ox: 0, oy: 0, pri: 3, ...more }; if (e.lines) e.h = 13 * e.lines.length + 4; L.push(e); return e; };
  out.push(`<path class="floor" d="${path(W.map(w => S(w.a)), 1)}"/>`);
  for (const w of W) out.push(`<path class="wall" d="${path([w.a, w.b, outer(W, (w.i + 1) % W.length), outer(W, w.i)].map(S), 1)}"/>`);
  const quiet = held ? ' quiet' : ''; let gaps = '';
  for (const o of ops) { const w = W[o.w], q = (d, z) => S(at(w, d, z)); gaps += `<path class="gap" d="${path([q(o.pos, .8 * k), q(o.pos + o.wd, .8 * k), q(o.pos + o.wd, -T - .8 * k), q(o.pos, -T - .8 * k)], 1)}"/>`; }
  out.push(gaps); const airy = [];   // the faint areas: drawn over the lines and over each outside number's backing, under every number, so no backing cuts a hole in them
  for (const w of W) { const cut = onWall(ops, w.i); let from = 0; for (const o of [...cut, { pos: w.len, wd: 0 }]) { if (o.pos - from > .01) out.push(ln('edge' + quiet, S(at(w, from, 0)), S(at(w, o.pos, 0)))); from = o.pos + o.wd; } if (w.len * s > 30 && !cut.some(o => o.pos - 2 <= w.len / 2 && o.pos + o.wd + 2 >= w.len / 2) && !hide) { const a = S(at(w, w.len / 2, 0)), b = { x: a.x + w.nx * 5, y: a.y + w.ny * 5 }; out.push(ln('half' + quiet, a, b)); solid.push(boxQ(Math.min(a.x, b.x) - 1.5, Math.min(a.y, b.y) - 1.5, Math.max(a.x, b.x) + 1.5, Math.max(a.y, b.y) + 1.5)); } }
  for (const o of ops) { const w = W[o.w], short = room4(W, ops, o), c = (lit && o === act ? ' on' : '') + (short ? ' tight' : ''), faint = swingsOut(o) && o !== act ? ' faint' : ''; for (const [cls, q] of symbol(o, T, k)) { if (faint && cls === 'arc') continue; const shut = / shut/.test(cls); (faint && /fan/.test(cls) ? airy : out).push(`<path class="s-${cls.replace(' shut', '')}${c}${/fan|leaf|panel/.test(cls) ? faint : ''}" d="${path(q.map(([d, z]) => S(at(w, d, z))), shut)}"/>`); } }

  if (v.layer) out.push(v.layer); for (const q of v.more || []) solid.push(q);   // pianos stand on the floor, under every number
  /* handles: none while a new or a moving piece is held; while one handle is held, only that one */
  let hp = act && !v.bare ? pads(W, act, cam, v.free, v.block) : [];
  if (held) hp = held.mode === 'end' ? hp.filter(p => p.t === 'end' && p.i === held.end) : held.mode === 'grip' ? hp.filter(p => p.t === 'grip').map(p => ({ ...p, x: held.x ?? p.x, y: held.y ?? p.y, tie: null })) : [];
  if (act && (act.lockS || act.lockP)) hp = hp.map(p => (p.t === 'end' ? act.lockS : act.lockP) ? { ...p, shut: 1 } : p);
  for (const p of hp) solid.push(boxQ(p.x - PAD - 1, p.y - PAD - 1, p.x + PAD + 1, p.y + PAD + 1));

  if (v.block) solid.push(boxQ(v.block.x0, v.block.y0, v.block.x1 + 3, v.block.y1 + 3));

  /* outside: thickness, inside length, thickness on every side, split at each corner that faces it */
  const chain = [], ext = [], dots = [], par = [], ticks = [], arcs = [], parQ = [];
  if (!hide) {
    const O = W.map((w, i) => outer(W, i)), x0 = Math.min(...O.map(q => q.x)), x1 = Math.max(...O.map(q => q.x)), y0 = Math.min(...O.map(q => q.y)), y1 = Math.max(...O.map(q => q.y)), have = new Set();
    for (const [side, faces] of [['T', w => w.ny > .01], ['B', w => w.ny < -.01], ['L', w => w.nx > .01], ['R', w => w.nx < -.01]]) {
      const hz = side === 'T' || side === 'B', A = hz ? 'x' : 'y', sg = side === 'T' || side === 'L' ? -1 : 1, fixed = { T: y0, B: y1, L: x0, R: x1 }[side], u = [];
      for (const q of [hz ? x0 : y0, hz ? x1 : y1, ...W.filter(faces).flatMap(w => [w.a[A], w.b[A]])].sort((a, b) => a - b)) if (!u.length || q - u[u.length - 1] > .05) u.push(q);
      const edge = (q, d) => { const p = S(hz ? { x: q, y: fixed } : { x: fixed, y: q }); return hz ? { x: p.x, y: p.y + sg * d } : { x: p.x + sg * d, y: p.y }; };
      chain.push([edge(u[0], GAP), edge(u[u.length - 1], GAP)]); for (const q of [u[0], u[u.length - 1]]) ext.push([edge(q, 4), edge(q, GAP + 3)]); for (const q of u) dots.push(edge(q, GAP));
      const taken = [];
      for (let j = 0; j + 1 < u.length; j++) {
        const len = u[j + 1] - u[j], wall = W.find(w => faces(w) && !w.odd && Math.abs(Math.min(w.a[A], w.b[A]) - u[j]) < .06 && Math.abs(Math.max(w.a[A], w.b[A]) - u[j + 1]) < .06), th = !wall && len < 12, cls = wall ? 'len' : 'short', text = fmt(len), wide = Math.ceil(v.measure(text, LOOK[cls][0], LOOK[cls][1])) + 10, m = (u[j] + u[j + 1]) / 2, mp = S(hz ? { x: m, y: 0 } : { x: 0, y: m })[A], lo = mp - wide / 2, hi = mp + wide / 2; if (wall) have.add(wall.i);
        let row = len * s >= wide ? 0 : 1; while (taken.some(q => q.row === row && q.lo < hi && lo < q.hi)) row++; taken.push({ row, lo, hi }); const p = edge(m, GAP + row * ROW); label(cls, text, p.x, p.y, { rot: hz ? 0 : side === 'L' ? -90 : 90, ox: hz ? 0 : sg, oy: hz ? sg : 0, anchor: edge(m, GAP), pri: 2 + row, out: 1, th, slack: row ? 0 : (len * s - wide) / 2 });
      }
    }
    for (const w of W) if (w.odd) { const o = T * s + GAP, a = S(w.a), b = S(w.b), A = { x: a.x - w.nx * o, y: a.y - w.ny * o }, B = { x: b.x - w.nx * o, y: b.y - w.ny * o }; par.push([A, B]); for (const q of [A, B]) ticks.push([{ x: q.x - w.nx * 5, y: q.y - w.ny * 5 }, { x: q.x + w.nx * 5, y: q.y + w.ny * 5 }]); parQ.push([[A.x + w.nx * 1.5, A.y + w.ny * 1.5], [B.x + w.nx * 1.5, B.y + w.ny * 1.5], [B.x - w.nx * 1.5, B.y - w.ny * 1.5], [A.x - w.nx * 1.5, A.y - w.ny * 1.5]]); label('len', fmt(w.len), (A.x + B.x) / 2, (A.y + B.y) / 2, { rot: upright(w.ux, w.uy), ox: -w.nx, oy: -w.ny, pri: 2.5, out: 1, own: parQ.length - 1, anchor: { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 } }); }
    W.forEach((w, i) => { const q = W[(i + W.length - 1) % W.length], dot = -(q.ux * w.ux + q.uy * w.uy); if (Math.abs(dot) < .01) return; const deg = Math.acos(clamp(dot, -1, 1)) * 180 / Math.PI, bx = w.ux - q.ux, by = w.uy - q.uy, l = Math.hypot(bx, by), c = S(w.a); arcs.push([c, Math.atan2(w.uy, w.ux), Math.atan2(-q.uy, -q.ux)]); label('ang', Math.round(deg * 10) / 10 + '°', c.x + bx / l * 40, c.y + by / l * 40, { ox: bx / l, oy: by / l, pri: 1.5, anchor: c }); });
  }
  /* inside: the gaps and widths along a wall. On the wall of the held or picked piece, and on a wall whose piece has Show measurement ticked */
  const on = new Set(ops.filter(o => o.show && !hide).map(o => o.w)); if (act && !v.plain) on.add(act.w);   // plain: no numbers at all, for the small pictures
  for (const i of on) {
    const w = W[i], list = onWall(ops, i), mine = act && act.w === i, only = hide && !held, u = [0]; for (const o of list) u.push(o.pos, o.pos + o.wd); u.push(w.len); const p = (d, z) => { const q = S(at(w, d, 0)); return { x: q.x + w.nx * z, y: q.y + w.ny * z }; }, taken = [], from = only ? act.pos : 0, to = only ? act.pos + act.wd : w.len;
    chain.push([p(from, GAP), p(to, GAP)]); const rot = upright(w.ux, w.uy);
    for (let j = 0; j < u.length; j++) { if (u[j] < from - .01 || u[j] > to + .01) continue; dots.push(p(u[j], GAP)); ext.push([p(u[j], 2), p(u[j], GAP + 3)]); }
    for (let j = 0; j + 1 < u.length; j++) {
      const len = u[j + 1] - u[j]; if (len < .1 || u[j] < from - .01 || u[j + 1] > to + .01) continue; const o = j % 2 ? list[(j - 1) / 2] : null, me = mine && o === act, cls = me && lit ? 'big' : 'len', text = fmt(len), wide = Math.ceil(v.measure(text, LOOK[cls][0], LOOK[cls][1])) + LOOK[cls][2] + 4, m = (u[j] + u[j + 1]) / 2, mid = m * s, lo = mid - wide / 2, hi = mid + wide / 2;
      let row = len * s >= wide ? 0 : 1; while (taken.some(q => q.row === row && q.lo < hi && lo < q.hi)) row++; taken.push({ row, lo, hi }); const q = p(m, GAP + row * ROW + (me && lit && row ? 4 : 0)); label(cls, text, q.x, q.y, { rot, ox: w.nx, oy: w.ny, pri: me ? 0 : 1 + row * .1, in: 1, anchor: p(m, GAP), me: me ? 1 : 0, slack: row ? 0 : (len * s - wide) / 2 });
    }
  }
  /* names: always on the piece under your finger; on every piece when Names is on. A picked piece has its name in the box instead */
  for (const o of ops) if (v.plain) break; else if (held ? o === act || v.names && !hide : v.names && !hide && !(lit && o === act)) { const w = W[o.w], c = S(at(w, o.pos + o.wd / 2, 0)), d = o.k === 'roller' || o.k === 'barn' ? o.side > 0 ? 9 : 0 : 0, z = (on.has(o.w) ? GAP + 15 : 11) + d; label('name', title(o), c.x + w.nx * z, c.y + w.ny * z, { rot: upright(w.ux, w.uy), ox: w.nx, oy: w.ny, pri: 5.5, in: 1, anchor: { x: c.x + w.nx * 3, y: c.y + w.ny * 3 } }); }
  /* notes that are switched on for the chart */
  for (const o of ops) if (o.note && o.noteOn && !hide) { const w = W[o.w], c = S(at(w, o.pos + o.wd / 2, 0)), lines = wrap(o.note, 20), wide = Math.max(...lines.map(t => v.measure(t, 11, 500))), deep = (Math.abs(w.ny) * (13 * lines.length + 4) + Math.abs(w.nx) * (wide + 8)) / 2 + (on.has(o.w) ? GAP + 12 : 8); label('note', lines[0], c.x + w.nx * deep, c.y + w.ny * deep, { lines, w: Math.ceil(wide) + 8, h: 13 * lines.length + 4, ox: w.nx, oy: w.ny, pri: 5, in: 1, id: o.id, anchor: { x: c.x + w.nx * 3, y: c.y + w.ny * 3 } }); }
  for (const q of dots) solid.push(boxQ(q.x - 3.5, q.y - 3.5, q.x + 3.5, q.y + 3.5));

  /* every number takes the nearest free spot: outward row by row, or along its line */
  const f = v.free, put = [], leads = [], swings = ops.filter(o => o.side < 0 && /door|double|folding/.test(o.k)).flatMap(o => { const w = W[o.w], deep = o.k === 'door' ? o.wd : o.k === 'double' ? o.wd * Math.max(o.split, 100 - o.split) / 100 : o.wd * .24, q = (d, z) => { const p = S(at(w, d, z)); return [p.x, p.y]; }; if (swingsOut(o) && o !== act) return (o.k === 'double' ? [[o.pos, o.wd * o.split / 100], [o.pos + o.wd, o.wd * (1 - o.split / 100)]] : [[o.end ? o.pos + o.wd : o.pos, o.wd]]).map(([d, r]) => [q(d - 2.5 * k, -T), q(d + 2.5 * k, -T), q(d + 2.5 * k, -T - r), q(d - 2.5 * k, -T - r)]); return [[q(o.pos, -T), q(o.pos + o.wd, -T), q(o.pos + o.wd, -T - deep), q(o.pos, -T - deep)]]; });   // an outside number slides off an open door where its line leaves room
  for (const e of L.sort((a, b) => a.pri - b.pri)) {
    const sn = Math.abs(Math.sin(e.rot * Math.PI / 180)), cs = Math.abs(Math.cos(e.rot * Math.PI / 180)), bw = e.w * cs + e.h * sn, bh = e.w * sn + e.h * cs, ax = -e.oy, ay = e.ox; let best = null;
    for (const r of [0, 1, 2, 3, 4, 5, 6, 7, 8, -1, -2, -3]) { if (best && best.ok && best.c <= Math.abs(r) * 6) break; for (const t of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 8, -8, 10, -10]) { const x = clamp(e.x + e.ox * ROW * r + ax * 12 * t, f.x0 + bw / 2 + 2, f.x1 - bw / 2 - 2), y = clamp(e.y + e.oy * ROW * r + ay * 12 * t, f.y0 + bh / 2 + 2, f.y1 - bh / 2 - 2), Q = quad(e, x, y); let hit = 0; for (const o of solid) hit += sat(Q, o); parQ.forEach((o, i) => { if (i !== e.own) hit += sat(Q, o); }); const soft = e.out && swings.some(o => sat(Q, o)) ? 13 : 0, away = v.more && v.more.length && e.cls === 'name' && (!Q.every(([a, b]) => inside(W.map(q => S(q.a)), a, b)) || Math.hypot(x - e.x, y - e.y) > 3 && v.more.some(o => crosses(o, e.anchor, { x, y }))) ? 2e3 : 0, c = (hit ? 1e4 + hit * 100 : 0) + soft + away + Math.abs(r) * 6 + Math.abs(t) * (!r && 12 * Math.abs(t) <= (e.slack || 0) ? 2 : 9); if (!best || c < best.c) best = { c, x, y, Q, ok: !hit, away }; if (!hit && !soft && !away) break; } }
    if (best.away || e.cls === 'name' && !best.ok && v.more && v.more.length) continue; const far = Math.hypot(best.x - e.x, best.y - e.y) > 3; e.bad = !best.ok; e.x0 = e.x; e.y0 = e.y; e.x = best.x; e.y = best.y; e.bw = bw; e.bh = bh; solid.push(best.Q); put.push(e);
    if (e.anchor && far && !(e.slack && Math.abs((e.x - e.x0) * e.ox + (e.y - e.y0) * e.oy) < 2)) { const dx = e.x - e.anchor.x, dy = e.y - e.anchor.y, l = Math.hypot(dx, dy); if (l > Math.max(bw, bh) / 2 + 4) { const t = Math.min(1, Math.min(Math.abs(dx) > 1e-6 ? (bw / 2 + 2) / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-6 ? (bh / 2 + 2) / Math.abs(dy) : 1e9)); leads.push([e.anchor, { x: e.x - dx * t, y: e.y - dy * t }]); } }
  }
  if (!hide && !v.noArea) {   // the area takes the clearest spot on the floor
    const text = 'AREA ' + area(W).toFixed(1) + ' ft²', w = Math.ceil(v.measure(text, 11, 700)) + 14, h = 16, xs = W.map(q => S(q.a).x), ys = W.map(q => S(q.a).y), X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys), poly = W.map(q => S(q.a)), c = { x: (X0 + X1) / 2, y: (Y0 + Y1) / 2 }, fans = act || ops.length ? ops.flatMap(o => symbol(o, T, k).filter(q => /fan|panel|solid|dash shut/.test(q[0])).map(([, q]) => { const a = q.map(([d, z]) => S(at(W[o.w], d, z))); return boxQ(Math.min(...a.map(p => p.x)), Math.min(...a.map(p => p.y)), Math.max(...a.map(p => p.x)), Math.max(...a.map(p => p.y))); })) : []; let best = null;
    for (let i = -8; i <= 8; i++) for (let j = -9; j <= 9; j++) { const x = c.x + i * (X1 - X0) / 20, y = c.y + j * (Y1 - Y0) / 20, Q = boxQ(x - w / 2, y - h / 2, x + w / 2, y + h / 2); if (!Q.every(([a, b]) => inside(poly, a, b)) || x - w / 2 < f.x0 || x + w / 2 > f.x1 || y - h / 2 < f.y0 || y + h / 2 > f.y1) continue; const hit = solid.concat(v.floor || []).reduce((n, o) => n + sat(Q, o), 0) * 10 + fans.reduce((n, o) => n + sat(Q, o), 0) + (held && held.hit && held.hit.line !== undefined && act && nearLine(W[act.w], held.hit.line, S, x, y, w, h) ? 5 : 0), cost = hit * 100 + Math.hypot(x - c.x, y - c.y); if (!best || cost < best.cost) best = { cost, x, y }; }
    if (best && best.cost < 350) put.push({ cls: 'area', text, x: best.x, y: best.y, w, h, rot: 0, in: 1 });
  }
  if (v.finger) out.push(`<g class="finger"><circle cx="${N(v.finger.x)}" cy="${N(v.finger.y)}" r="21"/><circle class="tip" cx="${N(v.finger.x)}" cy="${N(v.finger.y)}" r="12"/></g>`);
  for (const [a, b] of ext) out.push(ln('ext', a, b)); for (const [a, b] of [...chain, ...par, ...ticks]) out.push(ln('chain', a, b)); for (const [c, a0, a1] of arcs) { const p = a => ({ x: c.x + 16 * Math.cos(a), y: c.y + 16 * Math.sin(a) }), turn = ((a1 - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); out.push(`<path class="chain" d="M${P(p(a0))}A16 16 0 0 ${turn < Math.PI ? 1 : 0} ${P(p(a1))}"/>`); }
  for (const [a, b] of leads) out.push(ln('lead', a, b)); for (const q of dots) out.push(`<circle class="dot" cx="${N(q.x)}" cy="${N(q.y)}" r="2.2"/>`);
  if (held && held.hit && held.hit.line !== undefined && act) { const w = W[act.w], q = S(at(w, held.hit.line, 0)), r = 3000; out.push(`<path class="align" d="M${P({ x: q.x - w.nx * r, y: q.y - w.ny * r })}L${P({ x: q.x + w.nx * r, y: q.y + w.ny * r })}"/>`); }
  if (lit) { const w = W[act.w], e = 2.2 * k, q = (d, z) => S(at(w, d, z)); out.push(`<path class="ring" d="${path([q(act.pos - e, e), q(act.pos + act.wd + e, e), q(act.pos + act.wd + e, -T - e), q(act.pos - e, -T - e)], 1)}"/>`); }
  for (const p of hp) if (p.tie) out.push(ln('tie', p.tie, p));
  const room = W.map(w => S(w.a)), shown = v.keep ? put.filter(v.keep) : put, back = e => `<rect x="${N(e.x - e.w / 2)}" y="${N(e.y - e.h / 2)}" width="${N(e.w)}" height="${N(e.h)}" rx="${e.cls === 'big' ? 3 : 2}"/>`, turned = e => e.rot ? ` transform="rotate(${e.rot} ${N(e.x)} ${N(e.y)})"` : '';
  if (airy.length) out.push(...shown.filter(e => e.out).map(e => `<g class="back"${turned(e)}>${back(e)}</g>`), ...airy);
  for (const e of shown) { const c = `t-${e.cls}${e.in || e.cls === 'ang' && inside(room, e.x, e.y) ? ' in' : ''}`; out.push(`<g class="${c}"${turned(e)}>` + (airy.length && e.out ? '' : back(e)) + (e.lines ? e.lines.map((t, i) => `<text x="${N(e.x)}" y="${N(e.y - e.h / 2 + 12 + i * 13)}">${esc(t)}</text>`).join('') : `<text x="${N(e.x)}" y="${N(e.y + LOOK[e.cls][0] * .355)}">${esc(e.text)}</text>`) + '</g>'); }
  for (const p of hp) out.push(pad(p, grab));
  return { svg: out.join(''), labels: put, pads: hp, act };
}
const nearLine = (w, d, S, x, y, bw, bh) => { const q = S(at(w, d, 0)); return Math.abs((x - q.x) * w.ux + (y - q.y) * w.uy) < (Math.abs(w.ux) * bw + Math.abs(w.uy) * bh) / 2 + 3; };
function inside(poly, x, y) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a.y > y !== b.y > y && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
function wrap(t, n) { const out = ['']; for (const w of t.trim().split(/\s+/)) { const l = out.length - 1; if (!out[l]) out[l] = w; else if ((out[l] + ' ' + w).length <= n) out[l] += ' ' + w; else out.push(w); } return out.flatMap(l => l.match(new RegExp(`.{1,${n + 4}}`, 'g')) || ['']); }
/* a ring with arrows: 2 along the wall on an end, 4 on the round one */
function pad(p, on) {
  const arrow = d => { const c = Math.cos(d), s = Math.sin(d); return 'M' + [[13, 0], [7, 5], [7, 1.8], [2, 1.8], [2, -1.8], [7, -1.8], [7, -5]].map(([a, b]) => N(p.x + c * a - s * b) + ' ' + N(p.y + s * a + c * b)).join('L') + 'Z'; }, dirs = p.t === 'grip' ? [0, 1, 2, 3].map(i => i * Math.PI / 2) : [p.dir, p.dir + Math.PI];
  return `<g class="pad${on ? ' on' : ''}" data-pad="${p.t}${p.i ?? ''}"><circle cx="${N(p.x)}" cy="${N(p.y)}" r="${PAD}"/>` + (p.shut ? `<path class="lock" d="M${N(p.x - 5)} ${N(p.y - 1)}h10v7h-10zM${N(p.x - 3)} ${N(p.y - 1)}v-3a3 3 0 0 1 6 0v3"/>` : `<path class="arrow" d="${dirs.map(arrow).join('')}"/>`) + '</g>';
}
/* a small picture of a type for the list, drawn with the same symbols */
function icon(k) {
  const o = make(k), beside = k === 'barn' || k === 'pocket' ? 1.15 : k === 'dpocket' ? .7 : .32, left = k === 'dpocket' ? .7 : .32, L = o.wd * (1 + beside + left), size = 44, s = size / L, t = 6 / s, w = { a: { x: 0, y: 0 }, ux: 1, uy: 0, nx: 0, ny: 1 }; o.pos = o.wd * left; if (k === 'garage') o.ht = o.wd * .62;
  const q = ([d, z]) => ({ x: 4 + d * s, y: z * s }), sym = symbol({ ...o, side: k === 'window' || k === 'opening' ? 1 : 1 }, t, 1 / s * .8), ys = sym.flatMap(([, p]) => p.map(a => q(a).y)).concat([0, -6]), y0 = Math.min(...ys), y1 = Math.max(...ys), mid = (y0 + y1) / 2, wall = (a, b) => `<path class="i-wall" d="${path([[a, 0], [b, 0], [b, -t], [a, -t]].map(q), 1)}"/>`;
  return `<svg class="ico" viewBox="0 ${N(mid - 19)} 52 38" aria-hidden="true">${wall(0, o.pos)}${wall(o.pos + o.wd, L)}${sym.map(([c, p]) => `<path class="s-${c.replace(' shut', '')}" d="${path(p.map(q), / shut/.test(c))}"/>`).join('')}</svg>`;
}
/* The still for each type, at the places in the owner's own shots where they sent one (bottom wall, so pos counts from the right corner) */
const STILL = { door: { pos: 63, line: 1 }, window: { pos: 30 }, opening: { pos: 40 }, double: { pos: 19.75, line: 1 }, garage: { pos: 20 }, roller: { pos: 29.5, line: 1 }, sliding: { pos: 31.5 }, barn: { pos: 31.5 }, folding: { pos: 78.75, line: 1 }, dfolding: { pos: 40 }, pocket: { pos: 47.25, line: 1 }, dpocket: { pos: 63, line: 1 } };
function still(k, held, w, measure, others, names) {
  const W = walls('square'), o = make(k, { w: 2, pos: STILL[k].pos }), s = (w - 92) / (157.5 + 2 * T), low = o.side < 0 && type(k).grip ? (gripSpot(o, 0)[1] * -1 + T) * s + PAD + 8 : 50, h = Math.ceil(46 + (143.25 + 2 * T) * s + Math.max(50, low)), free = { x0: 0, y0: 0, x1: w, y1: h }, cam = { s, px: -T, py: -T, ox: 46, oy: 46 }, c = o.pos + o.wd / 2;
  const line = STILL[k].line ? { line: W[2].len / 2 } : null, f = sc(cam, at(W[2], c, -T - 20 / s));
  return { h, ...draw({ W, ops: [o], cam, w, h, free, sel: held ? null : o.id, held: held ? { mode: 'new', id: o.id, hit: line } : null, others, names, measure, finger: held ? f : null }) };
}
/* is the point on the piece's own drawing: the swing, the panels, the dashed square */
function onSymbol(W, o, cam, p) { const w = W[o.w], k = 1 / cam.s; return symbol(o, T, k).some(([c, q]) => / shut/.test(c) && inside(q.map(([d, z]) => sc(cam, at(w, d, z))), p.x, p.y)); }
return { T, CEIL, MINW, GAP, PAD, TOUCH, TYPES, ROOMS, STILL, type, title, make, seen, walls, at, outer, area, spans, spanOf, onWall, land, targets, slide, pull, turnTo, turnNext, room4, setWidth, setUp, fmt, parts, inText, FR, symbol, pads, sc, back, fit, draw, icon, still, onSymbol, sat, quad, esc, wrap, clamp };
})();
if (typeof module !== 'undefined') module.exports = DW;

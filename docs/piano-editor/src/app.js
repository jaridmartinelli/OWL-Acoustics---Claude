{
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], D = DW, P = Piano, { esc, fmt, type, title } = D;
const IC = { undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', edit: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', open: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.700-1.500', turn: 'M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', note: 'M5 4h14v10.500L13.500 20H5zM13.500 20v-5.500H19M8.500 8.500h7M8.500 12h4', x: 'M6 6l12 12M18 6 6 18', back: 'M8.500 6H20v12H8.500L3 12zM11.500 9.500l5 5M16.500 9.500l-5 5', find: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 1 0 0-13M15.500 15.500 21 21', down: 'm6 9 6 6 6-6', ccw: 'M4 5v5h5M4.500 10a8 8 0 1 1-.5 4', cw: 'M20 5v5h-5M19.500 10a8 8 0 1 0 .5 4', quarter: 'M5 20a15 15 0 0 1 14-13M14 3l5 4-4 5', left: 'M20 12H5m6-6-6 6 6 6', clear: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', sq: 'M4 5h16v14H4z', slant: 'M4 5h9l7 6v8H4z' };
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`, tick = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
const pen = document.createElement('canvas').getContext('2d'), known = new Map(), measure = (t, px, wt) => { const k = px + '|' + wt + '|' + t; if (!known.has(k)) { pen.font = `${wt} ${px}px Figtree,"OWL Signs",sans-serif`; known.set(k, pen.measureText(t).width); } return known.get(k); };
const NOTE = 40, low = o => title(o).toLowerCase(), stage = $('#stage'), chart = $('#chart'), list = $('#list'), box = $('#box'), keys = $('#keys'), veil = $('#veil'), hintEl = $('#hint'), bar = $('#bar');

const start = () => ({ square: [D.make('window', { w: 0, pos: 24 }), D.make('door', { w: 1, pos: 62 })], odd: [D.make('window', { w: 2, pos: 30 })] });
const none = () => ({ square: [], odd: [] });
const S = { room: 'square', sets: start(), pianos: none(), shelf: 'pianos', spot: 'under', sel: null, others: 'stay', names: true, last: {}, undo: [], redo: [] };
let cam = null, home = null, size = { w: 0, h: 0 }, g = null, T = null, M = null, noting = null, note = null, noteT = 0, shown = null;   // g: the finger's job, T: typing, M: the open menu, note: a message for the hint line
const W = () => D.walls(S.room), ops = () => S.sets[S.room], picked = () => ops().find(o => o.id === S.sel) || null;
const saved = () => S.pianos[S.room], pianos = () => g && g.live ? saved().some(p => p.id === g.live.id) ? saved().map(p => p.id === g.live.id ? g.live : p) : [...saved(), g.live] : saved(), piano = () => pianos().find(p => p.id === S.sel) || null;
const floor = () => ({ p: D.ROOMS[S.room].map(([x, y]) => ({ x, y })), o: ops().filter(o => o.side > 0 && o.k === 'door').map(o => ({ k: 'door', wall: o.w, at: o.pos, w: o.wd, hinge: o.end ? 'end' : 'start' })) });

/* ---------- changes, undo ---------- */
const pack = () => JSON.stringify([S.room, S.sets, S.pianos]);
function change(next, sel) { S.undo.push(pack()); if (S.undo.length > 100) S.undo.shift(); S.redo = []; S.sets = { ...S.sets, [S.room]: next }; if (sel !== undefined) S.sel = sel; for (const o of next) if (o.id === S.sel) S.last[o.k] = { wd: o.wd, up: o.up, ht: o.ht }; }
function changeP(next, sel) { S.undo.push(pack()); if (S.undo.length > 100) S.undo.shift(); S.redo = []; S.pianos = { ...S.pianos, [S.room]: next }; if (sel !== undefined) S.sel = sel; }
const putP = p => changeP(saved().some(q => q.id === p.id) ? saved().map(q => q.id === p.id ? p : q) : [...saved(), p], p.id);
const put = o => change(ops().map(q => q.id === o.id ? o : q));
function walk(from, to, word) { if (!from.length) return tell('Nothing to ' + word + '.'); to.push(pack()); const [room, sets, ps] = JSON.parse(from.pop()); S.room = room; S.sets = sets; S.pianos = ps; if (!picked() && !piano()) S.sel = null; noting = null; tell(''); }
function tell(t, warn) { note = t ? { t, warn } : null; clearTimeout(noteT); if (t) noteT = setTimeout(() => { note = null; hint(); }, warn ? 7000 : 4500); }

/* ---------- the picture ---------- */
const free = () => size.h < 330 ? { x0: 254, y0: -8, x1: size.w - list.offsetWidth, y1: size.h + 6 } : { x0: 0, y0: 156, x1: size.w - list.offsetWidth, y1: size.h - (S.spot === 'under' ? 76 : 54) };   // a phone on its side: the box stands beside the room
function refit() { home = D.fit(W(), free(), 50); cam = { ...home }; }
function draw() {
  if (!size.w || !cam) return; placeBar(); const f = free(), held = g && g.held ? g.held : null, all = g && g.ops ? g.ops : ops();
  shown = D.draw({ W: W(), ops: all, cam, w: size.w, h: size.h, free: { x0: 2, y0: 2, x1: f.x1 - 2, y1: size.h - 2 }, sel: S.sel, held, layer: layer(), more: keepOff(), floor: lineBoxes().concat(pianos().map(p => { const B = P.box(P.outline(p).map(px)); return [[B[0], B[1]], [B[2], B[1]], [B[2], B[3]], [B[0], B[3]]]; })), others: S.others, names: S.names, measure, block: box.hidden ? null : { x0: 0, y0: 0, x1: box.offsetLeft + box.offsetWidth, y1: box.offsetTop + box.offsetHeight } });
  chart.innerHTML = shown.svg; tuck(); $('#fit').hidden = !(Math.abs(cam.s - home.s) > .02 || Math.hypot(cam.ox - home.ox + (home.px - cam.px) * home.s, cam.oy - home.oy + (home.py - cam.py) * home.s) > 6);
}
/* ---------- pianos: how they look ---------- in inches; the picture is scaled to where it is used */
const n1 = v => +v.toFixed(2), px = q => D.sc(cam, q), pts = Q => 'M' + Q.map(q => n1(q.x) + ' ' + n1(q.y)).join('L') + 'Z', isGrand = p => p.shape === 'grand', kindOf = p => isGrand(p) ? 'grand' : 'upright', sizeText = p => isGrand(p) ? fmt(p.d) + ' long' : p.shape === 'box' ? fmt(p.h) + ' high' : fmt(p.w) + ' wide', plainP = key => ({ ...P.SIZES[key], shape: P.TYPES[P.SIZES[key].type].shape });
function topG(p) { const f = p.d / 2 - 1.5, w = p.w - 5; return `<path class="b" d="M${P.local(p).map(q => n1(q[0]) + ' ' + n1(q[1])).join('L')}Z"/><path class="kb" d="M${n1(-w / 2)} ${n1(f - 6)}h${n1(w)}v6h${n1(-w)}z"/>` + (p.shape === 'slab' ? '' : `<path class="nl" d="M${n1(-p.w / 2)} ${n1(f - 8.5)}h${n1(p.w)}"/>`); }
function sideG(p, lid) {   // standing on the floor: a grand from the side with its keys at the left, an upright from the front
  const h = p.h, w = p.w; if (isGrand(p)) { const d = p.d, leg = x => `M${n1(x)} 15h4.500l-1.200 ${n1(h - 15)}h-2.100z`; return (lid ? `<path class="nl" d="M${n1(d * .62)} 0 ${n1(d * .5)} -23"/><path class="b" d="M${n1(d * .2)} 0 ${n1(d * .3)} -32 ${n1(d * .9)} -24 ${n1(d)} 0z"/>` : '') + `<path class="fl" d="${leg(7)}${leg(d - 14)}"/><path class="nl" d="M17 15v${n1(h - 19)}h-4M21 15v${n1(h - 19)}"/><path class="b" d="M9 0H${n1(d - 1)}q1 0 1 1v13q0 1-1 1H1q-1 0-1-1V8.500q0-1 1-1h6z"/><path class="nl" d="M9 3.500H${n1(d)}"/>`; }
  const key = Math.max(9, h - 29), one = (w - 7) / 14; let black = ''; for (let i = 0; i < 14; i++) if ([1, 1, 0, 1, 1, 1, 0][i % 7]) black += `M${n1(3.5 + (i + .7) * one)} ${n1(key)}h${n1(one * .55)}v2.600h${n1(-one * .55)}z`;
  return `<path class="b" d="M1 0H${n1(w - 1)}q1 0 1 1v${n1(h - 1)}H0V1q0-1 1-1z"/><path class="nl" d="M0 3H${n1(w)}"/><path class="kb" d="M3 ${n1(key)}h${n1(w - 6)}v4.500h${n1(6 - w)}z"/><path class="fl" d="${black}"/><path class="nl" d="M0 ${n1(key + 6)}H${n1(w)}"/>`;
}
const above = (p, k) => `<svg width="${n1(p.w * k + 2)}" height="${n1(p.d * k + 2)}" aria-hidden="true"><g transform="translate(${n1(p.w * k / 2 + 1)} ${n1(p.d * k / 2 + 1)}) scale(${k})">${topG(p)}</g></svg>`;
const standing = (p, k, lid) => { const w = isGrand(p) ? p.d : p.w, up = lid ? 33 : 0; return `<svg width="${n1(w * k + 2)}" height="${n1((p.h + up) * k + 2)}" aria-hidden="true"><g transform="translate(1 ${n1(up * k + 1)}) scale(${k})">${sideG(p, lid)}</g></svg>`; };
const pic = h => `<span class="pic">${h}</span>`;
/* what each number measures, drawn on the piano that is picked: the orange line runs from where to where */
const DIMS = { pd: p => isGrand(p) ? ['Length', 'From the front of the keyboard to the tip of the tail'] : ['Depth', 'From the front of the keyboard to the back'], pw: () => ['Width', 'Across the keyboard, side to side'], ph: () => ['Height', 'From the floor to the top, lid closed'] }, KEY = { pd: 'd', pw: 'w', ph: 'h' };
function figure(p, f) {
  const W0 = 108, H0 = 80, up = f === 'ph', w = up ? isGrand(p) ? p.d : p.w : p.w, h = up ? p.h : p.d, side = f !== 'pw', k = Math.min((W0 - (side ? 30 : 12)) / w, (H0 - (side ? 10 : 24)) / h), x0 = side ? (W0 - w * k - 20) / 2 : (W0 - w * k) / 2, y0 = up ? H0 - 5 - h * k : side ? (H0 - h * k) / 2 : 4, x1 = x0 + w * k, y1 = y0 + h * k, arrow = (x, y, a) => `<path class="ma" d="M0 0-7 4V-4z" transform="translate(${n1(x)} ${n1(y)}) rotate(${a})"/>`;
  const art = up ? `<g transform="translate(${n1(x0)} ${n1(y0)}) scale(${n1(k * 1000) / 1000})">${sideG(p)}</g><path class="nl" d="M2 ${n1(y1)}H${W0 - 2}"/>` : `<g transform="translate(${n1((x0 + x1) / 2)} ${n1((y0 + y1) / 2)}) scale(${n1(k * 1000) / 1000})">${topG(p)}</g>`, X = x1 + 13, Y = y1 + 12;
  // the tail of a grand is not over its right side: the thin dashed line carries the end across
  const line = side ? `<path class="mt" d="M${n1(up ? x1 - 4 : isGrand(p) ? x0 + w * k * .34 : x1 - 3)} ${n1(y0)}H${n1(X + 4)}M${n1(x1)} ${n1(y1)}H${n1(X + 4)}"/><path class="m" d="M${n1(X)} ${n1(y0 + 6)}V${n1(y1 - 6)}"/>${arrow(X, y0, -90)}${arrow(X, y1, 90)}` : `<path class="mt" d="M${n1(x0)} ${n1(y1 - 3)}V${n1(Y + 4)}M${n1(x1)} ${n1(y1 - 3)}V${n1(Y + 4)}"/><path class="m" d="M${n1(x0 + 6)} ${n1(Y)}H${n1(x1 - 6)}"/>${arrow(x0, Y, 180)}${arrow(x1, Y, 0)}`;
  return `<svg viewBox="0 0 ${W0} ${H0}" role="img" aria-label="${DIMS[f](p)[1]}">${art}${line}</svg>`;
}
/* on the plan */
const bad = p => !P.inside(floor().p, P.outline(p)) || pianos().some(q => q.id !== p.id && P.overlap(P.outline(p), P.outline(q))), WAY = 24, inDoor = p => { const O = P.outline(p), f = floor(); return f.o.some(o => P.overlap(O, P.door(f, o))) || ops().some(o => { if (o.k === 'window') return false; const w = W()[o.w], q = (d, z) => ({ x: w.a.x + w.ux * d + w.nx * z, y: w.a.y + w.uy * d + w.ny * z }); return P.overlap(O, [q(o.pos, 0), q(o.pos + o.wd, 0), q(o.pos + o.wd, WAY), q(o.pos, WAY)]); }); };   // the door's swing, and two feet of floor to walk through any door or opening
const words = p => { const t = p.name, w = measure(t, 12, 700), k = cam.s, a = p.a * Math.PI / 180; if (isGrand(p)) {   // the clearest spot for it inside the case, on one line if that fits, else on two
    const O = P.outline(p).map(px), f0 = p.d / 2 - 9; let best = null; for (const rows of [[t], t.includes(' ') ? [t.slice(0, t.lastIndexOf(' ')), t.slice(t.lastIndexOf(' ') + 1)] : null]) { if (!rows) continue; const ww = Math.max(...rows.map(r => measure(r, 12, 700))), hw = ww / 2, hh = rows.length * 7; for (let v = -.4; v < .36; v += .04) for (let u = -.3; u <= .31; u += .06) { const m = px(P.place(p, u * p.w, v * p.d)); let room = 1e9; for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) { const q = { x: m.x + dx * hw, y: m.y + dy * hh }, z = D.back(cam, q.x, q.y), rel = (z.x - p.x) * -Math.sin(a) + (z.y - p.y) * Math.cos(a), e = P.closest(O, q.x, q.y).d * (P.inPoly(O, q.x, q.y) ? 1 : -1); room = Math.min(room, e, (f0 - rel) * k); } const cost = Math.min(room, 7) * 10 - Math.abs(v - .1) * 12 - Math.abs(u) * 6; if (!best || cost > best.cost) best = { cost, room, rows, x: m.x, y: m.y, w: ww }; } if (best.room >= 2.5) break; }
    return { rows: best.rows, x: best.x, y: best.y, rot: 0, w: best.w, in: 1 }; }
  const A = P.axes(p), rot = (() => { let d = p.a % 180; if (d > 90.5) d -= 180; if (d < -89.5) d += 180; return d; })(), m0 = px(p), spots = [1, -1].map(v => ({ x: m0.x + A.vx * v * (p.d / 2 * k + 11), y: m0.y + A.vy * v * (p.d / 2 * k + 11) })), inR = q => { const z = D.back(cam, q.x, q.y); return P.inPoly(floor().p, z.x, z.y); }, m = spots.find(inR) || spots[0], B = P.box(floor().p.map(px)), half = Math.abs(Math.cos(rot * Math.PI / 180)) * w / 2 + 5; if (B[2] - B[0] > 2 * half) m.x = D.clamp(m.x, B[0] + half, B[2] - half); return { rows: [t], x: m.x, y: m.y, rot, w, in: 0 }; };
function layer() {
  const held = g && g.live ? g.live.id : null; return linesSVG() + pianos().map(p => {
    const on = p.id === S.sel && (held !== p.id || TURNING.test(g.t)), red = bad(p), k = cam.s, f = p.d / 2 - (p.shape === 'slab' ? 1 : 2), deep = 5.9, whites = Math.round((p.keys || 88) * 52 / 88), Wk = Math.min(whites * .925, p.w - 2.5), one = Wk / whites, has = i => [1, 0, 1, 1, 0, 1, 1][i % 7], q = (u0, v0, u1, v1) => pts([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => px(P.place(p, u, v)))); let black = '';
    if (one * k >= 3) { for (let i = 0; i < whites - 1; i++) if (has(i)) black += q(-Wk / 2 + (i + 1) * one - .27, f - deep, -Wk / 2 + (i + 1) * one + .27, f - deep * .38); } else for (let i = 0; i < whites - 1;) { if (!has(i)) { i++; continue; } let j = i; while (j < whites - 1 && has(j)) j++; black += q(-Wk / 2 + (i + 1) * one - .3, f - deep, -Wk / 2 + j * one + .3, f - deep * .45); i = j; }
    const a = px(P.place(p, -p.w / 2, f - deep - 2)), b = px(P.place(p, p.w / 2, f - deep - 2)), t = words(p), c = ' ' + (red ? 'red' : on ? 'on' : held === p.id ? 'held' : '');
    return `<g data-piano="${p.id}"><path class="p-body${c}" d="${pts(P.outline(p).map(px))}"/><path class="p-keys" d="${q(-Wk / 2, f - deep, Wk / 2, f)}"/><path class="p-black" d="${black}"/>${p.shape === 'slab' ? '' : `<path class="p-line" d="M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}"/>`}${t.rows.map((r, i) => `<text class="p-name${t.in ? on && !red ? ' on' : '' : ' out'}" x="${n1(t.x)}" y="${n1(t.y + (i - (t.rows.length - 1) / 2) * 14 + 4.2)}"${t.rot ? ` transform="rotate(${n1(t.rot)} ${n1(t.x)} ${n1(t.y)})"` : ''}>${esc(r)}</text>`).join('')}</g>`; }).join('');
}
// numbers step aside for a piano's own words and body
const keepOff = () => { const sq = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; return pianos().flatMap(p => { const t = words(p), B = P.box(P.outline(p).map(px)), T0 = D.quad({ rot: t.rot, w: t.w + 6, h: 14 * t.rows.length + 2 }, t.x, t.y); return picked() ? [T0] : [sq(...B), T0]; }).concat(!bar.hidden && S.spot === 'near' ? [sq(bar.offsetLeft - 3, bar.offsetTop - 3, bar.offsetLeft + bar.offsetWidth + 3, bar.offsetTop + bar.offsetHeight + 3)] : []); };
// a number that would show only in part behind the bar or its words is left out while they are there
function tuck() { const R = ['#bar', '#say'].map(q => $(q)).filter(e => !e.hidden).map(e => e.getBoundingClientRect()); for (const t of $$('text', chart)) { const r = t.getBoundingClientRect(), hit = R.some(q => r.left < q.right + 2 && r.right > q.left - 2 && r.top < q.bottom + 1 && r.bottom > q.top - 1), g0 = t.parentElement; (g0.querySelector('rect') ? g0 : t).style.visibility = hit ? 'hidden' : ''; } }

/* ---------- turning: one bar ---------- an arrow at each end, a ruler between. All turn the piano on the spot, about the middle of its area */
const TURNING = /^(bar|slide|hold)$/;   // bar: a finger is down on it and has not said yet what it wants
function turned(p0, deg) {   // where the piano is after turning by deg from where it was when the finger landed
  return P.spin(floor(), p0, Guides.angle(floor(), p0, deg, 2.5)) || null;
}
function spinTo(deg) { const q = turned(g.p0, deg); if (q) ride(q); }
/* ---------- alignment lines ---------- very light, only while a finger moves or turns a piano, and a moment after */
const CATCH = 6; let glow = null, glowT = 0;   // px a moving piano reaches for a line
const nearLine = q => P.inside(floor().p, P.outline(q)) ? Guides.snap(floor(), q, CATCH / cam.s) : q;
const signs = q => { const L = Guides.on(floor(), q).map(k => k.id); if (Math.abs(P.offStraight(floor(), q.a)) < .01) L.push('straight'); return L; };
function ride(q) { const L = signs(q), was = g.L || (g.p0 ? signs(g.p0) : []); if (L.some(k => !was.includes(k))) buzz(); g.L = L; g.live = q; }   // a tick in the finger on every new line
const fade = id => { glow = { id, end: performance.now() + 2200 }; clearTimeout(glowT); glowT = setTimeout(() => { glow = null; if (!g) { draw(); hint(); } }, 2250); };
function drop(q) { putP(q); fade(q.id); }
const ride2 = (p, q) => { const was = signs(p); if (signs(q).some(k => !was.includes(k))) buzz(); };
const lit = () => g ? g.live || null : glow && performance.now() < glow.end ? saved().find(q => q.id === glow.id) || null : null;
function lineBoxes() {   // the area's own words keep off the lines
  const p = lit(); if (!p) return []; const L = Guides.on(floor(), p), out = L.flatMap(k => k.lines()).map(l => { const [a, b] = l.map(px), n = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = -(b.y - a.y) / n * 3, y = (b.x - a.x) / n * 3; return [[a.x + x, a.y + y], [b.x + x, b.y + y], [b.x - x, b.y - y], [a.x - x, a.y - y]]; });
  if (L.some(k => k.kind === 'ear')) { const e = px(Guides.ears(p)); out.push([[e.x - 7, e.y - 7], [e.x + 7, e.y - 7], [e.x + 7, e.y + 7], [e.x - 7, e.y + 7]]); } return out;
}
function linesSVG() {
  const p = lit(); if (!p) return ''; const L = Guides.on(floor(), p), done = new Set(); let h = ''; for (const k of L) for (const l of k.lines()) { const [a, b] = l.map(px), d = `M${n1(a.x)} ${n1(a.y)}L${n1(b.x)} ${n1(b.y)}`; if (done.has(d)) continue; done.add(d); h += `<path class="g-${k.kind === 'mid' ? 'mid' : 'ear'}" d="${d}"/>`; }
  if (L.some(k => k.kind === 'ear')) { const e = px(Guides.ears(p)); h += `<circle class="g-dot" cx="${n1(e.x)}" cy="${n1(e.y)}" r="4"/>`; } return h ? `<g class="lines${g ? '' : ' bye'}">${h}</g>` : '';
}
function reading(p) {   // what the lines mean, in one line of words
  const L = Guides.on(floor(), p), s = L.find(k => k.kind !== 'mid' && !(k.kind === 'nook' && !k.needs)), m = L.filter(k => k.kind === 'mid'); if (s) return s.kind === 'ear' ? 'Good spot for the player’s ears: 38% along the room.' : s.kind === 'wall' ? `Good spot for an upright: ${s.say}.` : `Good spot for a grand: ${s.say}.`; if (m.length > 1) { const B = P.box(floor().p), W0 = Math.max(B[2] - B[0], B[3] - B[1]) * .97, H0 = Math.min(B[2] - B[0], B[3] - B[1]) * .97, K = Guides.pairs(floor(), p).map(k => k.len).sort((x, y) => y - x); return K[0] >= W0 && K[1] >= H0 ? 'Center of the room.' : 'Centered both ways.'; } if (m.length) return m[0].say + '.'; return L.length ? 'Square across the corner.' : '';
}
const lying = p => { const o = Math.abs(P.offStraight(floor(), p.a)); return o < .5 ? 'Straight with a wall' : `${Math.round(o) || 1}° off straight`; };
/* the ruler: a short mark every 5 degrees, a tall one where the piano lies straight with a wall. An arrow's tap goes to the next mark, so buttons and slider walk the same ruler */
const talls = () => [...new Set(P.walls(floor()).map(k => ((Math.atan2(k.uy, k.ux) * 180 / Math.PI) % 90 + 90) % 90).map(k => k > 89.99 ? 0 : +k.toFixed(3)))];
function marks(lo, hi) { const out = []; for (const k of talls()) for (let a = Math.ceil((lo - 5 - k) / 90) * 90 + k; a <= hi + 5; a += 90) out.push({ a, tall: 1 }); const big = out.slice(); for (let a = Math.ceil(lo / 5) * 5; a <= hi; a += 5) if (!big.some(k => Math.abs(k.a - a) < 2.5)) out.push({ a }); return out.filter(k => k.a >= lo - 1e-6 && k.a <= hi + 1e-6).sort((x, y) => x.a - y.a); }
const nextMark = (a, dir) => { const L = marks(a - 14, a + 14).filter(k => (k.a - a) * dir > 2.55); return (dir > 0 ? L[0] : L[L.length - 1]).a; };   // never a step too small to see
function strip() {
  const p = piano(); if (!p || bar.hidden) return; const w = $('i', bar).clientWidth, GEAR = 1 / RATE, far = w / 2 / GEAR + 9, on = !!(g && g.t === 'slide'); $('#strip').classList.toggle('on', on); $$('[data-spin]', bar).forEach(b => b.classList.toggle('lit', !!(g && g.t !== 'slide' && TURNING.test(g.t) && +b.dataset.spin === g.dir)));
  $('s', bar).innerHTML = marks(p.a - far, p.a + far).map(k => `<b${k.tall ? ' class="tall"' : ''} style="left:${n1(w / 2 + (p.a - k.a) * GEAR)}px"></b>`).join('');   // the marks travel with the thumb
  const e = $('#strip'); e.setAttribute('aria-valuenow', Math.round(p.a) % 360); e.setAttribute('aria-valuetext', lying(p));
}
const calm = matchMedia('(prefers-reduced-motion:reduce)'), glide = d => { if (!calm.matches && $('s', bar).animate) $('s', bar).animate([{ transform: `translateX(${n1(-d / RATE)}px)` }, { transform: 'none' }], { duration: 150, easing: 'ease-out' }); };   // after a tap the ruler rolls one mark on
/* where it sits */
function placeBar() {
  const p = piano(), near = S.spot === 'near', was = bar.hidden; bar.hidden = !p || !!g && (near && g.t === 'moveP' || /^newP?$/.test(g.t)); stage.classList.toggle('under', !bar.hidden && !near); bar.classList.toggle('near', near); if (bar.hidden) return; if (!near) { bar.style.left = bar.style.top = ''; return; } if (g && TURNING.test(g.t) && !was) return;   // it never moves under the finger
  const c = px(P.middle(p)), R = Math.hypot(p.w, p.d) / 2 * cam.s + 10, w = bar.offsetWidth, h = bar.offsetHeight, X1 = size.w - list.offsetWidth - w - 6, bx = box.hidden ? 0 : box.offsetLeft + box.offsetWidth + 6, by = box.hidden ? 0 : box.offsetTop + box.offsetHeight + 6, fits = y => y >= 4 && y + h <= size.h - 4; let best = null;
  for (const [y, o] of [[c.y + R, 0], [c.y - R - h, 1], [size.h - h - 8, 2], [8, 3]]) { if (!fits(y)) continue; let x = D.clamp(c.x - w / 2, 6, X1); if (x < bx && y < by) { if (bx > X1) continue; x = bx; } const cost = o * 40 + Math.abs(x + w / 2 - c.x) * .3; if (!best || cost < best.cost) best = { cost, x, y }; }
  bar.style.left = n1(best ? best.x : 6) + 'px'; bar.style.top = n1(best ? best.y : size.h - h - 8) + 'px';
}
const turnText = p => pianoHint(p)[0] || reading(p) || lying(p); let sayEnd = 0, sayT = 0; const speak = () => { sayEnd = performance.now() + 1500; clearTimeout(sayT); sayT = setTimeout(() => { if (!g) render(); }, 1520); };   // the words stay a moment after the finger is up
const RATE = .6;   // degrees for one pixel of thumb: a quarter turn is 150 px, about an inch
function tightText(o) { const r = D.room4(W(), g && g.ops ? g.ops : ops(), o); return r ? `${title(o)} needs ${fmt(r.need)} of wall ${r.both ? 'on both sides' : 'to slide along'}. There is ${fmt(r.have)}.` : ''; }
function pianoHint(p) { const f = floor(); if (!P.inside(f.p, P.outline(p))) return [P.anyFit(f, p) ? 'It doesn’t fit there.' : 'Too big for this room.', 1]; if (bad(p)) return ['Two pianos overlap.', 1]; if (inDoor(p)) return ['In the way of the door.', 1]; return ['', 0]; }
function hint() {
  let t, warn = false, S0; const o = g && g.held && g.held.id && (g.ops || []).find(q => q.id === g.held.id), p = picked();
  const pp = piano(), hp = pp && pianoHint(pp);
  if (g && g.t === 'newP') { t = g.live ? hp && hp[0] || 'Let go to place it.' : 'Let go here to cancel.'; if (g.live) { S0 = pianoHint(g.live); warn = !!S0[1]; t = S0[0] || reading(g.live) || 'Let go to place it.'; } }
  else if (g && TURNING.test(g.t) && pp) { warn = !!hp[1]; t = hp[0] || reading(pp) || lying(pp); }
  else if (g && g.t === 'moveP' && pp) { warn = !!hp[1]; t = hp[0] || reading(pp) || 'Let go to place it.'; }
  else if (g && g.t === 'new' && !g.held) t = g.none ? 'No wall has room for it.' : 'Let go here to cancel.';
  else if (o) { const s = g.held.hit; warn = !s && !!tightText(o); t = s ? s.say : warn ? tightText(o) : g.held.mode === 'grip' ? 'Drag across the wall or to the other end to turn it.' : g.held.mode === 'end' ? fmt(o.wd) + ' wide' : g.less ? `Made ${fmt(o.wd)} wide to fit.` : 'Let go to place it.'; }
  else if (note) { t = note.t; warn = note.warn; }
  else if (pp && !g && performance.now() < sayEnd) { warn = !!hp[1]; t = turnText(pp); }
  else if (pp && !g && !hp[1] && lit() && reading(pp)) t = reading(pp);
  else if (pp) { warn = !!hp[1]; t = hp[0] || 'Drag it to move it. Tap an arrow or slide to turn it.'; }
  else if (p) { const q = tightText(p); warn = !!q; t = q || (p.lockP && p.lockS ? 'Position and size are locked.' : p.lockP ? 'Position is locked.' : p.lockS ? 'Drag it to move it. Size is locked.' : type(p.k).grip ? 'Drag it to move it. Arrows resize. The round one turns it.' : 'Drag it to move it. Arrows resize.'); }
  else t = S.shelf === 'pianos' ? 'Drag a piano left into the room.' : 'Drag a door or window left into the room.';
  hintEl.textContent = t; hintEl.classList.toggle('warn', warn);
  const up = pp && S.spot === 'under' && !note && (g ? g.t === 'slide' || g.t === 'hold' : performance.now() < sayEnd), e = $('#say'); e.hidden = !up; hintEl.classList.toggle('hush', !!up); if (up) { e.textContent = t; e.classList.toggle('warn', warn); }   // the hand hides the line below the bar, so the words come up above it
  tuck();
}
const tile = (act, i, t, more = '') => `<button class="tile" data-act="${act}" ${more}>${ic(i)}${t}</button>`;
function dock() {
  $('[data-act=undo]').setAttribute('aria-disabled', !S.undo.length); $('[data-act=redo]').setAttribute('aria-disabled', !S.redo.length); const o = picked(), p = piano(), row = $('#row2'); if (p) { row.innerHTML = tile('quarter', 'quarter', '¼ turn') + tile('del', 'del', 'Delete').replace('"tile"', '"tile red"'); return; }
  row.innerHTML = o ? tile('turn', 'turn', 'Turn', `aria-disabled="${!type(o.k).turns || o.lockP}"`) + tile('copy', 'copy', 'Copy') + tile('lockP', o.lockP ? 'lock' : 'open', 'Position', `aria-pressed="${o.lockP}"`) + tile('lockS', o.lockS ? 'lock' : 'open', 'Size', `aria-pressed="${o.lockS}"`) + tile('del', 'del', 'Delete').replace('"tile"', '"tile red"')
    : tile('room:square', 'sq', 'Square room', `aria-pressed="${S.room === 'square'}"`) + tile('room:odd', 'slant', 'Slanted room', `aria-pressed="${S.room === 'odd'}"`) + tile('clear', 'clear', 'Clear', `aria-disabled="${!ops().length && !saved().length}"`);
}
/* a size as two boxes, feet and inches, that never change each other */
function pair(f, v, src, small) {
  const live = T && T.f === f && T.src === src, p = D.parts(v), ft = live ? T.ft : String(p.ft), inch = live ? T.in + D.FR[T.fr] : String(D.inText(p)), b = (part, t, unit, word) => `<button class="eb${live && T.part === part ? ' on' + (T.fresh ? ' sel' : '') : ''}" data-num="${f}" data-part="${part}" data-src="${src}" aria-label="${nameOf(f)}, ${word}: ${t || 'empty'}. Tap to type"><b>${t}</b><i>${unit}</i></button>`;
  return b('ft', ft, 'ft', 'feet') + b('in', inch, 'in', 'inches');
}
const NAMES = { wd: 'Width', ht: 'Height', top: 'Top', up: 'Bottom', sillD: 'Sill depth', split: 'Leaf split', pd: 'Length', pw: 'Width', ph: 'Height' }, nameOf = f => DIMS[f] && M && M.piano ? DIMS[f](M.o)[0] : NAMES[f];
const check = (act, on, t) => `<button class="cb" data-act="${act}" role="checkbox" aria-checked="${!!on}"><u>${tick}</u>${t}</button>`;
function panel() {
  const pp = piano(); box.classList.toggle('pb', !!pp); if (pp) { box.hidden = !!(g && g.live && !TURNING.test(g.t)); if (box.hidden || g && g.live) return; box.innerHTML = `<div class="eh"><b>${esc(pp.name)}<small>${sizeText(pp)}</small></b><button class="pill" data-act="menu">${ic('edit')}Edit</button></div>` + (pp.type === 'grand' || pp.type === 'upright' || pp.type === 'small' ? `<div class="seg" role="group" aria-label="Size">${P.KINDS[kindOf(pp)].map(z => `<button data-size="${z}" aria-pressed="${pp.size === z}">${P.SIZES[z].name}<small>${sizeText(plainP(z)).replace(/ (long|high)$/, '')}</small></button>`).join('')}</div>` : ''); return; }
  const o = picked(); box.hidden = !o || !!(g && g.held); if (box.hidden) return;
  if (noting) { if ($('#noteText')) return; box.innerHTML = `<div class="eh"><b>Note on the ${low(o)}</b></div><textarea id="noteText" maxlength="${NOTE}" aria-label="Note, up to ${NOTE} letters" placeholder="Write a note">${esc(noting.text)}</textarea><div class="eo"><span class="count" id="noteCount">${noting.text.length}/${NOTE}</span>${check('noteOn', noting.on, 'Show on chart')}</div><div class="eo"><button class="pill" data-act="noteNo">Cancel</button><button class="pill go" data-act="noteYes">Save</button></div>`; return; }
  box.innerHTML = `<div class="eh"><b>${title(o)}<small>width × height</small></b><button class="pill" data-act="menu">${ic('edit')}Edit</button></div><div class="sizes">${pair('wd', o.wd, 'box')}<span>×</span>${pair('ht', o.ht, 'box')}</div><div class="eo">${check('show', o.show, 'Show Measurement')}<button class="nb" data-act="note" aria-pressed="${!!o.note}" aria-label="${o.note ? 'Note: ' + esc(o.note) : 'Add a note'}">${ic('note')}</button></div>`;
}
function render() { panel(); draw(); strip(); dock(); hint(); pad(); const on = !!(g && (g.t === 'new' || g.t === 'newP') && g.on); $('#bin').hidden = !on; stage.classList.toggle('held', on); $('#bin').classList.toggle('over', on && !g.held && !g.live && !g.none); $$('[data-spot]').forEach(b => b.setAttribute('aria-pressed', b.dataset.spot === S.spot)); }

/* ---------- fingers on the room ---------- */
const spot = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, fingers = new Map(), buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch {} };
const along = (p, o) => { const w = W()[o.w], q = D.back(cam, p.x, p.y); return { d: (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy, z: (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny }; }, middle = p => { const o = picked(), a = along(p, o); return Math.abs(a.d - o.pos - o.wd / 2) * cam.s < 17; };   // the middle of a narrow piece is for moving it, not for its handles
function underP(p, far) { const f = D.back(cam, p.x, p.y); let hit = null; for (const q of saved()) { const O = P.outline(q), d = P.inPoly(O, f.x, f.y) ? 0 : P.closest(O, f.x, f.y).d * cam.s - (q.id === S.sel ? 3 : 0); if (d <= far && (!hit || d < hit.d)) hit = { d, piano: q, f }; } return hit; }
function under(p) {   // the picked piece's handles first, then the pieces, the nearest one within a finger's reach
  if (!S.sel || piano()) { const q = underP(p, 0); if (q) return q; }
  if (shown && S.sel) { let best = null; for (const q of shown.pads) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d <= D.TOUCH && (!best || d < best.d)) best = { d, pad: q }; } if (best) return !(best.pad.t === 'end' && middle(p)) ? best : { o: picked(), ...along(p, picked()), pad: null }; if (picked() && D.onSymbol(W(), picked(), cam, p)) return { o: picked(), ...along(p, picked()), soft: 1 }; }
  let hit = null; for (const o of ops()) { const w = W()[o.w], q = D.back(cam, p.x, p.y), d = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy, z = (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny, side = Math.max(0, o.pos - d, d - o.pos - o.wd) * cam.s, deep = Math.max(0, z, -D.T - z) * cam.s, far = Math.max(side, deep) - (o.id === S.sel ? 4 : 0); if (far <= 20 && (!hit || far < hit.far)) hit = { far, o, d, z }; }
  return hit || underP(p, 12);
}
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('#box,#list,#mocks,#drop,#kinds,#bar') || e.button > 0) return; shutKinds(); if (noting) saveNote(); if (T) { if (!finish()) return; }
  if (g && TURNING.test(g.t)) return;   // a finger is already turning it on the bar
  const p = spot(e); fingers.set(e.pointerId, p); try { stage.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; g = { t: 'pinch', cam: { ...cam }, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; return render(); }
  if (fingers.size > 2) return;
  const h = under(p); g = { t: 'press', id: e.pointerId, p, h, cam: { ...cam } };
});
function begin() {   // the finger has moved far enough: what is it doing?
  const { h, p } = g, o = picked();
  if (h && h.piano && h.piano.id === S.sel) { g = { ...g, t: 'moveP', p0: h.piano, f: h.f }; return; }
  if (h && h.pad && o) { const lock = h.pad.t === 'end' ? o.lockS : o.lockP; if (lock) { tell(h.pad.t === 'end' ? 'Size is locked. Tap Size to unlock it.' : 'Position is locked. Tap Position to unlock it.', 1); g = { ...g, t: 'stuck' }; return render(); } const w = W()[o.w], q = D.back(cam, p.x, p.y), d = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy; g = { ...g, t: h.pad.t, was: o, ops: ops(), off: h.pad.t === 'end' ? (h.pad.i ? o.pos + o.wd : o.pos) - d : 0, held: { mode: h.pad.t, id: o.id, end: h.pad.i } }; return; }
  if (h && h.o && h.o.id === S.sel) { if (h.o.lockP) { tell('Position is locked. Tap Position to unlock it.', 1); g = { ...g, t: 'stuck' }; return render(); } g = { ...g, t: 'move', was: h.o, ops: ops(), grab: D.clamp((h.d - h.o.pos) / h.o.wd, 0, 1), held: { mode: 'move', id: h.o.id } }; return; }
  g = { ...g, t: 'pan' };
}
stage.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return; const p = spot(e); fingers.set(e.pointerId, p); if (!g) return;
  if (g.t === 'pinch') { const [a, b] = [...fingers.values()]; if (!b) return; const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, s = D.clamp(g.cam.s * Math.hypot(a.x - b.x, a.y - b.y) / g.d, .4, 9), q = D.back(g.cam, g.m.x, g.m.y); cam = { s, px: q.x, py: q.y, ox: m.x, oy: m.y }; return draw(); }
  if (e.pointerId !== g.id) return; if (g.t === 'press') { if (Math.hypot(p.x - g.p.x, p.y - g.p.y) < 7) return; begin(); }
  if (g.t === 'moveP') { const f = D.back(cam, p.x, p.y), q = { ...g.p0, x: g.p0.x + f.x - g.f.x, y: g.p0.y + f.y - g.f.y }; ride(P.inside(floor().p, P.outline(g.p0)) ? nearLine(P.push(floor(), q) || g.live || g.p0) : q); return render(); }
  if (g.t === 'pan') { cam = { ...g.cam, ox: g.cam.ox + p.x - g.p.x, oy: g.cam.oy + p.y - g.p.y }; return draw(); }
  if (g.t === 'move') carry(p, g.was, g.was.wd, g.grab); else if (g.t === 'end' || g.t === 'grip') handle(p); else return; render();
});
function carry(p, o, want, grab) {
  const r = D.slide(W(), ops(), o, D.back(cam, p.x, p.y), want, grab, cam.s, g.held && g.held.hit, o.lockS); g.none = !r; if (!r) { g.held = null; g.ops = null; return; }
  const all = ops(), was = g.held && g.held.hit; g.o = r.o; g.less = r.less; g.ops = all.some(q => q.id === o.id) ? all.map(q => q.id === o.id ? r.o : q) : [...all, r.o]; g.held = { mode: g.t, id: o.id, hit: r.hit }; if (r.hit && (!was || was.key !== r.hit.key)) buzz();
}
function handle(p) {
  const w = W()[g.was.w], q = D.back(cam, p.x, p.y), d = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy, z = (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny, was = g.held.hit, r = g.t === 'end' ? D.pull(W(), ops(), g.was, g.held.end, d + g.off, cam.s, was) : { o: D.turnTo(g.o || g.was, d, z), hit: null };
  if (r.hit && (!was || was.key !== r.hit.key)) buzz(); g.o = r.o; g.ops = ops().map(k => k.id === r.o.id ? r.o : k); g.held = { ...g.held, hit: r.hit, x: p.x, y: p.y };
}
function lift(e, off) {
  if (!fingers.has(e.pointerId)) return; fingers.delete(e.pointerId); if (!g) return;
  if (g.t === 'pinch') { g = fingers.size ? { t: 'stuck' } : null; return render(); } if (g.t === 'stuck' && fingers.size) return; if (g.id !== undefined && e.pointerId !== g.id) return;
  const k = g; g = null; if (off) return render();
  if (k.p0) { if (k.live && (k.live.x !== k.p0.x || k.live.y !== k.p0.y || k.live.a !== k.p0.a)) { drop(k.live); tell(''); } return render(); }
  if (k.t === 'press') { const h = k.h; if (h && h.piano) S.sel = h.piano.id; else if (h && h.o && !h.soft) S.sel = h.o.id; else if (!(h && h.pad)) S.sel = null; tell(''); return render(); }
  if (k.o && JSON.stringify(k.o) !== JSON.stringify(k.was)) { change(ops().map(q => q.id === k.o.id ? k.o : q), k.o.id); const t = tightText(k.o); tell(t || (k.less ? `Made ${fmt(k.o.wd)} wide to fit.` : ''), !!t || k.less); }
  render();
}
stage.addEventListener('pointerup', e => lift(e)); stage.addEventListener('pointercancel', e => lift(e, 1));
stage.addEventListener('wheel', e => { if (e.target.closest('#list,#box')) return; e.preventDefault(); const p = spot(e), q = D.back(cam, p.x, p.y); cam = { s: D.clamp(cam.s * Math.exp(-e.deltaY / 500), .4, 9), px: q.x, py: q.y, ox: p.x, oy: p.y }; draw(); }, { passive: false });
stage.addEventListener('contextmenu', e => e.preventDefault());

/* a quick tap on a button that lies on the room, right after a drag there, can miss its click: take it from the finger itself */
for (const q of ['#mocks', '#box', '#drop', '#kinds', '#row2']) { let at = null; const e0 = $(q); e0.addEventListener('touchstart', e => { const t = e.changedTouches[0]; at = { x: t.clientX, y: t.clientY }; }, { passive: true }); e0.addEventListener('touchend', e => { const t = e.changedTouches[0], b = e.target.closest('button'); if (!b || !at || Math.hypot(t.clientX - at.x, t.clientY - at.y) > 12) return; e.preventDefault(); b.click(); }); }

/* ---------- the bar ---------- one rule for the whole of it, arrows included: a sideways slide turns the piano with the thumb. On an arrow a tap goes one mark on, and holding keeps turning, slow first */
const WAIT = 320, NUDGE = 8, WANDER = 22; let lastTap = null;
function holding() { if (!g || !g.dir || g.t !== 'bar' && g.t !== 'hold') return; const s = (performance.now() - g.t0 - WAIT) / 1000; if (s > 0) { g.t = 'hold'; g.deg = Math.round(s < 1.5 ? 25 * s + 25 * s * s : 100 * s - 56.25); spinTo(g.dir * g.deg); render(); } requestAnimationFrame(holding); }
function step(p, dir) {   // quick taps in a row are one undo step
  const q = turned(p, nextMark(p.a, dir) - p.a); if (!q) return tell('No room to turn it here.', 1); ride2(p, q); if (lastTap && lastTap.id === p.id && lastTap.a === p.a && lastTap.n === S.undo.length && performance.now() - lastTap.at < 1200) { S.pianos = { ...S.pianos, [S.room]: saved().map(k => k.id === q.id ? q : k) }; S.redo = []; fade(q.id); } else drop(q); lastTap = { id: p.id, a: q.a, n: S.undo.length, at: performance.now() }; tell(''); speak(); const d = ((q.a - p.a) % 360 + 540) % 360 - 180; return d;
}
const tapStep = (p, dir) => { const d = step(p, dir); render(); if (d) glide(d); };
bar.addEventListener('pointerdown', e => { const p = piano(), b = e.target.closest('[data-spin]'); if (!p || g || e.button > 0) return; e.preventDefault(); shutKinds(); try { bar.setPointerCapture(e.pointerId); } catch {} g = { t: 'bar', id: e.pointerId, p0: p, x: e.clientX, dir: b ? +b.dataset.spin : 0, deg: 0, base: 0, t0: performance.now(), trail: [[performance.now(), e.clientX]] }; render(); if (b) requestAnimationFrame(holding); });
bar.addEventListener('pointermove', e => {
  if (!g || !TURNING.test(g.t) || e.pointerId !== g.id) return; const d = e.clientX - g.x, slack = g.t === 'hold' ? WANDER : g.dir ? NUDGE : 3;
  if (g.t !== 'slide') { if (Math.abs(d) <= slack) return; g.base = g.dir * g.deg; if (g.dir) g.x += Math.sign(d) * slack; g.t = 'slide'; }   // from an arrow, held or not, the slide carries on from where the piano is
  g.trail.push([performance.now(), e.clientX]); if (g.trail.length > 60) g.trail.shift(); spinTo(g.base + (e.clientX - g.x) * RATE); render();
});
// a thumb rolls a little as it lifts: when it was resting, the resting place counts, not the roll
function rested(k) { const now = performance.now(), at = t => { let x = null; for (const [u, v] of k.trail) if (u <= t) x = v; return x; }, a = at(now - 70), b = at(now - 220), z = k.trail[k.trail.length - 1][1]; return a !== null && b !== null && Math.abs(a - b) <= 2 && a !== z && Math.abs(z - a) <= 8 ? a : null; }
const off = no => e => {
  if (!g || !TURNING.test(g.t) || e.pointerId !== g.id) return; if (!no && g.t === 'slide') { const x = rested(g); if (x !== null) spinTo(g.base + (x - g.x) * RATE); } const k = g; g = null; if (no) return render();
  if (k.t === 'bar') { const r = bar.getBoundingClientRect(); if (k.dir) { if (e.clientY > r.top - 24 && e.clientY < r.bottom + 24) return tapStep(k.p0, k.dir); } else tell('Slide this to turn it, or tap an arrow.'); return render(); }
  if (k.live && k.live.a !== k.p0.a) { drop(k.live); tell(''); speak(); } render();
};
bar.addEventListener('pointerup', off(0)); bar.addEventListener('pointercancel', off(1)); bar.addEventListener('contextmenu', e => e.preventDefault());
bar.addEventListener('click', e => { const b = e.target.closest('[data-spin]'), p = piano(); if (b && p && e.detail === 0 && e.isTrusted) tapStep(p, +b.dataset.spin); });   // from a keyboard or a screen reader

/* ---------- the drop-down over the list ---------- */
const SHELF = { doors: 'Doors & windows', pianos: 'Pianos' }, kindsEl = $('#kinds'), dropEl = $('#drop');
function shelf(k) {
  S.shelf = k; dropEl.innerHTML = `<span>${esc(SHELF[k])}</span>${ic('down')}`; dropEl.setAttribute('aria-label', `${SHELF[k]}. Tap to switch the list`); list.classList.toggle('p', k === 'pianos'); list.scrollTop = 0;
  list.innerHTML = k === 'doors' ? D.TYPES.map(t => `<button data-k="${t.k}" aria-label="${t.full || t.name}: drag it into the room, or tap to add it">${D.icon(t.k)}<span>${t.name}</span></button>`).join('')
    : ['grand', 'upright'].map(t => `<span class="cap">${t === 'grand' ? 'Grand' : 'Upright'}</span>` + P.KINDS[t].map(z => { const q = plainP(z); return `<button data-k="piano:${z}" aria-label="${P.SIZES[z].full}, ${sizeText(q)}: drag it into the room, or tap to add it">${pic(t === 'grand' ? above(q, .3) : standing(q, .6))}<span>${P.SIZES[z].name}</span><small>${sizeText(q).replace(/ (long|high)$/, '')}</small></button>`; }).join('')).join('');
}
function shutKinds() { kindsEl.hidden = true; dropEl.setAttribute('aria-expanded', false); }
function openKinds() { if (!kindsEl.hidden) return shutKinds(); kindsEl.innerHTML = Object.keys(SHELF).map(k => `<button role="menuitemradio" data-shelf="${k}" aria-checked="${S.shelf === k}">${k === 'doors' ? pic(D.icon('door').replace('class="ico"', 'class="ico" style="width:34px;height:26px"')) : pic(standing(plainP('baby'), .42, 1))}<span>${esc(SHELF[k])}</span>${S.shelf === k ? tick : ''}</button>`).join(''); kindsEl.hidden = false; dropEl.setAttribute('aria-expanded', true); }

/* ---------- out of the list ---------- */
let press = null, skip = false; const ghost = $('#ghost');
shelf(S.shelf);
const fresh = k => D.make(k, S.last[k]);
function take() { if (!press || press.on) return; if (noting) saveNote(); if (T && !finish()) { press = null; return; } press.on = true; skip = true; $$('.lit', list).forEach(b => b.classList.remove('lit')); if (press.k.startsWith('piano:')) { S.sel = null; g = { t: 'newP', on: 1, n: P.plain(press.k.slice(6)), id: press.id }; fingers.clear(); ghost.innerHTML = ''; buzz(); drag(press.x, press.y); return; } g = { t: 'new', on: 1, k: press.k, was: fresh(press.k), held: null, id: press.id }; fingers.clear(); ghost.innerHTML = D.icon(press.k); buzz(); drag(press.x, press.y); }
function drag(x, y) {
  if (g.t === 'newP') { const r = stage.getBoundingClientRect(), l = list.getBoundingClientRect(), over = x < l.left && y > r.top && y < r.bottom && x > r.left, n = g.n, f = D.back(cam, x - r.left, y - r.top - n.d * cam.s / 4 - 24), q = { ...n, x: f.x, y: f.y }; if (over) ride(nearLine(P.push(floor(), q) || q)); else { g.live = null; g.L = []; } ghost.innerHTML = isGrand(n) ? above(n, .5) : standing(n, .8); ghost.hidden = !!g.live; ghost.style.transform = `translate(${x}px,${y}px)`; return render(); }   // a piano rides just above the finger, so the finger never hides it
  const r = stage.getBoundingClientRect(), l = list.getBoundingClientRect(), p = { x: x - r.left, y: y - r.top }; if (x < l.left && y > r.top && y < r.bottom && x > r.left) carry(p, g.was, g.was.wd, .5); else { g.held = null; g.ops = null; g.none = false; }
  ghost.hidden = !!g.held; ghost.style.transform = `translate(${x}px,${y}px)`; render();
}
list.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b || e.button > 0 || press) return; skip = false; press = { id: e.pointerId, k: b.dataset.k, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; b.classList.add('lit'); press.wait = setTimeout(take, 260); try { b.setPointerCapture(e.pointerId); } catch {} });
list.addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return; press.x = e.clientX; press.y = e.clientY; if (press.on) return drag(press.x, press.y); const dx = press.x - press.x0, dy = press.y - press.y0;
  if (dx < -8 && Math.abs(dx) > Math.abs(dy) * .8 || e.pointerType === 'mouse' && Math.hypot(dx, dy) > 5) take(); else if (Math.abs(dy) > 9) { clearTimeout(press.wait); $$('.lit', list).forEach(b => b.classList.remove('lit')); }
});
const endPress = (e, off) => {
  if (!press || e.pointerId !== press.id) return; clearTimeout(press.wait); $$('.lit', list).forEach(b => b.classList.remove('lit')); const on = press.on; press = null; if (!on) return; ghost.hidden = true; const k = g; g = null;
  if (k && k.t === 'newP') { if (off || !k.live) { tell('Cancelled.'); return render(); } const f = floor(), q = P.inside(f.p, P.outline(k.live)) ? k.live : P.settle(f, k.live) || k.live; tell(''); drop(q); return render(); }
  if (off || !k || !k.held) { tell(k && k.none ? 'No wall has room for it.' : 'Cancelled.'); return render(); } change([...ops(), k.o], k.o.id); const t = tightText(k.o); tell(t || (k.less ? `Made ${fmt(k.o.wd)} wide to fit.` : ''), !!t || k.less); render();
};
list.addEventListener('pointerup', e => endPress(e)); list.addEventListener('pointercancel', e => endPress(e, 1)); list.addEventListener('contextmenu', e => e.preventDefault());
list.addEventListener('touchmove', e => { if (press && press.on && e.cancelable) e.preventDefault(); }, { passive: false });
list.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || skip) { skip = false; return; } if (noting) saveNote(); if (T && !finish()) return; if (b.dataset.k.startsWith('piano:')) { addP(P.plain(b.dataset.k.slice(6))); return render(); } if (add(fresh(b.dataset.k)) === null) tell('No wall has room for it.', 1); render(); });
function addP(n) { const q = P.firstPlace(floor(), { ...n, bench: false }, saved()); delete q.bench; tell(''); putP(q); }
function swapP(n) { const p = piano(); if (p) putP(P.become(floor(), p, n)); else addP(n); tell(''); }   // the player's seat stays where it is
function add(o, whole) {   // a tap, or Copy: the middle of the widest free piece of wall (the picked piece's own wall first)
  let best = null; for (const w of W()) for (const [a, b] of D.spans(W(), ops(), w.i)) { const c = b - a + (S.sel && picked() && picked().w === w.i && b - a >= o.wd ? 1e4 : 0); if (b - a >= (whole ? o.wd - .01 : D.MINW) && (!best || c > best.c)) best = { c, w: w.i, a, b }; } if (!best) return null;
  const wd = Math.min(o.wd, best.b - best.a), n = { ...o, w: best.w, wd, pos: (best.a + best.b - wd) / 2 }; change([...ops(), n], n.id); const t = tightText(n); tell(t || (wd < o.wd - .01 ? `Made ${fmt(wd)} wide to fit.` : ''), !!t || wd < o.wd - .01); return n;
}

/* ---------- number keys ---------- */
const valOf = (o, f) => KEY[f] ? o[KEY[f]] : f === 'top' ? o.up + o.ht : o[f], subject = src => src === 'menu' ? M.o : picked();
function type2(f, part, src) {   // open a box: its text is marked, so the first key replaces it; the other box keeps what it has
  if (T && (T.f !== f || T.src !== src) && !commit()) return; const o = subject(src); if (!o) return; if (src === 'box' && o.lockS) { tell('Size is locked. Tap Size to unlock it.', 1); return render(); }
  if (T && T.f === f && T.src === src) { T.part = part; T.fresh = true; } else { const p = D.parts(valOf(o, f)); T = { f, src, part, ft: String(p.ft), in: p.in || !p.fr ? String(p.in) : '', fr: p.fr, pc: String(o.split), fresh: true, dirty: false }; } show();
}
const typed = () => T.f === 'split' ? +T.pc || 0 : (+T.ft || 0) * 12 + (+T.in || 0) + T.fr / 8;
function key(k) {
  T.bad = ''; const w = T.f === 'split' ? 'pc' : T.part, max = w === 'in' ? 3 : 2;
  if (/^\d$/.test(k)) { if (T.fresh) { T[w] = ''; if (w === 'in') T.fr = 0; } if (w === 'in' && T.fr && !T.fresh) T.fr = 0; T[w] = (T[w] === '0' ? '' : T[w]) + k; if (T[w].length > max) T[w] = T[w].slice(0, max); }
  else if (k === 'back') { if (T.fresh) { T[w] = ''; if (w === 'in') T.fr = 0; } else if (w === 'in' && T.fr) T.fr = 0; else T[w] = T[w].slice(0, -1); }
  else if (k === 'clear') { T[w] = ''; if (w === 'in') T.fr = 0; }
  else if (k[0] === 'f') { T.part = 'in'; const n = +k.slice(1); T.fr = T.fr === n ? 0 : n; if (T.fr && T.in === '0') T.in = ''; if (!T.fr && !T.in) T.in = '0'; }
  T.fresh = false; T.dirty = true; show();
}
function commit() {   // put the typed size in place, or say why not
  if (!T || !T.dirty) return true; const o = subject(T.src), v = typed(); if (Math.abs(v - valOf(o, T.f)) < .001) { T.dirty = false; return true; } let r;
  if (KEY[T.f]) { const k = KEY[T.f], [lo, hi] = P.LIM[k]; r = v < lo - .01 || v > hi + .01 ? { err: `${fmt(lo)} to ${fmt(hi)}.` } : { o: { ...o, [k]: v, size: null, model: null, src: 'own', name: isGrand(o) ? 'Grand piano' : o.shape === 'box' && o.type !== 'digital' ? 'Upright piano' : 'My piano' } }; }
  else if (T.f === 'wd') r = D.setWidth(W(), ops(), o, v); else if (T.f === 'split') r = v >= 10 && v <= 90 ? { o: { ...o, split: v } } : { err: 'Between 10 and 90.' }; else if (T.f === 'sillD') r = v <= 36 ? { o: { ...o, sillD: v } } : { err: 'At most 3′.' }; else r = D.setUp(o, T.f, v);
  if (r.err) { T.bad = r.err; show(); return false; } if (T.src === 'menu') M.o = r.o; else { put(r.o); tell(''); } T.dirty = false; return true;
}
const finish = () => { if (!commit()) return false; T = null; show(); return true; };
function next() { const { f, src, part } = T, fields = src === 'box' ? ['wd', 'ht'] : M.piano ? ['pd', 'pw', 'ph'] : rowsOf(M.o).filter(k => NAMES[k]); if (part === 'ft') return type2(f, 'in', src); if (!commit()) return; const n = fields[(fields.indexOf(f) + 1) % fields.length]; T = null; type2(n, n === 'split' ? 'pc' : 'ft', src); }
function show() { if (M) menu(); render(); }
function pad() {
  keys.hidden = !T; veil.classList.toggle('keyed', !!T); if (!T) { keys.innerHTML = ''; veil.style.removeProperty('--kb'); return; }
  const frac = T.f !== 'split', roll = frac && +T.in >= 12, k = (id, t, c = '', more = '') => `<button class="k ${c}" data-key="${id}" ${more}>${t}</button>`, o = subject(T.src);
  keys.innerHTML = `<div id="kh"><b>${nameOf(T.f)}</b>${T.bad ? `<span class="bad" role="alert">${T.bad}</span>` : `<span class="eq">${frac ? (roll ? '= ' : '') + fmt(typed()) : (T.pc || '0') + ' %'}</span>`}<button data-key="cancel" aria-label="Leave it as it was">${ic('x')}</button></div>` + (frac ? `<div id="kf">${[1, 2, 3, 4, 5, 6, 7].map(n => k('f' + n, D.FR[n], '', `aria-label="${n} eighths" aria-pressed="${T.fr === n}"`)).join('')}</div>` : '') +
    `<div id="kd">${k(1, 1)}${k(2, 2)}${k(3, 3)}${k('back', ic('back'), '', 'aria-label="Delete the last one"')}${k(4, 4)}${k(5, 5)}${k(6, 6)}${k('clear', 'Clear', 'w')}${k(7, 7)}${k(8, 8)}${k(9, 9)}${k('next', T.part === 'ft' ? 'Inches' : 'Next', 'w')}<span></span>${k(0, 0)}<span></span>${k('ok', 'OK', 'ok')}</div>`;
  const h = keys.offsetHeight; veil.style.setProperty('--kb', h + 'px'); const on = $('.eb.on', veil); if (on && M) { const r = on.closest('.row,.dim').getBoundingClientRect(), top = $('.body', veil).getBoundingClientRect().top, side = keys.getBoundingClientRect().left > 1 && innerHeight < 521, end = side ? $('.body', veil).getBoundingClientRect().bottom : innerHeight - h - 8; if (r.bottom > end) $('.body', veil).scrollTop += r.bottom - end; else if (r.top < top) $('.body', veil).scrollTop -= top - r.top; }
}
keys.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-key]'); if (!b || !T) return; const k = b.dataset.key; if (k === 'ok') finish(); else if (k === 'next') next(); else if (k === 'cancel') { T = null; show(); } else key(k); });

/* ---------- a piece's menu ---------- */
const CHOICE = { style: ['Solid door', 'French door'], handle: ['None', 'Left', 'Right', 'Bottom', 'Top'], sillIn: ['When 1′ 4″ to 4′ 11″ above floor', 'Always', 'No'], color: ['Half interior, half exterior', 'Same as interior', 'Same as exterior'] }, SEG = { state: ['Closed', 'Open'], mat: ['Solid', 'Hollow', 'Glass'] };
const LABEL = { top: ['Vertical position (top)', 'Top, from the floor'], up: ['Vertical position (bottom)', 'Bottom, from the floor'], ht: ['Height', 'Height'], split: ['Leaf split', 'Leaf split'], style: ['Style'], closed3d: ['Closed in 3D'], handle: ['Handle'], sillIn: ['Sill inside'], sillD: ['Sill depth'], sillOut: ['Sill outside'], color: ['Opening color in 3D'], blocks: ['Blocks “Visibility region” object'], tag: ['Tag'], note: ['Note', 'Note'], show: ['Show Measurement', 'Show Measurement'], arch: ['Arch', 'Arch'], state: ['', 'For sound, count it as'], mat: ['', 'Made of'] };
const rowsOf = o => type(o.k).menu;
function rows(o, v, still) {
  return rowsOf(o).map(f => {
    const name = LABEL[f][v === 'fpc' ? 0 : 1], id = (still ? 's-' : 'm-') + f; let c, small = '';
    if (['top', 'up', 'ht', 'sillD'].includes(f)) c = `<div class="nums">${pair(f, valOf(o, f), still ? 'still' : 'menu')}</div>`;
    else if (f === 'split') { const live = T && T.f === f && T.src === 'menu' && !still; c = `<div class="nums"><button class="eb${live ? ' on' + (T.fresh ? ' sel' : '') : ''}" data-num="split" data-part="pc" data-src="menu" aria-label="Leaf split, percent"><b>${live ? T.pc : o.split}</b><i>%</i></button></div>`; if (o.k === 'door') small = 'No effect on a single door'; else if (v !== 'fpc') small = 'Left leaf’s share'; }
    else if (CHOICE[f]) c = `<select id="${id}" data-pick="${f}">${CHOICE[f].map((t, i) => { const val = f === 'sillIn' || f === 'color' ? String(i) : t; return `<option value="${val}"${o[f] === val ? ' selected' : ''}>${t}</option>`; }).join('')}</select>`;
    else if (SEG[f]) c = `<div class="seg" role="group" aria-label="${name}">${SEG[f].map(t => `<button data-set="${f}" data-val="${t}" aria-pressed="${o[f] === t}">${t}</button>`).join('')}</div>`;
    else if (f === 'tag') c = `<input type="text" id="${id}" data-text="tag" maxlength="24" value="${esc(o.tag)}">`;
    else if (f === 'note') c = `<div class="stack"><input type="text" id="${id}" data-text="note" maxlength="${NOTE}" value="${esc(o.note)}"><div class="under"><button class="cb" data-flip="noteOn" role="checkbox" aria-checked="${o.noteOn}"><u>${tick}</u>Show on chart</button><span class="count">${o.note.length}/${NOTE}</span></div></div>`;
    else c = `<button class="cb" data-flip="${f}" role="checkbox" aria-checked="${!!o[f]}" aria-label="${esc(name)}"><u>${tick}</u></button>`;
    const err = !still && T && T.src === 'menu' && T.f === f && T.bad ? `<span class="err">${T.bad}</span>` : '';
    return `<div class="row${f === 'sillIn' || f === 'color' ? ' wide' : ''}"><label${CHOICE[f] || f === 'tag' || f === 'note' ? ` for="${id}"` : ''}>${name}${small ? `<small>${small}</small>` : ''}</label>${c}${err}</div>`;
  }).join('');
}
function menu() {
  veil.hidden = !M; if (!M) { veil.innerHTML = ''; return; } const at = $('.body', veil) ? $('.body', veil).scrollTop : 0;
  if (M.piano) return pianoMenu(at);
  veil.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-label="${title(M.o)} settings"><header><h2>${title(M.o)} settings</h2></header><div class="body">${rows(M.o, 'fpc')}<div class="pad"></div></div><footer><button class="pill go" data-act="ok">OK</button><button class="pill" data-act="cancel">Cancel</button></footer></section>`; $('.pad', veil).style.height = T ? '300px' : '0'; $('.body', veil).scrollTop = at;
}
/* a piano's settings: find it by name, or type its size. Each number has a picture of what it measures */
function pianoMenu(at) {
  const p = M.o; veil.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(p.name)} settings"><header><h2>${esc(p.name)} settings</h2></header><div class="body"><button class="big" data-act="finder">${ic('find')}Find my exact piano</button><p class="say">Or type its size:</p>${['pd', 'pw', 'ph'].map(f => { const [n, t] = DIMS[f](p), on = T && T.f === f && T.src === 'menu'; return `<div class="dim${on ? ' on' : ''}" data-dim="${f}"><div><b class="n">${n}</b><small>${t}</small><div class="nums">${pair(f, p[KEY[f]], 'menu')}</div></div><span class="fig">${figure(p, f)}</span>${on && T.bad ? `<span class="err">${T.bad}</span>` : ''}</div>`; }).join('')}<div class="pad"></div></div><footer><button class="pill go" data-act="ok">OK</button><button class="pill" data-act="cancel">Cancel</button></footer></section>`; $('.pad', veil).style.height = T ? '300px' : '0'; $('.body', veil).scrollTop = at;
}
/* find it by maker, model, serial number, size or everyday name */
let F = null; function finder() { T = null; F = { q: '', maker: null, year: null }; pad(); veil.innerHTML = `<section class="sheet" style="height:calc(100dvh - 24px)" role="dialog" aria-modal="true" aria-label="Find my exact piano"><header><div class="title"><button data-act="cancelFind" aria-label="Back">${ic('left')}</button><h2>Find my exact piano</h2></div></header><div class="body"><input type="search" id="find" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Maker, model or serial number" aria-label="Maker, model, serial number or size"><div id="found"></div><div style="height:16px"></div></div></section>`; showFound(); $('#find').focus({ preventScroll: true }); }
const plainRow = z => { const q = plainP(z); return `<button class="hit" data-size="${z}">${pic(isGrand(q) ? above(q, .38) : standing(q, .7))}<span><b>${P.SIZES[z].full}</b><small>Usual size, ${sizeText(q)}</small></span></button>`; }, allPlain = t => `<p class="sub">${t}</p>` + Object.keys(P.SIZES).map(plainRow).join('');
const modelRow = k => { const q = P.listed(k.id); return `<button class="hit" data-model="${esc(k.id)}">${pic(isGrand(q) ? above(q, .38) : /upright|small/.test(k.type) ? standing(q, .7) : above(q, .5))}<span><b>${esc(q.name)}</b><small>${{ upright: 'Upright', small: 'Upright', grand: 'Grand', digital: 'Digital', dgrand: 'Digital grand', stage: 'Digital, no stand', square: 'Square grand' }[k.type]}, ${sizeText(q)}</small></span></button>`; };
function showFound() {
  const r = Find.find(F.q, F.maker), max = 24; let h = ''; if (r.what === 'maker') h = `<p class="say">${F.maker}, made about ${F.year}. The number tells the year, not the size.</p>${allPlain('Pick the size')}<p class="sub">Or a ${F.maker} model</p>` + r.models.map(modelRow).join('');
  else if (r.what === 'none') h = '<p class="say">Type any one of these:</p><dl class="eg"><dt>Maker</dt><dd>Yamaha</dd><dt>Model</dt><dd>U1 or Steinway B</dd><dt>Serial number</dt><dd>391234</dd><dt>Size</dt><dd>5′&nbsp;7″</dd><dt>Everyday name</dt><dd>baby grand</dd></dl>';
  else if (r.what === 'serial') h = r.letters || !r.makers.length ? `<p class="say">That serial number isn’t in this list. A serial number tells the year, not the size, so nothing is lost.</p>${allPlain('Pick the size')}` : '<p class="sub">Whose serial number is it?</p>' + r.makers.map(m => `<button class="hit w" data-maker="${m.maker}|${m.year}"><span><b>${m.maker}</b><small>Made about ${m.year}</small></span></button>`).join('') + '<button class="hit w" data-act="othermaker"><span><b>Another maker</b></span></button>';
  else if (r.what === 'nothing') h = `<p class="say">Nothing found for “${esc(F.q.trim())}”. Its size is all the plan needs.</p>${allPlain('Pick the size')}`;
  else h = (r.own ? `<button class="hit w" data-own="${r.own}|${r.v}"><span><b>${r.own === 'grand' ? 'Grand' : 'Upright'}, exactly ${sizeText({ shape: r.own === 'grand' ? 'grand' : 'box', d: r.v, h: r.v })}</b><small>Your own size</small></span></button>` : '') + r.sizes.map(plainRow).join('') + r.models.slice(0, max).map(modelRow).join('') + (r.models.length > max ? `<p class="say">${r.models.length - max} more. Type a little more to narrow it down.</p>` : '');
  $('#found').innerHTML = h; $('.body', veil).scrollTop = 0;
}
const ownSize = (t, v) => { const n = P.plain(t === 'grand' ? v < 68 ? 'baby' : v < 90 ? 'parlor' : 'concert' : v < 45 ? 'console' : 'full'); return { ...n, size: null, name: t === 'grand' ? 'Grand piano' : 'Upright piano', src: 'own', [t === 'grand' ? 'd' : 'h']: v }; };
function found(n) { M = null; F = null; menu(); swapP(n); render(); }
function shut(ok) { F = null; if (ok && M.piano) { if (T && T.src === 'menu') { if (!commit()) return; T = null; } const q = piano(), o = M.o; if (q && ['w', 'd', 'h', 'name'].some(k => o[k] !== q[k])) putP(P.become(floor(), q, o)); M = null; menu(); render(); return; } if (ok) { if (T && T.src === 'menu') { if (!commit()) return; T = null; } const o = { ...M.o, note: M.o.note.trim(), tag: M.o.tag.trim() }; if (JSON.stringify(o) !== JSON.stringify(picked())) put(o); } else T = null; M = null; menu(); render(); const b = $('[data-act=menu]'); if (b) b.focus({ preventScroll: true }); }
veil.addEventListener('click', e => { e.stopPropagation();
  if (F) { const b = e.target.closest('button'), d = b && b.dataset; if (e.target === veil) return shut(0); if (!b) return; if (d.act === 'cancelFind') { F = null; veil.innerHTML = ''; menu(); return; } if (d.act === 'othermaker') { $('#found').innerHTML = `<p class="say">A serial number tells the year, not the size.</p>${allPlain('Pick the size')}`; return; } if (d.size) return found(P.plain(d.size)); if (d.model) return found(P.listed(d.model)); if (d.own) { const [t, v] = d.own.split('|'); return found(ownSize(t, +v)); } if (d.maker) { [F.maker, F.year] = d.maker.split('|'); showFound(); } return; }
  if (e.target === veil) { if (T) { finish(); return; } return shut(0); } const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.num) return type2(d.num, d.part, 'menu'); if (d.act === 'cancel') return shut(0); if (d.act === 'ok') return shut(1); if (T && !finish()) return; if (d.act === 'finder') return finder();
  if (d.flip) { M.o = { ...M.o, [d.flip]: !M.o[d.flip] }; menu(); } else if (d.set) { M.o = { ...M.o, [d.set]: d.val }; menu(); }
});
veil.addEventListener('change', e => { const f = e.target.dataset.pick; if (f) M.o = { ...M.o, [f]: e.target.value }; });
veil.addEventListener('input', e => { if (e.target.id === 'find' && F) { F = { q: e.target.value, maker: null, year: null }; return showFound(); } const f = e.target.dataset.text; if (!f) return; M.o = { ...M.o, [f]: e.target.value }; const c = e.target.closest('.row').querySelector('.count'); if (c) c.textContent = e.target.value.length + '/' + NOTE; });
veil.addEventListener('focusin', e => { if (T && e.target.matches('input,select')) { if (!commit()) return; T = null; pad(); $('.pad', veil).style.height = '0'; draw(); $$('.eb.on', veil).forEach(b => b.classList.remove('on', 'sel')); } });

/* ---------- buttons ---------- */
function saveNote() { const o = picked(), t = noting.text.replace(/\s+/g, ' ').trim().slice(0, NOTE), on = noting.on; noting = null; if (o && (o.note !== t || o.noteOn !== on)) put({ ...o, note: t, noteOn: !!t && on }); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || veil.contains(b) || keys.contains(b) || list.contains(b)) return; const d = b.dataset, a = d.act, o = picked(), pp = piano(); if (b === dropEl) { if (noting) saveNote(); if (T && !finish()) return; return openKinds(); } shutKinds(); if (d.shelf) { shelf(d.shelf); return render(); }
  if (d.spot) { if (S.spot !== d.spot) { S.spot = d.spot; refit(); } return render(); } if (d.size) { if (pp && pp.size !== d.size) swapP(P.plain(d.size)); return render(); }
  if (d.num && d.src === 'box') { if (noting) saveNote(); return type2(d.num, d.part, 'box'); } if (T && !finish()) return; if (noting && !/^note/.test(a || '')) saveNote();
  if (b.id === 'fit') { refit(); return render(); } if (!a) return;
  if (b.getAttribute('aria-disabled') === 'true') { if (a === 'undo' || a === 'redo') tell('Nothing to ' + a + '.'); else if (a === 'turn' && o) tell(o.lockP ? 'Position is locked. Tap Position to unlock it.' : `A ${low(o)} is the same both ways.`, o.lockP); return render(); }
  if (a === 'undo') walk(S.undo, S.redo, a); else if (a === 'redo') walk(S.redo, S.undo, a); else if (a.startsWith('room:')) { if (a.slice(5) !== S.room) { S.undo.push(pack()); S.redo = []; S.room = a.slice(5); S.sel = null; refit(); tell(''); } } else if (a === 'clear') { change([], null); S.pianos = { ...S.pianos, [S.room]: [] }; tell('Cleared. Undo brings them back.'); }
  else if (pp) { if (a === 'menu') { M = { o: { ...pp }, piano: 1 }; menu(); const h = $('.sheet', veil); h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } else if (a === 'quarter') { const q = P.spin(floor(), pp, 90) || P.settle(floor(), P.turn(pp, 90, P.middle(pp))); if (q) drop(q); else tell('No room to turn it here.', 1); } else if (a === 'del') { changeP(saved().filter(q => q.id !== pp.id), null); tell(pp.name + ' deleted. Undo brings it back.'); } }
  else if (o) {
    if (a === 'menu') { M = { o: { ...o } }; menu(); const h = $('.sheet', veil); h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } else if (a === 'turn') { const n = D.turnNext(o); put(n); const t = tightText(n); tell(t, !!t); } else if (a === 'del') { change(ops().filter(q => q.id !== o.id), null); tell(title(o) + ' deleted. Undo brings it back.'); }
    else if (a === 'copy') { const { id, ...rest } = o, n = D.make(o.k, { ...rest, lockP: false, lockS: false }); if (add(n, 1) === null) tell('No wall has room for a copy.', 1); } else if (a === 'lockP' || a === 'lockS') { put({ ...o, [a]: !o[a] }); tell(''); } else if (a === 'show') put({ ...o, show: !o.show });
    else if (a === 'note') { noting = { text: o.note, on: o.note ? o.noteOn : true }; box.innerHTML = ''; render(); const t = $('#noteText'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); return; } else if (a === 'noteOn') { noting.on = !noting.on; b.setAttribute('aria-checked', noting.on); return; } else if (a === 'noteNo') noting = null; else if (a === 'noteYes') saveNote();
  }
  render();
});
box.addEventListener('input', e => { if (e.target.id === 'noteText' && noting) { noting.text = e.target.value.slice(0, NOTE); $('#noteCount').textContent = noting.text.length + '/' + NOTE; } });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) { if (e.key === 'Escape' && noting) { noting = null; render(); } if (e.key === 'Enter' && noting) { e.preventDefault(); saveNote(); render(); } return; }
  if (T) { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('back'); else if (e.key === 'Tab') next(); else if (e.key === 'Enter') finish(); else if (e.key === 'Escape') { T = null; show(); } else return; return e.preventDefault(); }
  if (M) { if (e.key === 'Escape') shut(0); if (e.key === 'Tab') { const f = $$('button,input,select', veil), i = f.indexOf(document.activeElement), n = i < 0 ? (e.shiftKey ? f.length - 1 : 0) : i + (e.shiftKey ? -1 : 1); if (i < 0 || n < 0 || n >= f.length) { e.preventDefault(); f[(n + f.length) % f.length].focus(); } } return; }
  if (e.key === 'Escape' && !kindsEl.hidden) { shutKinds(); return dropEl.focus(); } const pp = piano(); if (pp && !(e.ctrlKey || e.metaKey)) { const n = e.shiftKey ? 12 : 1, m = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key], slide = e.target.id === 'strip'; let q = null; if (slide && m) q = P.spin(floor(), pp, (m[0] || -m[1]) > 0 ? e.shiftKey ? 15 : 1 : e.shiftKey ? -15 : -1); else if (m) q = P.push(floor(), { ...pp, x: pp.x + m[0], y: pp.y + m[1] }); else if (/^r$/i.test(e.key)) q = P.spin(floor(), pp, e.shiftKey ? -5 : 5); else if (e.key === 'Delete' || e.key === 'Backspace') { changeP(saved().filter(k => k.id !== pp.id), null); e.preventDefault(); return render(); } else if (e.key === 'Escape') { S.sel = null; return render(); } if (q) { putP(q); e.preventDefault(); render(); } if (q || m) return; }
  const z = e.ctrlKey || e.metaKey, o = picked(), k = e.key.toLowerCase(); if (z && k === 'z') { walk(e.shiftKey ? S.redo : S.undo, e.shiftKey ? S.undo : S.redo, e.shiftKey ? 'redo' : 'undo'); e.preventDefault(); return render(); }
  if (!o) return; if (e.key === 'Escape') { S.sel = null; render(); } else if (e.key === 'Delete' || e.key === 'Backspace') { change(ops().filter(q => q.id !== o.id), null); render(); } else if (/^Arrow/.test(e.key) && !o.lockP) { const w = W()[o.w], v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], c = Math.sign(v[0] * w.ux + v[1] * w.uy), [x, y] = D.spanOf(W(), ops(), o); if (c) { put({ ...o, pos: D.clamp(o.pos + c * (e.shiftKey ? 6 : .5), x, y - o.wd) }); e.preventDefault(); render(); } }
});

/* ---------- start ---------- */
$('[data-spin="-1"]').innerHTML = ic('ccw'); $('[data-spin="1"]').innerHTML = ic('cw'); $('[data-act=undo]').innerHTML = ic('undo'); $('[data-act=redo]').innerHTML = ic('redo'); $('#fit').innerHTML = ic('fit');
new ResizeObserver(() => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || w === size.w && h === size.h) return; const turn = Math.abs(w - size.w) > 1 || !cam, typing = document.activeElement && document.activeElement.matches('input,textarea'); size = { w, h }; if (turn || !typing && Math.abs(h - (home ? home.h : h)) > 90) { refit(); home.h = h; } render(); }).observe(stage);
const state = () => ({ room: S.room, sets: S.sets, pianos: S.pianos, shelf: S.shelf, spot: S.spot }), wake = s => { if (!s || !s.sets) return; Object.assign(S, s); if (S.spot !== 'near') S.spot = 'under'; D.seen(Math.max(0, ...Object.values(S.sets).flat().map(o => +o.id.slice(1) || 0))); shelf(S.shelf); refit(); render(); };
try { const hot = window.claude && window.claude.hot; if (hot) { hot.snapshot && hot.snapshot(state); if (typeof hot.ready === 'function') hot.ready(wake); else wake(hot.data); } } catch {}
document.fonts.ready.then(() => { known.clear(); Promise.all(['500 16px Figtree', '600 11px Figtree', '700 11px Figtree', '700 11px "OWL Signs"'].map(f => document.fonts.load(f, '1′'))).then(() => { known.clear(); render(); }); });
window.mock = { S, D, P, Find, Guides, lit, floor, piano, pianos, bad, inDoor, shelf, RATE, marks, nextMark, get cam() { return cam; }, get shown() { return shown; }, get T() { return T; }, get M() { return M; }, get g() { return g; }, render, refit, reset() { S.sets = start(); S.pianos = none(); S.spot = 'under'; sayEnd = 0; lastTap = null; shelf('pianos'); shutKinds(); g = null; F = null; S.undo = []; S.redo = []; S.sel = null; S.last = {}; S.room = 'square'; T = null; M = null; noting = null; tell(''); menu(); refit(); render(); } };
}

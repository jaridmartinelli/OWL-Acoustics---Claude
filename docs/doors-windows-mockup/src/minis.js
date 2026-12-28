/* The small pictures on "What changes". Each one is cut out of the real chart, drawn by the same code, so it always shows what the page does. */
const MINIS = measure => {
  const D = DW, W = D.walls('square'), T = D.T, S0 = 1.777, N = v => +v.toFixed(1), L = W[2].len;
  const ring = (x, y, r = 17, ry = r) => `<ellipse class="spot" cx="${N(x)}" cy="${N(y)}" rx="${r}" ry="${ry}"/>`, cut = (svg, x, y, w, h, over = '') => `<svg class="chart mini" viewBox="${N(x)} ${N(y)} ${N(w)} ${N(h)}" aria-hidden="true">${svg}${over}</svg>`;
  /* one piece on the bottom wall; at S0 the room's inside runs from x 54 to 334 and its bottom wall from y 308.6 to 316.6 */
  const shot = (o, v = {}) => { const s = v.s || S0, walls = v.W || W, cam = { s, px: -T, py: -T, ox: 46, oy: 46 }, r = D.draw({ W: walls, ops: v.ops || [o], cam, w: 388, h: 420, free: v.free || { x0: 0, y0: 0, x1: 388, y1: 420 }, sel: v.held || v.idle ? null : o.id, held: v.held ? { mode: 'new', id: o.id, hit: v.line === undefined ? null : { line: v.line }, ...v.held } : null, others: v.others || 'stay', names: false, measure, bare: v.bare, plain: v.plain, keep: v.keep }); return { ...r, cam, label: (c, t) => r.labels.find(l => l.cls === c && (!t || l.text === t)) }; };
  const door = D.make('door', { w: 2, pos: 63 }), free = shot(door, { held: {} }), go = shot(door), hidden = shot(door, { others: 'hide' }), named = shot(door, { held: {}, others: 'hide', keep: e => e.cls === 'name' || e.me }), P0 = { plain: 1 }, pFree = shot(door, { ...P0, held: {} }), pLine = shot(door, { ...P0, held: {}, line: L / 2 }), pGo = shot(door, P0), pBare = shot(door, { ...P0, bare: 1 }), w = 156, h = 112, X = 116;

  /* a phone in outline, to show where on the screen a thing is */
  const box = (x, y, a, b, c, r = 3) => `<rect class="${c}" x="${x}" y="${y}" width="${a}" height="${b}" rx="${r}"/>`, phone = (picked, over = '') => cut(box(33, 3, 90, 124, 'k-in', 10) + box(33, 3, 90, 124, 'k-line', 10) + [0, 1, 2].map(i => box(39 + i * 26, 8, 23, 6, i ? 'k-tile' : 'k-soft')).join('') + [0, 1, 2, 3, 4, 5].map(i => box(108, 19 + i * 13, 11, 10, 'k-tile')).join('') + box(47, 58, 46, 34, 'k-wall', 0) + (picked ? `<path class="k-hot" d="M63 92h14"/>` : `<path class="k-line" d="M63 92h14"/>`) + (picked ? box(37, 19, 48, 26, 'k-in') + box(37, 19, 48, 26, 'k-line') + box(41, 23, 18, 4, 'k-bar', 1) + [0, 1, 2, 3].map(i => box(41 + i * 10.500, 30, 8.500, 6, 'k-tile', 1)).join('') + box(41, 39, 22, 3, 'k-soft', 1) : '') + (picked ? [0, 1, 2, 3, 4] : [0, 1, 2]).map((i, _, a) => box(38 + i * (80 / a.length), 107, 80 / a.length - 3, 14, 'k-tile')).join(''), 0, 0, 156, 130, over);
  /* the size box, at its real size */
  const sizes = cut(box(8, 10, 140, 96, 'k-in', 10) + box(8, 10, 140, 96, 'k-line', 10) + `<text class="w" x="33" y="32">Door</text>` + box(104, 18, 36, 20, 'k-tile', 6) + `<text class="n" x="122" y="32">Edit</text>` + ['2 ft', '7½ in', '6 ft', '6¾ in'].map((t, i) => box(16 + i * 31.500, 45, 28.500, 22, 'k-line', 5) + `<text class="n" x="${30.200 + i * 31.500}" y="60">${t}</text>`).join('') + box(16, 78, 13, 13, 'k-line', 3) + `<text class="n" x="81" y="88">Show Measurement</text>`, 0, 0, 156, 112, ring(33, 28, 22, 13));
  const P = { undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', turn: 'M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', open: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.700-1.500', del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500', sq: 'M4 5h16v14H4z', slant: 'M4 5h9l7 6v8H4z' };
  const tiles = (list, over = '') => { const a = 150 / list.length; return cut(list.map(([k, c = '', bg = 'k-tile'], i) => box(N(3 + i * a + 1.500), 8, N(a - 3), 44, bg, 9) + `<path class="ink ${c}" transform="translate(${N(3 + i * a + a / 2 - 10.800)} 19.200) scale(.9)" d="${P[k]}"/>`).join(''), 0, 0, 156, 60, over); };
  const name = named.label('name'), row = (n, a, b, more) => ({ name: n, figs: [[...a, 'Held'], [...b, 'Let go']], ...more }), top = (r, on = 1) => cut(r.svg, 134, 12, 120, 84, on ? ring(194, 28, 27, 11) : '');
  const states = [
    row('Piece', [cut(pFree.svg, X, 284, w, h), 'Plain colors'], [cut(pBare.svg, X, 284, w, h), 'Blue, with an outline']),
    { name: 'Door that swings out', figs: [[cut(shot(door, { ...P0, idle: 1 }).svg, X, 284, w, h), 'Faint, with no swing line', 'Not picked'], [cut(pGo.svg, X, 284, w, h), 'The swing line shows', 'Held or picked']] },
    row('Its name', [cut(named.svg, X, 226, w, h, ring(name.x, name.y - 1, name.w / 2 + 9, 9)), 'Beside it'], [sizes, 'In the box, top left']),
    row('Handles', [cut(pFree.svg, X, 284, w, h), 'None'], [cut(pGo.svg, X, 284, w, h), 'Arrows at both ends, plus the round one']),
    row('Wall lines', [cut(pFree.svg, 30, 30, w, h, ring(118, 54, 30, 11)), 'Fade back'], [cut(pGo.svg, 30, 30, w, h, ring(118, 54, 30, 11)), 'Back to normal']),
    row('Dashed line', [cut(pLine.svg, X, 256, w, h, ring(194, 282, 11, 22)), 'Shows while the middle or an edge lines up'], [cut(pBare.svg, X, 256, w, h), 'Gone']),
    row('Numbers on that wall', [cut(free.svg, 44, 256, 300, 67), 'Gap, width, gap. They change as you move'], [cut(go.svg, 44, 256, 300, 67), 'They stay. The width turns into the badge'], { long: 1 }),
    { name: 'Numbers outside', figs: [[top(free), 'Stay', 'Held'], [top(go), 'Stay', 'Let go'], [top(hidden, 0), 'Gone, if the switch says Hide', 'Let go']] },
    row('Box, top left', [phone(0), 'Hidden'], [phone(1, ring(61, 32, 31, 19)), 'Name, sizes, Edit, Show Measurement, note']),
    row('Buttons', [tiles([['sq', 'hot', 'k-sel'], ['slant'], ['del']]), 'Room buttons, as before'], [tiles([['turn'], ['copy'], ['open'], ['open'], ['del', 'red']]), 'Turn, Copy, Position, Size, Delete']),
    row('Undo', [tiles([['undo', 'dim'], ['redo', 'dim']], ring(39, 30, 20)), 'Nothing yet'], [tiles([['undo'], ['redo', 'dim']], ring(39, 30, 20)), 'One step back']),
    row('View', [phone(0, ring(70, 75, 33, 26)), 'Never moves'], [phone(1, ring(70, 75, 33, 26)), 'Never moves']),
  ];

  /* the round handle of every type, and what pulling it does: the dashed ring is where it was, the arrow is the pull */
  const far = { x0: -900, y0: -900, x1: 1800, y1: 1800 }, turned = t => {
    const o = D.make(t.k, { w: 2 }), s = Math.min(S0, 92 / o.wd); o.pos = (L - o.wd) / 2; if (t.k === 'garage') o.ht = 46;
    const cam = { s, px: -T, py: -T, ox: 46, oy: 46 }, grip = q => D.pads(W, q, cam, far).find(p => p.t === 'grip'), g = t.grip ? grip(o) : null, ways = [], wall = D.sc(cam, D.at(W[2], L / 2, -T / 2));
    if (t.turns === 4 || t.turns === 2 && t.k !== 'pocket') ways.push([{ ...o, side: -o.side }, 'Flips the side']); if (t.turns === 4 || t.k === 'pocket') ways.push([{ ...o, end: 1 - o.end }, t.k === 'pocket' ? 'Swaps the end it slides into' : 'Swaps the end']);
    for (const a of ways) { const n = grip(a[0]), l = Math.hypot(n.x - g.x, n.y - g.y); a.push(n, l < 5 ? [g, { x: g.x, y: wall.y + 46 }, 1] : l < 50 ? [{ x: (g.x + n.x) / 2 + (g.x > n.x ? 30 : -30), y: g.y + 27 }, { x: (g.x + n.x) / 2 + (g.x > n.x ? -30 : 30), y: g.y + 27 }, 0] : [g, n, 1]); }
    const pts = [o, ...ways.map(a => a[0])].flatMap(q => [...D.symbol(q, T, 1 / s).flatMap(([, a]) => a.map(([d, z]) => D.sc(cam, D.at(W[2], d, z)))), ...D.pads(W, q, cam, far).flatMap(p => [{ x: p.x - 21, y: p.y - 21 }, { x: p.x + 21, y: p.y + 21 }])]).concat(ways.flatMap(a => a[3].slice(0, 2).map(p => ({ x: p.x, y: p.y + (p.y > wall.y ? 8 : -8) })))); let x0 = Math.min(...pts.map(p => p.x)) - 6, x1 = Math.max(...pts.map(p => p.x)) + 6, y0 = Math.min(...pts.map(p => p.y)) - 6, y1 = Math.max(...pts.map(p => p.y)) + 6; const k = 1.150, a = x1 - x0, b = y1 - y0; if (a < b * k) { x0 -= (b * k - a) / 2; x1 += (b * k - a) / 2; } else { y0 -= (a / k - b) / 2; y1 += (a / k - b) / 2; }
    const pic = (r, over) => cut(r.svg, x0, y0, x1 - x0, y1 - y0, over);
    return [[pic(shot(o, { s, plain: 1, free: far }), g ? ring(g.x, g.y, 23) : ''), t.grip || t.full || t.name], ...ways.map(([q, say, n, [p, e, from]]) => {
      const l = Math.hypot(e.x - p.x, e.y - p.y), ux = (e.x - p.x) / l, uy = (e.y - p.y) / l, on = Math.hypot(e.x - n.x, e.y - n.y) < 2 ? 22 : 0, st = from ? Math.hypot(p.x - n.x, p.y - n.y) < 5 ? 20 : 15 : 0, ax = e.x - ux * on, ay = e.y - uy * on;
      return [pic(shot(q, { s, plain: 1, free: far, held: { mode: 'grip', x: n.x, y: n.y } }), (from && st === 15 ? `<circle class="was" cx="${N(p.x)}" cy="${N(p.y)}" r="15"/>` : '') + `<path class="go" d="M${N(p.x + ux * st)} ${N(p.y + uy * st)}L${N(ax)} ${N(ay)}M${N(ax - ux * 9 - uy * 6)} ${N(ay - uy * 9 + ux * 6)}L${N(ax)} ${N(ay)}L${N(ax - ux * 9 + uy * 6)} ${N(ay - uy * 9 - ux * 6)}"/>`), say];
    })];
  };
  const handles = [...D.TYPES.filter(t => t.grip).map(t => ({ name: t.full || t.name, figs: turned(t), of: 3 })), { name: 'Window, opening, double pocket', about: 'arrows only, no round handle', figs: D.TYPES.filter(t => !t.grip).flatMap(turned), of: 3 }];

  /* a shallow room, so both long walls fit in one small picture */
  const low = D.walls([[0, 0], [157.5, 0], [157.5, 60], [0, 60]]), win = (more) => D.make('window', { w: 2, ...more }), strip = (o, line, more = [], over = () => '') => { const r = shot(o, { W: low, ops: [...more, o], held: {}, line, others: 'hide' }); return cut(r.svg, 34, 37, 320, 146, over(r)); }, both = (r, t) => r.labels.filter(l => l.text === t).map(l => ring(l.x, l.y, l.w / 2 + 6, 12)).join('');
  const one = (n, svg, t) => ({ name: n, figs: [[svg, t]] }), mid = win({ pos: 61 }), edge = win({ pos: 78.75 }), twin = win({ pos: 29.75 }), up = D.make('window', { w: 0, pos: 92.25 }), next = D.make('opening', { w: 2, pos: 126 }), even = win({ pos: 45.25 }), flush = win({ pos: 0 });
  const catches = [
    one('Middle of the wall', strip(mid, L / 2, [], () => ring(194, 165, 44, 13)), 'Dashed line through its middle'),
    one('An edge on the middle', strip(edge, L / 2, [], () => ring(194, 165, 13)), 'Dashed line at that edge'),
    one('In line with a piece on another wall', strip(twin, 47.5, [up], () => ring(249.6, 50, 44, 12) + ring(249.6, 165, 44, 13)), 'Dashed line through both'),
    one('Same gap on both sides', strip(even, undefined, [next], r => both(r, D.fmt(45.25))), 'The two numbers match'),
    one('A corner or the next piece', strip(flush, undefined, [], () => ring(334, 163, 15)), 'It sits flush'),
  ];
  return { states, handles, catches };
};
if (typeof module !== 'undefined') module.exports = { MINIS };

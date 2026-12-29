/* ---------- the five ways to add and delete points (mockup) ----------
   Injected into Room Lab E's own code (see build.mjs), so everything else is the real builder. Way 0 is today's version: every hook below
   then hands back exactly what the builder does itself. A "point" is a corner that someone added to a wall (k in the room rules).
   Rules shared by all five are in DESIGN.md. */
const WAY = (() => {
  Object.assign(PATHS, {
    ptadd: 'M2 18h6m8 0h6M8 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2.500v8M8 6.500h8', ptdel: 'M2 18h6m8 0h6M8 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0M9 3.500l6 6m0-6-6 6',
    ring: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 8v8M8 12h8', cross: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M9 9l6 6m0-6-6 6'
  });
  const NAMES = ['Today', 'Button', 'Plus', 'Drag', 'Bar', 'Tool'], mod = P.mod, now = () => performance.now();
  let way = 1, key = 'own', mark = null, tool = null, last = -1e9, bar = null, bin = null; const store = new Map();

  /* ---- the rooms ---- */
  const cut = (r, i, ...ts) => { for (const t of ts) { const w = P.walls(r), id = w[i].id; let at = t, j = i; for (;;) { const W = P.walls(r); if (at < W[j].len - .01) break; at -= W[j].len; j++; } void id; r = P.split(r, j, at).room; } return r; };
  const ROOMS = {
    own: ['Your room', () => { const r = cut(P.make([[0, 0], [319, 0], [319, 276], [0, 276]]), 2, 79); r.w[3].set = true; r.w[4].note = { text: 'Hello this is a test to see how long can', show: true }; return r; }],
    slant: ['Slanted wall', () => cut(P.make([[0, 0], [200, 0], [319, 130], [319, 276], [0, 276]]), 1, 72)],
    short: ['Very short wall', () => P.make([[0, 0], [319, 0], [319, 150], [301, 150], [301, 276], [0, 276]])],
    many: ['Several points on one wall', () => cut(P.make([[0, 0], [319, 0], [319, 276], [0, 276]]), 2, 60, 150, 168, 240)],
    door: ['Door close to a point', () => { let r = cut(P.make([[0, 0], [319, 0], [319, 276], [0, 276]]), 2, 120); r = P.addOpening(r, 'door', r.w[3].id, 4, {}).room; return P.addOpening(r, 'window', r.w[0].id, 130, {}).room; }]
  };

  /* ---- what a point is ---- */
  const act1 = () => way > 0 && S.style === 'fpc' && !buttons(), on = () => act1() && mode === 'plan' && !pen;
  const flat = (r, i) => { const W = P.walls(r), a = W[mod(i - 1, W.length)], b = W[i]; return Math.abs(a.ux * b.uy - a.uy * b.ux) < 1e-4 && a.ux * b.ux + a.uy * b.uy > 0; };
  const step = (r, i) => { const f = P.splitOf(r, i, true); return !!f && !f.flat; }, isPoint = (r, i) => i >= 0 && (!!r.p[i].k || step(r, i)), picked = () => { const r = F().room, i = sel && sel.t === 'c' ? cornerAt(r, sel.id) : -1; return isPoint(r, i) ? i : -1; };
  const back = w => w.ux < -1e-3 || Math.abs(w.ux) <= 1e-3 && w.uy < 0;                 // the wall runs from right to left, or upward, on the screen

  /* ---- where a new point lands: where you touched. The middle catches; otherwise it goes to a round size; never inside a door or window ---- */
  function open1(r, w) { const m = Math.max(P.MIN + .01, Math.min(6, w.len / 4)); let f = w.len > 2 * P.MIN + .5 ? [[m, w.len - m]] : []; for (const o of r.o) if (o.wall === w.id) f = f.flatMap(([a, b]) => [[a, Math.min(b, o.pos - 1)], [Math.max(a, o.pos + o.width + 1), b]]).filter(([a, b]) => b >= a); return f; }
  const clampTo = (f, v) => { let best = null; for (const [a, b] of f) { const c = P.clamp(v, a, b); if (best === null || Math.abs(c - v) < Math.abs(best - v)) best = c; } return best; };
  function land(r, w, raw, px = cam.s) {
    const f = open1(r, w), inside = v => f.some(([a, b]) => v >= a - 1e-6 && v <= b + 1e-6), mid = w.len / 2; if (!f.length) return null; if (Math.abs(raw - mid) * px < 10 && inside(mid)) return mid;
    let u = metric() ? 100 * CM : 12; for (const k of metric() ? [50, 10, 5, 1].map(v => v * CM) : [6, 3, 1]) if (k * px >= 5) u = k; const v = back(w) ? w.len - even(w.len - raw, u) : even(raw, u); return inside(v) ? v : clampTo(f, raw);
  }
  const near = (r, w, v) => on() ? clampTo(open1(r, w), v) : v;

  /* ---- adding and deleting ----
     The wall's whole length stays. If it was typed, the point remembers that (tw) and gives it back when it is deleted. */
  const same2 = (a, b) => Math.abs(a - b) < P.EPS;
  function split(r, i, t) {
    const g = P.split(r, i, t); if (!act1() || !g.room) return g; const k = P.known(r), W = P.walls(r), q = g.room;
    if (k[r.w[i].id] !== 'guess') q.p[i + 1].tw = { len: W[i].len, set: !!r.w[i].set }; r.w.forEach((w, j) => { if (j !== i && !w.set && k[w.id] === 'worked') (q.bk = q.bk || {})[w.id] = W[j].len; }); return g;   // bk: walls the room rules write down as typed when a wall is cut, though they were only worked out
  }
  function restore(q, id, tw, sure) {
    const w = wallOf(q, id); if (!w) return q; const W = P.walls(q), n = W.length;
    if (tw) { if (same2(w.len, tw.len)) { if (tw.set) q.w[w.i].set = true; else sure = true; } else for (const j of [w.i, (w.i + 1) % n]) if (q.p[j].k && !q.p[j].tw && flat(q, j)) { q.p[j].tw = tw; break; } }   // another point still cuts this wall: that one remembers the typed size now
    for (const v of W) if (q.bk && v.id in q.bk && same2(q.bk[v.id], v.len) && q.w[v.i].set) { q.w[v.i].set = false; if (P.known(q)[v.id] === 'guess') q.w[v.i].set = true; }
    if (sure && P.known(q)[id] === 'guess') { q.w[w.i].set = true; (q.bk = q.bk || {})[id] = w.len; } return q;
  }
  function drop(r, i) {
    const n = r.p.length, W = P.walls(r), a = W[mod(i - 1, n)], b = W[i], tw = r.p[i].tw;
    if (flat(r, i)) { const q = P.clone(r), k = P.known(r); delete q.p[i].k; delete q.p[i].tw; for (const v of [a, b]) if (q.bk && v.id in q.bk && same2(q.bk[v.id], v.len)) q.w[v.i].set = false; return { room: restore(P.tidy(q), a.id, tw, k[a.id] !== 'guess' && k[b.id] !== 'guess'), wall: a.id, at: a.len }; }   // only this point; others on the wall stay
    if (step(r, i)) { const g = P.join(r, i, true); if (!g.room) return g; const w = P.walls(g.room).find(w => w.id === a.id || w.id === b.id); return { room: restore(g.room, w ? w.id : '', tw), lost: g.lost, wall: w && w.id }; }   // a piece that was pulled out goes back
    if (n < 4) return { bad: { type: 'few' } }; const q = P.bank(r), A = r.p[mod(i - 1, n)], B = r.p[(i + 1) % n], L = Math.hypot(B.x - A.x, B.y - A.y), mine = [];   // a point that was pulled out: the wall runs straight between its neighbours, doors keep their distance to the far ends
    for (const o of q.o) { if (o.wall === b.id) { o.pos = L - (b.len - o.pos); o.wall = a.id; } else if (o.wall !== a.id) continue; mine.push(o); } mine.sort((x, y) => x.pos - y.pos); if (mine.some((o, k) => o.pos < -.01 || o.pos + o.width > L + .01 || k && o.pos < mine[k - 1].pos + mine[k - 1].width - .01)) return { bad: { type: 'fit' } };
    const wa = q.w.find(w => w.id === a.id), wb = q.w.find(w => w.id === b.id), text = [wa.note, wb.note].filter(k => k && k.text); if (text.length) wa.note = { text: [...new Set(text.map(k => k.text))].join(' · '), show: text.some(k => k.show) }; wa.set = false; delete wa.sl; delete wa.st; delete wa.dir; q.p.splice(i, 1); q.w.splice(i, 1);
    const t = P.tidy(q), bad = P.check(t); return bad ? { bad } : { room: restore(t, a.id, tw), wall: a.id };
  }
  const quick = () => now() - last < 450;                                                // a double press never adds or deletes twice
  function add(id, raw, o = {}) {
    if (quick()) return false; const r = F().room, w = wallOf(r, id), t = !w ? null : o.exact ? raw : land(r, w, raw, o.px); if (t === null) { tell('No space for a point on this wall.', true); return false; }
    const g = split(r, w.i, t); if (!g.room) { tell(WHY.cut, true); return false; } last = now(); mark = null; tick(14); sel = o.none ? null : { t: 'c', id: g.corner }; commit(g.room, { still: true }); if (!o.none) clearPoint(); tell(o.none ? 'Point added. Tap a wall for another one.' : 'Point added. Pull it to bend the wall.'); return true;
  }
  function del(id, o = {}) {
    if (quick()) return false; const r = F().room, i = cornerAt(r, id); if (!isPoint(r, i)) return false; const g = drop(r, i);
    if (g.bad) { tell({ few: WHY.few, fit: 'A door or window would not fit then. Move it first.' }[g.bad.type] || 'The room needs this point.', true); shakePoint = { id, t: now() }; draw(); return false; }
    last = now(); tick(14); sel = o.none || !g.wall ? null : { t: 'w', id: g.wall }; mark = g.at && sel ? { id: g.wall, raw: g.at, exact: true } : null; commit(g.room, { still: true }); if (sel) clearBox();
    tell(g.lost ? 'Point deleted, and the door or window on its short side wall. Undo brings them back.' : 'Point deleted. Undo brings it back.'); return true;
  }
  let shakePoint = null;
  // the picked point never sits under the size box; the view slides, the zoom stays
  function clearPoint() { const b = $('#edit'), i = picked(); if (i < 0 || !b || b.hidden) return; const p = pt(F().room.p[i]), y = b.offsetTop + b.offsetHeight + 30; if (p.x < b.offsetLeft + b.offsetWidth + 26 && p.y < y) { fly({ ...cam, oy: cam.oy + y - p.y }, 260); zoomed = true; } }
  // sliding a point along its wall leaves the doors where they are; it stops at a door
  function moved(r, i, x, y) {
    const q = P.moveCorner(r, i, x, y); if (!act1() || !r.p[i].k || !flat(r, i) || !flat(q, i)) return q; const A = P.walls(r), n = A.length, a = A[mod(i - 1, n)], b = A[i], L = P.walls(q)[mod(i - 1, n)].len;
    for (const o of q.o) { const w = r.o.find(k => k.id === o.id); if (w.wall !== a.id && w.wall !== b.id) continue; const at = w.wall === a.id ? w.pos : a.len + w.pos; if (at >= L - 1e-6) { o.wall = b.id; o.pos = at - L; } else { o.wall = a.id; o.pos = at; } } return q;
  }
  // a typed size for one piece slides its point; the whole wall keeps its length, unless the piece beside it was typed too
  function size(r, f, v) {
    if (!on()) return null; const W = P.walls(r), n = W.length, w = W.find(k => k.id === f.id); if (!w) return null; const can = [(w.i + 1) % n, w.i].filter(j => r.p[j].k && flat(r, j)), side = j => W[j === w.i ? mod(j - 1, n) : j];
    const own = sel && sel.t === 'c' ? can.find(j => r.p[j].id === sel.id) : undefined, j = own !== undefined ? own : can.find(j => !r.w[side(j).i].set); if (j === undefined) return null; const nb = side(j), rest = w.len + nb.len - v; if (rest < P.MIN) return own !== undefined ? { bad: { type: 'past' } } : null;
    const c = j === w.i ? P.along(w, w.len - v) : P.along(w, v), q = moved(r, j, c.x, c.y), bad = P.check(q); if (bad) return { bad }; q.w[w.i].set = true; const tw = r.p[j].tw; if (tw && Math.abs(tw.len - w.len - nb.len) < P.EPS) q.w[nb.i].set = true; return { room: q };
  }
  function fields() {
    if (!on() || !sel || sel.t !== 'c') return null; const r = F().room, i = cornerAt(r, sel.id); if (i < 0 || !r.p[i].k || !flat(r, i)) return null; const W = P.walls(r), a = W[mod(i - 1, W.length)], L = [{ k: 'len', id: a.id }, { k: 'len', id: W[i].id }]; if (back(a)) L.reverse(); return typing && !L.some(f => sameF(f, typing.f)) ? null : L;
  }
  function chip(f) { const L = f.k === 'len' && fields(), k = L ? L.findIndex(q => q.id === f.id) : -1; if (k < 0) return ''; const w = wallOf(F().room, f.id); return Math.abs(w.ux) > .4 ? ['Left part', 'Right part'][k] : ['Upper part', 'Lower part'][k]; }

  /* ---- what is drawn: a dot on every point you added, always ---- */
  const dotAt = (g, q, R) => { g.beginPath(); g.arc(q.x, q.y, R + 2.2, 0, 7); g.fillStyle = ink.floor; g.fill(); g.beginPath(); g.arc(q.x, q.y, R, 0, 7); g.fillStyle = ink.chain; g.fill(); };
  function paintW(g, r) {
    if (!act1()) return; const W = P.walls(r); if (tool === 'add') { g.save(); g.beginPath(); for (const w of W) line(g, pt(w.a), pt(w.b)); g.strokeStyle = ink.hot; g.lineWidth = 4; g.setLineDash([10, 7]); g.stroke(); g.restore(); }
    r.p.forEach((p, i) => { if (!isPoint(r, i)) return; const q = pt(p); if (shakePoint && shakePoint.id === p.id) { const t = now() - shakePoint.t; if (t < 400) { q.x += Math.sin(t / 22) * 5; draw(); } else shakePoint = null; } if (tool === 'del') { g.beginPath(); g.arc(q.x, q.y, 14, 0, 7); g.fillStyle = ink.floor; g.fill(); g.strokeStyle = ink.red; g.lineWidth = 2.5; g.stroke(); } dotAt(g, q, tool === 'del' ? 6 : 5.5); });
    if (bar && bar.t !== undefined && bar.mode === 'new') { const w = wallOf(r, bar.wall); if (w) hollow(g, pt(P.along(w, bar.t)), 9); }
  }
  const hollow = (g, q, R) => { g.save(); g.beginPath(); g.arc(q.x, q.y, R, 0, 7); g.fillStyle = ink.floor; g.fill(); g.setLineDash([4.4, 2.6]); g.strokeStyle = ink.hot; g.lineWidth = 2.6; g.stroke(); g.restore(); };
  function paintPad1(g, k) {
    if (k.tie) { const h = pads.find(p => p.fpc && Math.hypot(p.x - k.tie.x, p.y - k.tie.y) < 8), D = Math.hypot(k.x - k.tie.x, k.y - k.tie.y) || 1, e = h ? 17.5 : 5, from = { x: k.tie.x + (k.x - k.tie.x) * e / D, y: k.tie.y + (k.y - k.tie.y) * e / D }; g.save(); g.beginPath(); line(g, from, k); g.strokeStyle = k.kind === 'x' ? ink.red : ink.hot; g.lineWidth = 1.6; g.stroke(); g.restore(); } if (k.kind === 'ring') return hollow(g, k, 9);
    const col = k.kind === 'x' ? ink.red : ink.hot, R = 13, a = k.kind === 'x' ? 4.4 : 6; g.beginPath(); g.arc(k.x, k.y, R, 0, 7); g.fillStyle = ink.floor; g.fill(); g.strokeStyle = col; g.lineWidth = 2.2; g.stroke(); g.beginPath(); g.lineCap = 'round'; if (k.kind === 'x') { line(g, { x: k.x - a, y: k.y - a }, { x: k.x + a, y: k.y + a }); line(g, { x: k.x + a, y: k.y - a }, { x: k.x - a, y: k.y + a }); } else { line(g, { x: k.x - a, y: k.y }, { x: k.x + a, y: k.y }); line(g, { x: k.x, y: k.y - a }, { x: k.x, y: k.y + a }); } g.lineWidth = 2.6; g.stroke(); g.lineCap = 'butt';
  }
  // a handle that sits on a point keeps the dot in its middle, so a point never looks like a corner of the room
  function overPad(g, k) { if (!act1() || !k.fpc || k.t !== 'c') return; const r = room(), i = cornerAt(r, k.id); if (isPoint(r, i)) dotAt(g, k, 4.6); }
  const pad1 = (kind, id, q, tie) => { const B = 15, T = kind === 'ring' ? -1 : 23; return { t: 'way', way: 1, kind, id: kind + '|' + id, x: q.x, y: q.y, l: 26, h: 26, a: 0, m: null, dot: true, on: false, tie, box: [q.x - B, q.y - B, q.x + B, q.y + B], touch: [q.x - T, q.y - T, q.x + T, q.y + T] }; };
  const shift = (k, q) => { const dx = q.x - k.x, dy = q.y - k.y; k.x = q.x; k.y = q.y; for (const b of [k.box, k.touch]) { b[0] += dx; b[2] += dx; b[1] += dy; b[3] += dy; } };
  const SPOTS = [40, 84, 128, 172].flatMap(v => [0, -46, 46, -92, 92].map(s => [v, s])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));   // the nearest free place beside the wall
  function pads1(K, r, c) {
    if (!on() || drag) return K; if (tool) return []; const at = p => ({ x: c.ox + (p.x - c.px) * c.s, y: c.oy + (p.y - c.py) * c.s }), W = P.walls(r), n = W.length, d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const w = sel && sel.t === 'w' && W.find(k => k.id === sel.id); if (w && w.len * c.s < 74) K = K.filter(k => k.t !== 'w');   // no room for the middle handle: the wall itself still slides
    if (way === 1 && w) { const t = ringAt(r, w); if (t !== null) { const q = at(P.along(w, t)), m = K.find(k => k.t === 'w'); if (m && d(m, q) < 34) { const o = [t - 38 / c.s, t + 38 / c.s].filter(v => v * c.s > 40 && (w.len - v) * c.s > 40).sort((a, b) => Math.abs(a - w.len / 2) - Math.abs(b - w.len / 2))[0]; if (o === undefined) K = K.filter(k => k !== m); else shift(m, at(P.along(w, o))); } if (K.every(k => k.t !== 'c' || d(k, q) > 24)) K = [...K, pad1('ring', w.id, q)]; else { const e = at(P.along(w, t, -34 / c.s)); K = [...K, pad1('ring', w.id, e, q)]; } } }
    if (way !== 2) return K; const e = $('#edit'), eb = e && !e.hidden ? [e.offsetLeft - 14, e.offsetTop - 14, e.offsetLeft + e.offsetWidth + 14, e.offsetTop + e.offsetHeight + 14] : null, A = free(), out = K.slice();
    const ok = q => out.every(k => d(k, q) > (k.fpc ? 34 : 45)) && q.x > A.x0 + 12 && q.x < A.x1 - 12 && q.y > A.y0 + 10 && q.y < A.y1 - 12 && !(eb && q.x > eb[0] && q.x < eb[2] && q.y > eb[1] && q.y < eb[3]);
    const put = (kind, id, q, nn, u) => { const over1 = z => K.some(k => { if (d(k, q) < 8) return false; const L = d(z, q) || 1, t = P.clamp(((k.x - q.x) * (z.x - q.x) + (k.y - q.y) * (z.y - q.y)) / L / L, 0, 1); return Math.hypot(k.x - q.x - (z.x - q.x) * t, k.y - q.y - (z.y - q.y) * t) < 19; });
      for (const clean1 of [true, false]) for (const [v, s] of SPOTS) { const z = { x: q.x + nn.x * v + u.x * s, y: q.y + nn.y * v + u.y * s }; if (ok(z) && !(clean1 && over1(z))) { out.push(pad1(kind, id, z, q)); return; } } };   // first a place whose line crosses no handle
    const pts = []; if (w) for (const i of [w.i, (w.i + 1) % n]) if (isPoint(r, i)) pts.push(i); if (sel && sel.t === 'c') { const i = cornerAt(r, sel.id); if (isPoint(r, i)) pts.push(i); }
    const spots = []; if (w) { if (w.len * c.s >= 140) for (const f of [.25, .75]) { const t = land(r, w, w.len * f, c.s); if (t !== null && spots.every(v => Math.abs(v - t) * c.s > 45) && ok(at(P.along(w, t)))) { spots.push(t); out.push(pad1('plus', w.id + '|' + t, at(P.along(w, t)))); } } }
    for (const i of pts) { const a = W[mod(i - 1, n)], b = W[i], x = a.nx + b.nx, y = a.ny + b.ny, l = Math.hypot(x, y) || 1; put('x', r.p[i].id, at(r.p[i]), { x: x / l, y: y / l }, { x: b.ux, y: b.uy }); }
    if (w && !spots.length) { const t = land(r, w, w.len / 2, c.s); if (t !== null) put('plus', w.id + '|' + t, at(P.along(w, t)), { x: w.nx, y: w.ny }, { x: w.ux, y: w.uy }); } return out;
  }
  const ringAt = (r, w) => { if (!mark || mark.id !== w.id) mark = { id: w.id, raw: w.len / 2 }; return mark.exact && open1(r, w).some(([a, b]) => mark.raw >= a && mark.raw <= b) ? mark.raw : land(r, w, mark.raw); };

  /* ---- fingers on the plan ---- */
  const along1 = (w, x, y) => { const p = toWorld(x, y); return P.clamp((p.x - w.a.x) * w.ux + (p.y - w.a.y) * w.uy, 0, w.len); };
  function tap(h, q) {
    if (!on() || typing || clash) return false; const r = F().room;
    if (h && h.t === 'way') { const [k, id, t] = h.id.split('|'); if (k === 'plus') add(id, +t, { exact: true }); else if (k === 'x') del(id); return true; }
    if (tool) { unnote(); if (h && h.t === 'c') { const i = cornerAt(r, h.id), pt0 = isPoint(r, i); if (tool === 'del') { if (pt0) del(h.id, { none: true }); else tell('That is a corner of the room, not a point. Points have a dot.', true); return true; } if (pt0 && Math.hypot(pt(r.p[i]).x - q.ax, pt(r.p[i]).y - q.ay) < 16) { tell('There is a point here already.', true); return true; } }
      if (tool === 'del') { let best = -1, low = 30; r.p.forEach((p, i) => { const z = pt(p), d = Math.hypot(z.x - q.ax, z.y - q.ay); if (d < low && isPoint(r, i)) { low = d; best = i; } }); if (best >= 0) del(r.p[best].id, { none: true }); else tell(r.p.some((p, i) => isPoint(r, i)) ? 'Tap a dot to delete that point.' : 'There are no points left to delete.', true); return true; }
      if (h && h.t === 'o') { tell('A door or window is there. Tap the wall beside it.', true); return true; } const p = toWorld(q.ax, q.ay), T = thick(r); let best = null; for (const w of P.walls(r)) { const u = (p.x - w.a.x) * w.ux + (p.y - w.a.y) * w.uy, v = (p.x - w.a.x) * w.nx + (p.y - w.a.y) * w.ny, d = Math.hypot(u - P.clamp(u, 0, w.len), v + T / 2) * cam.s; if (d < 26 && (!best || d < best.d)) best = { w, u, d }; }
      if (best) add(best.w.id, best.u, { none: true }); else tell('Tap a wall to add a point there.', true); return true; }
    if (way === 1 && h && h.t === 'w') { const w = wallOf(r, h.id); unnote(); if (!sel || sel.id !== h.id) { choose({ t: 'w', id: h.id }); alone = ''; } mark = { id: h.id, raw: along1(w, q.ax, q.ay) }; tick(6); refresh(); say(pickName()); return true; }
    if (h && h.t === 'c' && sel && sel.id === h.id && picked() >= 0) { tick(6); return true; }   // nothing to type on the canvas: its sizes are in the box
    return false;
  }
  function startDrag1(h, x0, y0, p0, go, show) {
    if (!on()) return undefined; const r = F().room; if (tool && !(tool === 'add' && h && h.t === 'c' && isPoint(r, cornerAt(r, h.id)))) return h ? startDrag(null, x0, y0) : undefined; if (!h || h.t !== 'way') return undefined;
    const [k, id, t] = h.id.split('|'); if (k !== 'plus') return startDrag(null, x0, y0); const g = split(r, wallOf(r, id).i, +t); if (!g.room) return null; live = g.room; last = now(); tick(14); return startCorner({ t: 'c', id: g.corner, free: true }, g.room, p0, go, show);   // pulling a + makes the point and moves it in one go: one step to undo
  }

  /* ---- 3 Drag: the bin over the buttons while a point is held ---- */
  const holds = () => way === 3 && on() && drag && drag.k === 'corner' && isPoint(F().room, cornerAt(F().room, drag.id));
  function over(e) {
    if (!holds()) return false; const b = binBox().getBoundingClientRect(), was = drag.bin; drag.bin = e.clientX > b.left - 4 && e.clientX < b.right + 4 && e.clientY > b.top - 10 && e.clientY < b.bottom + 24; if (drag.bin !== was) { tick(drag.bin ? 16 : 6); place(); } if (!drag.bin) return false;
    edge = null; guides = []; const g = drop(F().room, cornerAt(F().room, drag.id)); live = g.room || null; draw(); return true;
  }
  const noEdge = f => holds() && (app.clientWidth > stage.clientWidth + 40 ? (S.hand === 'l' ? f.x < EDGE : f.x > stage.clientWidth - EDGE) : f.y > free().y1 - EDGE);
  function dropped(d, gone) { if (!d || !d.bin) return false; drag = null; live = null; guides = []; if (gone) refresh(); else if (!del(d.id)) refresh(); return true; }
  const binBox = () => { if (!bin) { bin = document.createElement('div'); bin.id = 'wbin'; bin.hidden = true; bin.innerHTML = ic('del') + '<span></span>'; dock.append(bin); } return bin; };

  /* ---- 4 Bar: the picked wall, laid out wide in the tray ---- */
  function run(r) { const W = P.walls(r), n = W.length; let i = -1; if (sel && sel.t === 'w') i = W.findIndex(w => w.id === sel.id); else if (sel && sel.t === 'c') i = cornerAt(r, sel.id); if (i < 0) return null; let a = i; const cutAt = j => r.p[j].k && flat(r, j); while (cutAt(a) && mod(a - 1, n) !== i) a = mod(a - 1, n); const out = [W[a]]; for (let j = (a + 1) % n; cutAt(j) && j !== a; j = (j + 1) % n) out.push(W[j]); let s = 0; const L = out.reduce((q, w) => q + w.len, 0), rows = out.map(w => { const q = { w, from: s, to: s += w.len }; return q; }); return { rows, L, back: back(out[0]) }; }
  function barHtml(r) {
    const R = run(r); if (!R) return ''; const f = v => (R.back ? 1 - v / R.L : v / R.L) * 100, pc = v => v.toFixed(3) + '%', wide = barW(); let h = '';
    for (const q of R.rows) { const a = Math.min(f(q.from), f(q.to)), b = Math.max(f(q.from), f(q.to)); if (sel && sel.t === 'w' && sel.id === q.w.id && R.rows.length > 1) h += `<i class="in" style="left:${pc(a)};width:${pc(b - a)}"></i>`; }
    for (const q of R.rows) for (const o of r.o) if (o.wall === q.w.id) { const a = f(q.from + o.pos), b = f(q.from + o.pos + o.width), l = Math.min(a, b), k = Math.abs(a - b); h += `<i class="op" style="left:${pc(l)};width:${pc(k)}">${k / 100 * wide > 44 ? kindOf(o.kind).name : ''}</i>`; }
    let edge0 = -1e9; const pts = R.rows.slice(1).map(q => ({ id: r.p[q.w.i].id, x: f(q.from) / 100 * wide })), cuts = [...R.rows.map(q => q.from), R.L], add0 = bar && bar.mode === 'new' && bar.t !== undefined && R.rows.find(q => q.w.id === bar.wall); if (add0) cuts.push(add0.from + bar.t); cuts.sort((a, b) => a - b);
    const labs = cuts.slice(1).map((v, k) => ({ v: v - cuts[k], m: f((v + cuts[k]) / 2) / 100 * wide })).sort((a, b) => a.m - b.m); for (const q of labs) { const t = fmt(metric() ? q.v : Math.round(q.v * 2) / 2), w = textW(t, 13, 700) + 6, x = P.clamp(q.m, w / 2 - 12, wide - w / 2 + 12); if (x - w / 2 < edge0) continue; edge0 = x + w / 2; h += `<b class="ln" style="left:${x.toFixed(1)}px">${frac(t)}</b>`; }
    for (const p of pts) h += `<i class="kn${sel && sel.id === p.id ? ' on' : ''}" style="left:${p.x.toFixed(1)}px"></i>`; if (add0) h += `<i class="kn new" style="left:${(f(add0.from + bar.t) / 100 * wide).toFixed(1)}px"></i>`;
    const X1 = pts.slice().sort((a, b) => a.x - b.x).map(p => ({ ...p, z: p.x })), gap = Math.min(46, (wide + 20) / Math.max(1, X1.length)); for (let k = 0; k < 40; k++) for (let j = 0; j < X1.length; j++) { if (j && X1[j].z - X1[j - 1].z < gap) { const m = (X1[j].z + X1[j - 1].z) / 2; X1[j - 1].z = m - gap / 2; X1[j].z = m + gap / 2; } X1[j].z = P.clamp(X1[j].z, 10, wide - 10); }
    for (const p of X1) { const dx = p.z - p.x, len = Math.hypot(dx, 18); h += `<i class="st" style="left:${p.x.toFixed(1)}px;height:${len.toFixed(1)}px;transform:rotate(${(-Math.atan2(dx, 18)).toFixed(3)}rad)"></i><button class="wx" data-act="way:x:${p.id}" aria-label="Delete this point" style="left:${p.z.toFixed(1)}px">${ic('cross')}</button>`; } return h;
  }
  const barW = () => Math.max(120, $('#tray').clientWidth - 28), barDraw = () => { const q = $('#wbar .rs'); if (q) q.innerHTML = barHtml(room()); };
  const barAt = (R, x) => { const b = $('#wbar').getBoundingClientRect(); let u = P.clamp((x - b.left) / b.width, 0, 1) * R.L; if (R.back) u = R.L - u; const q = R.rows.find(q => u <= q.to) || R.rows[R.rows.length - 1]; return { q, t: u - q.from, u, px: b.width / R.L }; };
  function down(e) {
    if (bar || way !== 4 || !on() || e.target.closest && !e.target.closest('#wbar') || e.target.closest('.wx')) return false; e.preventDefault(); handled = now(); if (quick()) return true; const r = F().room, R = run(r); if (!R) return true; const a = barAt(R, e.clientX), b = $('#wbar').getBoundingClientRect(); if (e.clientY > b.top + 74) return true;
    const kn = R.rows.slice(1).map(q => ({ id: r.p[q.w.i].id, d: Math.abs(q.from - a.u) * a.px })).sort((x, y) => x.d - y.d)[0]; unnote();
    if (kn && kn.d < 20) bar = { id: e.pointerId, mode: 'slide', point: kn.id, x: e.clientX, u: a.u }; else { const w = wallOf(r, a.q.w.id), t = land(r, w, a.t, a.px); if (t === null) { tell('No space for a point here.', true); return true; } bar = { id: e.pointerId, mode: 'new', wall: w.id, t, px: a.px }; } tick(6); barDraw(); draw(); return true;
  }
  function move(e) {
    if (!bar || e.pointerId !== bar.id) return false; e.preventDefault(); const r = F().room; if (bar.mode === 'new') { const R = run(r), a = barAt(R, e.clientX), t = land(r, a.q.w, a.t, a.px); bar.off = e.clientY > $('#wbar').getBoundingClientRect().bottom + 30 || e.clientY < $('#wbar').getBoundingClientRect().top - 40; if (t !== null) { bar.wall = a.q.w.id; bar.t = bar.off ? undefined : t; } barDraw(); draw(); return true; }
    if (!bar.go && Math.abs(e.clientX - bar.x) < 6) return true; if (!bar.go) { bar.go = true; sel = { t: 'c', id: bar.point }; drag = { k: 'bar', base: base() }; } const R = run(r), i = cornerAt(r, bar.point), W = P.walls(r), a = W[mod(i - 1, W.length)], b = W[i], px = barAt(R, e.clientX).px, dx = (e.clientX - bar.x) / px * (R.back ? -1 : 1), L = a.len + b.len; let v = P.clamp(a.len + dx, P.MIN + 1, L - P.MIN - 1), u = metric() ? 1 * CM : 1; for (const k of metric() ? [10, 50].map(v => v * CM) : [3, 6, 12]) if (u * px < 4) u = k; if (Math.abs(v - L / 2) * px < 7) v = L / 2; else v = back(a) ? L - even(L - v, u) : even(v, u); const c = P.along(a, v), q = moved(r, i, c.x, c.y); if (!P.check(q)) live = q; barDraw(); draw(); return true;
  }
  function up(e, gone) {
    if (!bar || e.pointerId !== bar.id) return false; const b = bar, r = live; bar = null; handled = now(); if (b.mode === 'slide') { drag = null; live = null; if (b.go) { if (!gone && r) commit(r, { still: true }); else refresh(); } else { choose({ t: 'c', id: b.point }); clearPoint(); say('Point'); } return true; } if (gone || b.off || b.t === undefined) { refresh(); draw(); return true; } add(b.wall, b.t, { exact: true }); return true;
  }

  /* ---- the buttons ---- */
  const corner1 = (r, i) => { const a = P.angle(r, i), sq = Math.abs(a % 180 - 90) < .05; return [tile('cut', 'slant', 'Slant'), sq ? tile('alone', 'free', 'Move alone', { on: alone === sel.id }) : tile('square', 'corner', 'Make square')]; };
  const restTray = () => { const s = sel; sel = null; try { return tray(); } finally { sel = s; } }, leg = (...L) => `<div class="wleg">${L.map(([i, c, t]) => `<span><svg viewBox="0 0 24 24" aria-hidden="true" style="color:var(--${c})"><path d="${PATHS[i]}"/></svg>${t}</span>`).join('')}</div>`;
  function tray1(r) {
    if (!on()) return null; if (tool) return [tile('way:done', 'check', 'Done')]; if (!sel || !/^[wc]$/.test(sel.t)) return null; const i = sel.t === 'c' ? cornerAt(r, sel.id) : -1; if (sel.t === 'c' && i < 0) return [];
    if (sel.t === 'c' && !isPoint(r, i)) return [...corner1(r, i), tile('del', 'del', 'Delete corner', { red: 1, dead: !canDrop(r) })];
    if (sel.t === 'c') { const bent = !flat(r, i) ? corner1(r, i) : []; if (way === 1) return bent.length ? [...bent, tile('way:del', 'ptdel', 'Delete point', { red: 1 })] : [tile('way:add', 'ptadd', 'Add point', { dead: true }), tile('way:del', 'ptdel', 'Delete point', { red: 1 })];
      if (way === 2) return [...bent, ...(bent.length ? [] : [leg(['cross', 'red', 'deletes this point'])])]; if (way === 3) return [...bent, tile('way:del', 'del', `Delete point<small>${bent.length ? 'or drag its dot here' : 'Tap, or drag the dot here'}</small>`, { red: 1 })]; if (way === 4) return bent.length ? [...bent, tile('way:del', 'ptdel', 'Delete point', { red: 1 })] : [barTile(r)]; return bent.length ? bent : restTray(); }
    const w = wallOf(r, sel.id), gone = !P.splitOf(r, w.i) && canDrop(r) ? [tile('del', 'del', 'Delete wall', { red: 1 })] : [], room1 = open1(r, w).length > 0;
    if (way === 1) return [tile('way:add', 'ptadd', 'Add point', { carry: 'corner', dead: !room1 }), tile('way:del', 'ptdel', 'Delete point', { red: 1, dead: true }), ...gone]; if (way === 2) { const pts = [w.i, (w.i + 1) % r.p.length].some(j => isPoint(r, j)); return [leg(['ring', 'hot', 'adds a point'], ...(pts ? [['cross', 'red', 'deletes a point']] : [])), ...gone]; }
    if (way === 3) return [piece('corner', 'ptadd', 'Point<small>Drag it onto a wall</small>', { name: 'Point: drag it onto a wall, or tap to put it in the middle' }), ...gone]; if (way === 4) return [barTile(r), ...gone]; return gone.length ? gone : restTray();
  }
  const barTile = r => `<div id="wbar" role="group" aria-label="The picked wall, laid out wide. Tap it to add a point."><div class="wt"></div><div class="rs">${barHtml(r)}</div></div>`;
  const shapes = L => !act1() ? L : way === 3 ? [piece('corner', 'ptadd', 'Point'), ...L.slice(0, -1)] : L.slice(0, -1);
  // tapping the Point tile: the middle of the picked wall, or of the longest one
  function put() { if (!act1()) return false; const r = F().room, W = P.walls(r), w = sel && sel.t === 'w' ? wallOf(r, sel.id) : W.filter(w => open1(r, w).length).sort((a, b) => b.len - a.len)[0]; if (w) add(w.id, w.len / 2); return true; }
  function hint1() {
    if (!act1() || mode !== 'plan' || pen || clash) return ''; if (typing) { const c = chip(typing.f); return c ? c + ' of this wall' : ''; } if (carry) return carry.kind === 'corner' ? 'Let go at a wall.' : ''; if (drag && drag.bin) return 'Let go to delete the point.'; if (holds()) return 'Drop it on the bin to delete it.';
    if (tool) return tool === 'add' ? 'Tap a wall. Each tap adds a point there.' : 'Tap a dot. Each tap deletes that point.'; if (!sel || !/^[wc]$/.test(sel.t)) return ''; const r = F().room, i = picked(), w = sel.t === 'w' && wallOf(r, sel.id);
    if (w) return ['', 'Add point puts a point at the ring. Tap the wall to move the ring.', [w.i, (w.i + 1) % r.p.length].some(j => isPoint(r, j)) ? 'Tap + to add a point. Tap × to delete one.' : 'Tap + to add a point, or pull it.', 'Drag Point to where you want it.', 'This is the wall. Tap it to add a point.', 'Pull a handle, or press Add point.'][way];
    if (i >= 0) return ['', 'Pull it to move it. Delete point takes it out.', 'Pull it to move it. Tap × to delete it.', 'Pull it to move it. Drop it on the bin to delete it.', 'Pull it to move it. Tap × to delete it.', 'Pull it to move it. Delete point takes it out.'][way]; return '';
  }

  /* ---- the strip at the top, and what is kept in step with every redraw of the buttons ---- */
  const bar0 = document.createElement('nav'); bar0.id = 'ways'; bar0.setAttribute('aria-label', 'Today, and five ways to add and delete points'); app.before(bar0);
  const pill = document.createElement('div'); pill.id = 'wpill'; pill.hidden = true; stage.append(pill);
  function before() { if (sel && sel.t === 'c' && cornerAt(room(), sel.id) < 0) sel = null; if (tool && (!on() || way !== 5)) tool = null; if (tool) sel = null; }
  function place() {
    keep(bar0, NAMES.map((n, k) => `<button class="w" data-act="way:go:${k}" aria-pressed="${k === way}">${k ? `<b>${k}</b>${n}` : `<b class="t">${n}</b>`}</button>`).join('') + `<button class="w o" data-act="way:rooms" aria-label="Room: ${ROOMS[key][0]}. Change it"><b>${ic('square')}</b>Room</button>`); app.dataset.way = way;
    pill.hidden = !(way === 5 && on() && !carry && !S.down && !typing && !clash); keep(pill, [['add', 'ptadd', 'Add point', ''], ['del', 'ptdel', 'Delete point', 'd']].map(([k, i, t, c]) => `<button class="${c}" data-act="way:tool:${k}" aria-pressed="${tool === k}">${ic(i)}${t}</button>`).join(''));
    const b = binBox(), h = holds(); b.hidden = !h; if (h) { const t = $('#tray').getBoundingClientRect(), d = dock.getBoundingClientRect(); Object.assign(b.style, { left: t.left - d.left + 'px', top: t.top - d.top + 'px', width: t.width + 'px', height: t.height + 'px' }); b.classList.toggle('hot', !!drag.bin); b.lastChild.textContent = drag.bin ? 'Let go to delete' : 'Delete point'; } hint();
  }
  function go(w, k, clean) {
    stopTyping(); unnote(); if (sheet) closeSheet(); store.set(way + '|' + key, { room: F().room, past: F().past, next: F().next }); way = w; key = k; tool = mark = bar = null; capHit = false; last = -1e9; const s = !clean && store.get(way + '|' + key) || { room: ROOMS[key][1](), past: [], next: [] };
    S.at = 0; Object.assign(F(), s); S.fresh = false; alone = ''; switched(); S.tab = 'shape'; refresh(); say(NAMES[way] + ', ' + ROOMS[key][0]);
  }
  const sheet1 = top => top('Try it on') + Object.entries(ROOMS).map(([k, [n]]) => bigB('way:room:' + k, k === key ? 'check' : 'square', n, `aria-current="${k === key}"`)).join('') + bigB('way:fresh', 'reset', 'Start this room over');
  function act2(x, y) {
    if (x === 'go') return go(+y, key); if (x === 'rooms') return openSheet('wayrooms'); if (x === 'room') return go(way, y); if (x === 'fresh') return go(way, key, true); if (!on()) return;
    if (x === 'add') { if (!sel || sel.t !== 'w') return tell('Tap a wall first. Then press Add point.', true); const w = wallOf(F().room, sel.id), t = ringAt(F().room, w); return t === null ? tell('No space for a point on this wall.', true) : add(w.id, t, { exact: true }); }
    if (x === 'del') { if (picked() < 0) return tell(F().room.p.some((p, i) => isPoint(F().room, i)) ? 'Tap a dot first. Then press Delete point.' : 'This room has no points to delete.', true); return del(sel.id); }
    if (x === 'x') return del(y); if (x === 'done') { tool = null; return refresh(); } if (x === 'tool') { if (y === 'del' && !tool && picked() >= 0) return del(sel.id); tool = tool === y ? null : y; sel = null; unnote(); tick(8); if (tool === 'del' && !F().room.p.some((p, i) => isPoint(F().room, i))) { tool = null; refresh(); return tell('This room has no points to delete.', true); } return refresh(); }
  }
  const first = a => { if (tool && !/^(undo|redo|way|fit)$/.test(a)) tool = null; };
  const remove1 = () => { if (!on() || !sel) return false; if (picked() >= 0) { del(sel.id); return true; } if (sel.t === 'w' && P.splitOf(F().room, wallOf(F().room, sel.id).i)) { tell('Tap a dot to pick a point, then delete that.', true); return true; } return false; };
  const start = () => { Object.assign(F(), { room: ROOMS.own[1](), past: [], next: [] }); S.fresh = false; S.fit.told = true; };   // the builder's own message about learning the thumb would cover the first hints
  return { split, near, tray: tray1, shapes, put, pads: pads1, paint: paintW, paintPad: paintPad1, overPad, tap, startDrag: startDrag1, over, noEdge, dropped, down, move, up, hint: hint1, fields, chip, size, moved, before, place, act: act2, first, remove: remove1, sheet: sheet1, start, isPoint, land,
    added: () => act1() ? 'Point added. Pull it to bend the wall.' : '', cname: () => picked() >= 0 && act1() ? 'Point' : 'Corner', angle: f => act1() && isPoint(room(), cornerAt(room(), f.id)) ? 'Angle at this point' : 'Angle of this corner', help: () => act1() ? ['Points', 'A dot is a point you added to a wall. Pull it to bend the wall. Deleting it makes the wall straight again.'] : null,
    dots: r => !act1() ? [] : r.p.filter((p, i) => isPoint(r, i)).map(p => { const q = pt(p); return [q.x - 9, q.y - 9, q.x + 9, q.y + 9]; }),   // a number never covers a dot
    noAngle: (r, i) => act1() && !!r.p[i].k && flat(r, i), wake: () => { last = -1e9; }, get way() { return way; }, get room() { return key; }, get tool() { return tool; }, get mark() { return mark; }, go, ROOMS };
})();

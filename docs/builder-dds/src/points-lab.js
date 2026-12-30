/* ---------- U-62: points (way 1, Button) ----------
   Owner, 2026-12-29: "I don't like the make one wall, it's not intuitive. Show me 5 ways how to add and delete points and let's choose one".
   Owner, 2026-12-30: "I like just a delete button but the point should not be so prominent when it's not selected." Way 1 of the points mockup
   (/mnt/project-files/owl-builder/points-designs, DESIGN.md and src/ways.js), ways 2 to 5 and its room picker left out.
   One word: point. A point is a corner someone added to a wall (k in the room rules); its mark is U-60's short line.
   A picked wall: Add point (it goes where you tapped the wall; a ring shows the spot) and Delete wall where that works. A picked point: Delete point alone;
   a point pulled out of line also gets Slant and Make square. Split and Make one wall are gone.
   Rules: the whole wall keeps its length, and a typed size comes back when the point goes (add, then delete, leaves the room as it was); doors, windows
   and notes stay where they are; Delete takes out that one point; a real corner is not a point; three walls at least; one undo step each;
   a second press within 0.45 s does nothing. */
const PT = (() => {
  Object.assign(PATHS, { ptadd: 'M2 18h6m8 0h6M8 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2.500v8M8 6.500h8', ptdel: 'M2 18h6m8 0h6M8 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0M9 3.500l6 6m0-6-6 6' });
  const mod = P.mod, now = () => performance.now(); let mark = null, last = -1e9;
  const on = () => mode === 'plan' && !pen;

  /* ---- what a point is ---- */
  const flat = (r, i) => { const W = P.walls(r), a = W[mod(i - 1, W.length)], b = W[i]; return Math.abs(a.ux * b.uy - a.uy * b.ux) < 1e-4 && a.ux * b.ux + a.uy * b.uy > 0; };
  const step = (r, i) => { const f = P.splitOf(r, i, true); return !!f && !f.flat; }, isPoint = (r, i) => i >= 0 && !!r.p[i] && (!!r.p[i].k || step(r, i)), picked = () => { const r = F().room, i = sel && sel.t === 'c' ? cornerAt(r, sel.id) : -1; return isPoint(r, i) ? i : -1; };
  const back = w => w.ux < -1e-3 || Math.abs(w.ux) <= 1e-3 && w.uy < 0;                 // the wall runs from right to left, or upward, on the screen

  /* ---- where a new point lands: where you touched. The middle catches within 10 px; otherwise a round size (whole feet zoomed out, inches zoomed in); never in a door or window ---- */
  function open1(r, w) { const m = Math.max(P.MIN + .01, Math.min(6, w.len / 4)); let f = w.len > 2 * P.MIN + .5 ? [[m, w.len - m]] : []; for (const o of r.o) if (o.wall === w.id) f = f.flatMap(([a, b]) => [[a, Math.min(b, o.pos - 1)], [Math.max(a, o.pos + o.width + 1), b]]).filter(([a, b]) => b >= a); return f; }
  const clampTo = (f, v) => { let best = null; for (const [a, b] of f) { const c = P.clamp(v, a, b); if (best === null || Math.abs(c - v) < Math.abs(best - v)) best = c; } return best; };
  function land(r, w, raw, px = cam.s) {
    const f = open1(r, w), inside = v => f.some(([a, b]) => v >= a - 1e-6 && v <= b + 1e-6), mid = w.len / 2; if (!f.length) return null; if (Math.abs(raw - mid) * px < 10 && inside(mid)) return mid;
    let u = metric() ? 100 * CM : 12; for (const k of metric() ? [50, 10, 5, 1].map(v => v * CM) : [6, 3, 1]) if (k * px >= 5) u = k; const v = back(w) ? w.len - even(w.len - raw, u) : even(raw, u); return inside(v) ? v : clampTo(f, raw);
  }
  const near = (r, w, v) => on() ? clampTo(open1(r, w), v) ?? v : v;

  /* ---- adding and deleting. If the wall's length was typed, the point remembers it (tw) and gives it back when it goes ---- */
  const same2 = (a, b) => Math.abs(a - b) < P.EPS;
  function split(r, i, t) {
    const g = P.split(r, i, t); if (!g.room) return g; const k = P.known(r), W = P.walls(r), q = g.room;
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
    if (flat(r, i)) { const q = P.clone(r), k = P.known(r); delete q.p[i].k; delete q.p[i].tw; for (const v of [a, b]) if (q.bk && v.id in q.bk && same2(q.bk[v.id], v.len)) q.w[v.i].set = false; return { room: restore(P.tidy(q), a.id, tw, k[a.id] !== 'guess' && k[b.id] !== 'guess'), wall: a.id, at: a.len }; }   // only this point; other points on the wall stay
    if (step(r, i)) { const g = P.join(r, i, true); if (!g.room) return g; const w = P.walls(g.room).find(w => w.id === a.id || w.id === b.id); return { room: restore(g.room, w ? w.id : '', tw), lost: g.lost, wall: w && w.id }; }   // a piece pulled out as a step goes back
    if (n < 4) return { bad: { type: 'few' } }; const q = P.bank(r), A = r.p[mod(i - 1, n)], B = r.p[(i + 1) % n], L = Math.hypot(B.x - A.x, B.y - A.y), mine = [];   // a point pulled out: the wall runs straight between its neighbours; doors keep their distance to the far ends
    for (const o of q.o) { if (o.wall === b.id) { o.pos = L - (b.len - o.pos); o.wall = a.id; } else if (o.wall !== a.id) continue; mine.push(o); } mine.sort((x, y) => x.pos - y.pos); if (mine.some((o, k) => o.pos < -.01 || o.pos + o.width > L + .01 || k && o.pos < mine[k - 1].pos + mine[k - 1].width - .01)) return { bad: { type: 'fit' } };
    const wa = q.w.find(w => w.id === a.id), wb = q.w.find(w => w.id === b.id), text = [wa.note, wb.note].filter(k => k && k.text); if (text.length) wa.note = { text: [...new Set(text.map(k => k.text))].join(' · '), show: text.some(k => k.show) }; wa.set = false; delete wa.sl; delete wa.st; delete wa.dir; q.p.splice(i, 1); q.w.splice(i, 1);
    const t = P.tidy(q), bad = P.check(t); return bad ? { bad } : { room: restore(t, a.id, tw), wall: a.id };
  }
  const quick = () => now() - last < 450;                                                // a double press never adds or deletes twice
  function add(id, raw, o = {}) {
    if (quick()) return false; { const no = full('corner'); if (no) { tell(no, true); return false; } } const r = F().room, w = wallOf(r, id), t = !w ? null : o.exact ? raw : land(r, w, raw, o.px); if (t === null) { tell('No space for a point on this wall.', true); return false; }
    const g = split(r, w.i, t); if (!g.room) { tell(WHY.cut, true); return false; } last = now(); mark = null; tick(14); sel = { t: 'c', id: g.corner }; commit(g.room, { still: true }); clearPoint(); tell('Point added. Pull it to bend the wall.'); return true;
  }
  function del(id) {
    if (quick()) return false; const r = F().room, i = cornerAt(r, id); if (!isPoint(r, i)) return false; const g = drop(r, i);
    if (g.bad) { tell({ few: WHY.few, fit: 'A door or window would not fit then. Move it first.' }[g.bad.type] || 'The room needs this point.', true); return false; }
    last = now(); tick(14); sel = g.wall ? { t: 'w', id: g.wall } : null; mark = g.at && sel ? { id: g.wall, raw: g.at, exact: true } : null; commit(g.room, { still: true }); if (sel) clearBox();
    tell(g.lost ? 'Point deleted, and the door or window on its short side wall. Undo brings them back.' : 'Point deleted. Undo brings it back.'); return true;
  }
  // the picked point never sits under the size box: the view slides, the zoom stays
  function clearPoint() { const b = $('#edit'), i = picked(); if (i < 0 || !b || b.hidden) return; const p = pt(F().room.p[i]), y = b.offsetTop + b.offsetHeight + 30; if (p.x < b.offsetLeft + b.offsetWidth + 26 && p.y < y) { fly({ ...cam, oy: cam.oy + y - p.y }, 260); zoomed = true; } }
  // sliding a point along its wall leaves the doors where they are
  function moved(r, i, x, y) {
    const q = P.moveCorner(r, i, x, y); if (!r.p[i] || !r.p[i].k || !flat(r, i) || !flat(q, i)) return q; const A = P.walls(r), n = A.length, a = A[mod(i - 1, n)], b = A[i], L = P.walls(q)[mod(i - 1, n)].len;
    for (const o of q.o) { const w = r.o.find(k => k.id === o.id); if (!w || w.wall !== a.id && w.wall !== b.id) continue; const at = w.wall === a.id ? w.pos : a.len + w.pos; if (at >= L - 1e-6) { o.wall = b.id; o.pos = at - L; } else { o.wall = a.id; o.pos = at; } } return q;
  }
  // a typed size for one part slides its point; the whole wall keeps its length, unless the part beside it was typed too
  function size(r, f, v) {
    if (!on()) return null; const W = P.walls(r), n = W.length, w = W.find(k => k.id === f.id); if (!w) return null; const can = [(w.i + 1) % n, w.i].filter(j => r.p[j].k && flat(r, j)), side = j => W[j === w.i ? mod(j - 1, n) : j];
    const own = sel && sel.t === 'c' ? can.find(j => r.p[j].id === sel.id) : undefined, j = own !== undefined ? own : can.find(j => !r.w[side(j).i].set); if (j === undefined) return null; const nb = side(j), rest = w.len + nb.len - v; if (rest < P.MIN) return own !== undefined ? { bad: { type: 'past' } } : null;
    const c = j === w.i ? P.along(w, w.len - v) : P.along(w, v), q = moved(r, j, c.x, c.y), bad = P.check(q); if (bad) return { bad }; q.w[w.i].set = true; const tw = r.p[j].tw; if (tw && Math.abs(tw.len - w.len - nb.len) < P.EPS) q.w[nb.i].set = true; return { room: q };
  }
  // a picked point's box: the two parts of its wall, not "Angle of this corner 180°"
  function fields() {
    if (!on() || S.style !== 'fpc' || !sel || sel.t !== 'c') return null; const r = F().room, i = cornerAt(r, sel.id); if (i < 0 || !r.p[i].k || !flat(r, i)) return null; const W = P.walls(r), a = W[mod(i - 1, W.length)], L = [{ k: 'len', id: a.id }, { k: 'len', id: W[i].id }]; if (back(a)) L.reverse(); return typing && !L.some(f => sameF(f, typing.f)) ? null : L;
  }
  function chip(f) { const L = f.k === 'len' && fields(), k = L ? L.findIndex(q => q.id === f.id) : -1; if (k < 0) return ''; const w = wallOf(F().room, f.id); return Math.abs(w.ux) > .4 ? ['Left part', 'Right part'][k] : ['Upper part', 'Lower part'][k]; }

  /* ---- the ring: where Add point puts the point. It sits on the picked wall; the wall's middle handle moves aside for it ---- */
  const ringAt = (r, w) => { if (!mark || mark.id !== w.id) mark = { id: w.id, raw: w.len / 2 }; return mark.exact && open1(r, w).some(([a, b]) => mark.raw >= a && mark.raw <= b) ? mark.raw : land(r, w, mark.raw); };
  const hollow = (g, q, R) => { g.save(); g.beginPath(); g.arc(q.x, q.y, R, 0, 7); g.fillStyle = ink.floor; g.fill(); g.setLineDash([4.4, 2.6]); g.strokeStyle = ink.hot; g.lineWidth = 2.6; g.stroke(); g.restore(); };
  function paintRing(g) { const k = ring; if (!k || drag || carry || !sel || sel.t !== 'w' || sel.id !== k.id) return; if (k.tie) { const h = pads.find(p => p.fpc && Math.hypot(p.x - k.tie.x, p.y - k.tie.y) < 8), D = Math.hypot(k.x - k.tie.x, k.y - k.tie.y) || 1, e = h ? 17.5 : 5, from = { x: k.tie.x + (k.x - k.tie.x) * e / D, y: k.tie.y + (k.y - k.tie.y) * e / D }; g.save(); g.beginPath(); line(g, from, k); g.strokeStyle = ink.hot; g.lineWidth = 1.6; g.stroke(); g.restore(); } hollow(g, k, 9); }
  const pad1 = (id, q, tie) => { const B = 15; return { id, x: q.x, y: q.y, tie, box: [q.x - B, q.y - B, q.x + B, q.y + B] }; };
  const shift = (k, q) => { const dx = q.x - k.x, dy = q.y - k.y; k.x = q.x; k.y = q.y; for (const b of [k.box, k.touch]) if (b) { b[0] += dx; b[2] += dx; b[1] += dy; b[3] += dy; } };
  let ring = null;   // the ring is drawn with the handles but is not one of them: it takes no touch
  function pads1(K, r, c) {
    ring = null; if (!on() || drag || carry) return K; const at = p => ({ x: c.ox + (p.x - c.px) * c.s, y: c.oy + (p.y - c.py) * c.s }), W = P.walls(r), d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const w = sel && sel.t === 'w' && W.find(k => k.id === sel.id); if (!w) return K; if (w.len * c.s < 74) K = K.filter(k => k.t !== 'w');   // no room for the middle handle: the wall itself still slides
    const t = ringAt(r, w); if (t === null) return K; const q = at(P.along(w, t)), m = K.find(k => k.t === 'w');
    let tie = !K.every(k => k.t !== 'c' || d(k, q) > 24);
    if (m && d(m, q) < 34) { const o = [t - 38 / c.s, t + 38 / c.s].filter(v => v * c.s > 40 && (w.len - v) * c.s > 40).sort((a, b) => Math.abs(a - w.len / 2) - Math.abs(b - w.len / 2))[0]; if (o === undefined) tie = true; else shift(m, at(P.along(w, o))); }   // no room beside it: the wall keeps its handle and the ring stands off the wall, tied to its spot
    ring = tie ? pad1(w.id, at(P.along(w, t, -34 / c.s)), q) : pad1(w.id, q); return K;
  }

  /* ---- fingers: a tap on a wall picks it and puts the ring where you tapped ---- */
  const along1 = (w, x, y) => { const p = toWorld(x, y); return P.clamp((p.x - w.a.x) * w.ux + (p.y - w.a.y) * w.uy, 0, w.len); };
  function tap(h, q) {
    if (!on() || S.style !== 'fpc' || typing || clash || !h) return false; const r = F().room;
    if (h.t === 'w' && !buttons()) { const w = wallOf(r, h.id); if (!w) return false; mark = { id: h.id, raw: along1(w, q.ax, q.ay) }; if (sel && sel.id === h.id) return false;   // tapped again: the ring moves there and its length opens for typing, as before
      unnote(); choose({ t: 'w', id: h.id }); alone = ''; tick(6); refresh(); say(pickName()); return true; }
    if (h.t === 'c' && sel && sel.id === h.id && picked() >= 0 && fields()) { tick(6); return true; }   // nothing to type on the canvas: its sizes are in the box
    return false;
  }

  /* ---- the buttons ---- */
  const corner1 = (r, i) => { const a = P.angle(r, i), sq = Math.abs(a % 180 - 90) < .05; return [tile('cut', 'slant', 'Slant'), sq ? tile('alone', 'free', 'Move alone', { on: alone === sel.id }) : tile('square', 'corner', 'Make square')]; };
  function tray1(r) {
    if (!on() || !sel || !/^[wc]$/.test(sel.t)) return null; const T = buttons(), i = sel.t === 'c' ? cornerAt(r, sel.id) : -1; if (sel.t === 'c' && i < 0) return [];
    if (sel.t === 'c' && !isPoint(r, i)) return [...(T ? [tile('type', 'keys', 'Type angle')] : []), ...corner1(r, i), tile('del', 'del', 'Delete corner', { red: 1, dead: !canDrop(r) })];
    if (sel.t === 'c') { const bent = !flat(r, i) ? corner1(r, i) : []; return [...(T && bent.length ? [tile('type', 'keys', 'Type angle')] : []), ...bent, tile('ptdel', 'ptdel', 'Delete point', { red: 1 })]; }   /* owner, 2026-12-30: "I like just a delete button" */
    const w = wallOf(r, sel.id); if (!w) return []; const gone = !P.splitOf(r, w.i) ? [tile('del', 'del', 'Delete wall', { red: 1, dead: !canDrop(r) })] : [];   // greyed where the room needs the wall, as before
    return [...(T ? [tile('type', 'keys', 'Type size')] : []), tile('ptadd', 'ptadd', 'Add point', { carry: 'corner', dead: !open1(r, w).length }), ...gone];
  }
  // tapping the Point piece in Shape: the ring on the picked wall, or the middle of the longest wall with space
  function put() { const r = F().room, W = P.walls(r), w = sel && sel.t === 'w' ? wallOf(r, sel.id) : W.filter(w => open1(r, w).length).sort((a, b) => b.len - a.len)[0]; if (!w) { tell('No space for a point on this wall.', true); return true; } const t = sel && sel.t === 'w' ? ringAt(r, w) : land(r, w, w.len / 2); if (t === null) tell('No space for a point on this wall.', true); else add(w.id, t, { exact: true }); return true; }
  function hint1() {
    if (mode !== 'plan' || pen || clash) return ''; if (typing) { const c = chip(typing.f); return c ? c + ' of this wall' : ''; } if (carry) return carry.kind === 'corner' ? 'Let go at a wall.' : ''; if (!sel || !/^[wc]$/.test(sel.t)) return '';
    const r = F().room, w = sel.t === 'w' && wallOf(r, sel.id); if (w) return S.style === 'fpc' && !buttons() ? 'Pull a handle, or press Add point to put a point at the ring.' : ''; return picked() >= 0 ? 'Pull it to move this point. Delete point takes it out.' : '';
  }
  function act1(a) {
    if (a === 'ptadd') { if (!sel || sel.t !== 'w') return tell('Tap a wall first. Then press Add point.', true); const r = F().room, w = wallOf(r, sel.id), t = S.style === 'fpc' && !buttons() ? ringAt(r, w) : land(r, w, w.len / 2); return t === null ? tell('No space for a point on this wall.', true) : add(w.id, t, { exact: true }); }
    if (a === 'ptdel') { if (picked() < 0) return tell(F().room.p.some((p, i) => isPoint(F().room, i)) ? 'Tap a point first. Then press Delete point.' : 'This room has no points to delete.', true); return del(sel.id); }
  }
  const before = () => { if (sel && sel.t === 'c' && cornerAt(room(), sel.id) < 0) sel = null; if (!sel || sel.t !== 'w' || mark && mark.id !== sel.id) mark = null; };
  const remove1 = () => { if (!on() || !sel) return false; if (picked() >= 0) { del(sel.id); return true; } if (sel.t === 'w' && P.splitOf(F().room, wallOf(F().room, sel.id).i)) { tell('Tap a point to pick it, then delete that.', true); return true; } return false; };
  return { split, near, tray: tray1, put, pads: pads1, paintRing, ringBox: () => ring ? [ring.box.map((v, j) => v + (j < 2 ? -3 : 3))] : [], tap, hint: hint1, fields, chip, size, moved, before, act: act1, remove: remove1, isPoint, land, open: open1,
    cname: () => picked() >= 0 ? 'Point' : 'Corner', angle: f => isPoint(room(), cornerAt(room(), f.id)) ? 'Angle at this point' : 'Angle of this corner',
    noAngle: (r, i) => S.style === 'fpc' && !!r.p[i].k && flat(r, i), wake: () => { last = -1e9; }, get mark() { return mark; } };
})();

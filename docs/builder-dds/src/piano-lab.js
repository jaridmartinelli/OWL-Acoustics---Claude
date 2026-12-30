/* ---------- U-59: pianos ----------
   Owner (2026-12-28/29): "Definitely option 3" (drag it in), "Piano should be in the right drop-down with doors and windows", sizes typed with "a diagram next to each
   showing what each measurement means", "Remove exact place", the buttons and the slider as "one uniform way", and the bar "Under the room".
   The piano rules (sizes, outlines, gaps to walls, fitting, alignment lines, search) are the piano mockup's own files, copied unchanged into src/piano/.
   This part is the builder's side: the Pianos list, the piano on the plan, moving it, the turning bar under the room with its words above it, the box at the
   top left, Edit, ¼ turn and Delete, and the piano in 3D, Share and Export. A piano lives in its room (room.pi), so undo, save, floors and the video carry it. */
const PI = Piano, GD = Guides, pis = r => r && r.pi || [], pianoOf = (r, id) => pis(r).find(p => p.id === id) || null, isPi = () => !!sel && sel.t === 'pi';
const pickedPiano = () => isPi() ? pianoOf(room(), sel.id) : null;
// the room as the piano rules see it: its corners, and the doors that swing into it (their swing is in the way)
function pfloor(r) { const W = P.walls(r); return { p: r.p.map(q => ({ x: q.x, y: q.y })), o: r.o.filter(o => o.kind === 'door' && !(o.flip & 2)).map(o => ({ k: 'door', wall: W.findIndex(w => w.id === o.wall), at: o.pos, w: o.width, hinge: o.flip & 1 ? 'end' : 'start' })) }; }
function withPiano(r, p, gone) { const q = P.clone(r); q.pi = gone ? pis(q).filter(k => k.id !== gone) : pis(q).some(k => k.id === p.id) ? q.pi.map(k => k.id === p.id ? p : k) : [...pis(q), p]; return q; }
const newPiano = key => ({ ...PI.plain(key), id: P.nid('pi') });
const isGrandP = p => p.shape === 'grand', sizeTextP = p => isGrandP(p) ? fmt(p.d) + ' long' : p.shape === 'box' ? fmt(p.h) + ' high' : fmt(p.w) + ' wide';
// what stops it: the walls, another piano, and the floor you walk through a door on (its swing, and two feet in front of any door or opening)
const WAY = 24;
function inDoor(r, p) { const O = PI.outline(p), W = P.walls(r); return r.o.some(o => { if (o.kind === 'window') return false; const w = W.find(k => k.id === o.wall); if (!w) return false; const d = o.kind === 'door' && !(o.flip & 2) ? Math.max(WAY, o.width) : WAY, q = (u, z) => ({ x: w.a.x + w.ux * u + w.nx * z, y: w.a.y + w.uy * u + w.ny * z }); return PI.overlap(O, [q(o.pos, 0), q(o.pos + o.width, 0), q(o.pos + o.width, d), q(o.pos, d)]); }); }
const pbad = (r, p) => { const f = pfloor(r), O = PI.outline(p); return !PI.inside(f.p, O) || pis(r).some(q => q.id !== p.id && PI.overlap(O, PI.outline(q))); };
function pwarn(r, p) { const f = pfloor(r), O = PI.outline(p); if (!PI.inside(f.p, O)) return PI.anyFit(f, p) ? 'It doesn’t fit there.' : 'Too big for this room.'; if (pis(r).some(q => q.id !== p.id && PI.overlap(O, PI.outline(q)))) return 'Two pianos overlap.'; return inDoor(r, p) ? 'In the way of the door.' : ''; }
// what the alignment lines mean, in one line of words (the mockup's wording)
function preading(r, p) {
  const f = pfloor(r), L = GD.on(f, p), s = L.find(k => k.kind !== 'mid' && !(k.kind === 'nook' && !k.needs)), m = L.filter(k => k.kind === 'mid'); if (s) return s.kind === 'ear' ? 'Good spot for the player’s ears: 38% along the room.' : s.kind === 'wall' ? `Good spot for an upright: ${s.say}.` : `Good spot for a grand: ${s.say}.`;
  if (m.length > 1) { const B = PI.box(f.p), W0 = Math.max(B[2] - B[0], B[3] - B[1]) * .97, H0 = Math.min(B[2] - B[0], B[3] - B[1]) * .97, K = GD.pairs(f, p).map(k => k.len).sort((x, y) => y - x); return K[0] >= W0 && K[1] >= H0 ? 'Center of the room.' : 'Centered both ways.'; } if (m.length) return m[0].say + '.'; return L.length ? 'Square across the corner.' : '';
}
const plying = (r, p) => { const o = Math.abs(PI.offStraight(pfloor(r), p.a)); return o < .5 ? 'Straight with a wall' : `${Math.round(o) || 1}° off straight`; };
const psigns = (r, q) => { const f = pfloor(r), L = GD.on(f, q).map(k => k.id); if (Math.abs(PI.offStraight(f, q.a)) < .01) L.push('straight'); return L; };
const PCATCH = 4;   // px a moving piano reaches for a line (DESIGN.md said 6 px moving, 2.5° turning; U-61 made every catch lighter: 4 px, 1.5°)
const pnear = (r, q) => { const f = pfloor(r); return PI.inside(f.p, PI.outline(q)) ? GD.snap(f, q, PCATCH / cam.s) : q; };
let pglow = null, pglowT = 0;   // the lines stay a moment after the finger is up, fading
const pfade = id => { pglow = { id, end: performance.now() + 2200 }; clearTimeout(pglowT); const go = () => { draw(); if (pglow && performance.now() < pglow.end) pglowT = setTimeout(go, 60); else { pglow = null; draw(); } }; go(); };
let pLast = [];   // the lines under the finger a moment ago: a tick in the finger on every new one
const pride = (r, q) => { const L = psigns(r, q); if (L.some(k => !pLast.includes(k))) tick(10); pLast = L; return q; };

/* ---------- on the plan ---------- */
const pquad = (p, u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => pt(PI.place(p, u, v)));
const pwKept = new Map();   // where a grand's name goes, from the piano's middle: it changes only with the piano, its angle and the zoom, not while a wall moves or the plan slides
function pwords(r, p, g) {
  if (!isGrandP(p)) return pwords1(r, p, g); const key = [p.name, p.w, p.d, p.a, p.shape, p.type, cam.s, cam.phi].join('|'), m = pt(p); let k = pwKept.get(key);
  if (!k) { const t = pwords1(r, p, g); k = { ...t, x: t.x - m.x, y: t.y - m.y }; if (pwKept.size > 60) pwKept.clear(); pwKept.set(key, k); } return { ...k, x: k.x + m.x, y: k.y + m.y };
}
function pwords1(r, p, g) {   // where its name goes: inside a grand's case where it fits on one line or two, beside an upright
  const t = p.name, mw = s => { g.font = `700 12px ${FONT}`; return g.measureText(s).width; }, k = cam.s, a = p.a * Math.PI / 180;
  if (isGrandP(p)) { const O = PI.outline(p).map(pt), f0 = p.d / 2 - 9, n = O.length, near = (x, y) => { let d = 1e18, X = 0, Y = 0; for (let i = 0; i < n; i++) { const A0 = O[i], B0 = O[(i + 1) % n], vx = B0.x - A0.x, vy = B0.y - A0.y, L = vx * vx + vy * vy, s = L ? Math.min(1, Math.max(0, ((x - A0.x) * vx + (y - A0.y) * vy) / L)) : 0, cx = A0.x + vx * s, cy = A0.y + vy * s, e = (cx - x) * (cx - x) + (cy - y) * (cy - y); if (e < d) { d = e; X = cx; Y = cy; } } return Math.hypot(X - x, Y - y) * (PI.inPoly(O, x, y) ? 1 : -1); }; let best = null; for (const rows of [[t], t.includes(' ') ? [t.slice(0, t.lastIndexOf(' ')), t.slice(t.lastIndexOf(' ') + 1)] : null]) { if (!rows) continue; const ww = Math.max(...rows.map(mw)), hw = ww / 2, hh = rows.length * 7; for (let v = -.4; v < .36; v += .04) for (let u = -.3; u <= .31; u += .06) { const pen0 = Math.abs(v - .1) * 12 + Math.abs(u) * 6 - 1e-9; if (best && 70 - pen0 <= best.cost) continue; const m = pt(PI.place(p, u * p.w, v * p.d)); let room0 = 1e9; for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) { const q = { x: m.x + dx * hw, y: m.y + dy * hh }, z = toWorld(q.x, q.y), rel = (z.x - p.x) * -Math.sin(a) + (z.y - p.y) * Math.cos(a), e = near(q.x, q.y); room0 = Math.min(room0, e, (f0 - rel) * k); if (best && room0 * 10 - pen0 <= best.cost) break; } const cost = Math.min(room0, 7) * 10 - Math.abs(v - .1) * 12 - Math.abs(u) * 6; if (!best || cost > best.cost) best = { cost, room: room0, rows, x: m.x, y: m.y, w: ww }; } if (best.room >= 2.5) break; } return { rows: best.rows, x: best.x, y: best.y, rot: 0, w: best.w, in: 1 }; }
  const A = PI.axes(p), w = mw(t), rot = (() => { let d = p.a % 180; if (d > 90.5) d -= 180; if (d < -89.5) d += 180; return d; })(), m0 = pt(p), spots = [1, -1].map(v => ({ x: m0.x + A.vx * v * (p.d / 2 * k + 11), y: m0.y + A.vy * v * (p.d / 2 * k + 11) })), inR = q => { const z = toWorld(q.x, q.y); return PI.inPoly(r.p, z.x, z.y); }, m = spots.find(inR) || spots[0]; return { rows: [t], x: m.x, y: m.y, rot, w, in: 0 };
}
function paintPianos(g, r) {
  const L = pis(r); if (!L.length) return; g.save(); g.lineJoin = 'round';
  for (const p of L) {
    const on = isPi() && sel.id === p.id, red = pbad(r, p), O = PI.outline(p).map(pt), f = p.d / 2 - 2, deep = 5.9, whites = Math.round((p.keys || 88) * 52 / 88), Wk = Math.min(whites * .925, p.w - 2.5), one = Wk / whites, has = i => [1, 0, 1, 1, 0, 1, 1][i % 7];
    poly(g, O); g.fillStyle = ink.floor; g.fill(); if (red) { g.globalAlpha = .16; g.fillStyle = ink.red; g.fill(); g.globalAlpha = 1; } else if (on) { g.fillStyle = ink.hotSoft; g.fill(); } g.strokeStyle = red ? ink.red : on ? ink.hot : ink.chain; g.lineWidth = on ? 2.2 : 1.6; g.stroke();
    poly(g, pquad(p, -Wk / 2, f - deep, Wk / 2, f)); g.fillStyle = ink.floor; g.fill(); g.strokeStyle = ink.chain; g.lineWidth = 1; g.stroke();
    g.beginPath(); const blk = (u0, v0, u1, v1) => { const q = pquad(p, u0, v0, u1, v1); q.forEach((c, i) => i ? g.lineTo(c.x, c.y) : g.moveTo(c.x, c.y)); g.closePath(); };
    if (one * cam.s >= 3) { for (let i = 0; i < whites - 1; i++) if (has(i)) blk(-Wk / 2 + (i + 1) * one - .27, f - deep, -Wk / 2 + (i + 1) * one + .27, f - deep * .38); } else for (let i = 0; i < whites - 1;) { if (!has(i)) { i++; continue; } let j = i; while (j < whites - 1 && has(j)) j++; blk(-Wk / 2 + (i + 1) * one - .3, f - deep, -Wk / 2 + j * one + .3, f - deep * .45); i = j; }
    g.fillStyle = ink.chainInk; g.fill(); const a = pt(PI.place(p, -p.w / 2, f - deep - 2)), b = pt(PI.place(p, p.w / 2, f - deep - 2)); g.beginPath(); line(g, a, b); g.strokeStyle = ink.chain; g.lineWidth = 1; g.stroke();
    const t = pwords(r, p, g); g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 3.5; g.strokeStyle = t.in && on && !red ? ink.hotSoft : ink.floor; g.fillStyle = ink.chainInk;
    t.rows.forEach((row, i) => { const y = t.y + (i - (t.rows.length - 1) / 2) * 14 + 4.2; g.save(); g.translate(t.x, y - 4.2); if (t.rot) g.rotate(t.rot * Math.PI / 180); g.strokeText(row, 0, 4.2); g.fillText(row, 0, 4.2); g.restore(); });
    p._box = [t.x - t.w / 2 - 3, t.y - 7 * t.rows.length - 1, t.x + t.w / 2 + 3, t.y + 7 * t.rows.length + 1];
  }
  g.restore();
}
// the alignment lines: very light, only while a piano moves or turns and a moment after (no button shows them, as the owner asked)
function paintPianoLines(g, r) {
  const id = drag && /^p(move|turn)$/.test(drag.k) ? drag.id : pbar && pbar.live ? pbar.id : pglow && performance.now() < pglow.end ? pglow.id : null, p = id && pianoOf(r, id); if (!p) return; const f = pfloor(r), L = GD.on(f, p), fade = !drag && !(pbar && pbar.live) && pglow ? Math.max(0, 1 - Math.pow((performance.now() - (pglow.end - 2200)) / 2200, 2)) : 1; if (!L.length || fade <= 0) return;
  g.save(); g.globalAlpha = fade; const done = new Set(); for (const k of L) for (const l of k.lines()) { const [a, b] = l.map(pt), key = [a.x, a.y, b.x, b.y].map(Math.round).join(); if (done.has(key)) continue; done.add(key); g.beginPath(); line(g, a, b); g.lineWidth = 1; if (k.kind === 'mid') { g.setLineDash([6, 5]); g.lineCap = 'butt'; g.strokeStyle = ink.chain; g.globalAlpha = fade * .42; } else { g.setLineDash([1.5, 4]); g.lineCap = 'round'; g.strokeStyle = ink.hot; g.globalAlpha = fade * .5; } g.stroke(); }
  g.setLineDash([]); if (L.some(k => k.kind === 'ear')) { const e = pt(GD.ears(p)); g.beginPath(); g.arc(e.x, e.y, 4, 0, 7); g.globalAlpha = fade; g.fillStyle = ink.floor; g.fill(); g.globalAlpha = fade * .6; g.strokeStyle = ink.hot; g.lineWidth = 1.2; g.stroke(); } g.restore();
}
const pianoAt = (r, x, y) => { const L = pis(r); for (let i = L.length - 1; i >= 0; i--) { const O = PI.outline(L[i]).map(pt); if (PI.inPoly(O, x, y) || PI.closest(O, x, y).d < 5) return L[i]; } return null; };

/* ---------- moving it ---------- */
function startPiano(h, r, p0w, go, show) {
  const p0 = pianoOf(r, h.id); sel = { t: 'pi', id: p0.id }; const wasIn = PI.inside(pfloor(r).p, PI.outline(p0)); let last = p0; pLast = psigns(r, p0);
  return go({ k: 'pmove', id: p0.id, move(x, y) { const p = toWorld(x, y), f = pfloor(r), q = { ...p0, x: p0.x + p.x - p0w.x, y: p0.y + p.y - p0w.y }, n = wasIn ? pnear(r, PI.push(f, q) || last) : q; last = n; pride(r, n); show(withPiano(r, n), [], ''); }, end() { pfade(p0.id); return false; } });
}

/* ---------- from the list ---------- the piano rides just above the finger, so the finger never hides it */
function carryPiano(k, x, y) { const r = F().room, n = carry.n || (carry.n = newPiano(k.slice(3))), p = toWorld(x, y), q = { ...n, x: p.x, y: p.y + n.d / 4 }, f = pfloor(r), m = pnear(r, PI.push(f, q) || q); carry.got = n.id; carry.full = true; pride(r, m); return withPiano(r, m); }
function dropPiano(q, id) { const r = F().room, p = pianoOf(q, id), f = pfloor(r), s = PI.inside(f.p, PI.outline(p)) ? p : PI.settle(f, p) || p; sel = { t: 'pi', id }; tick(16); commit(withPiano(r, s), { still: true }); pfade(id); clearBar(); const w = pwarn(F().room, s); if (w) tell(w, true); else unnote(); }
function tapPiano(key) { const r = F().room, n = newPiano(key), q = PI.firstPlace(pfloor(r), n, pis(r)) || PI.settle(pfloor(r), { ...n, ...mid3(r) }) || { ...n, ...mid3(r) }; sel = { t: 'pi', id: q.id }; tick(14); commit(withPiano(r, q), { still: true }); clearBar(); const w = pwarn(F().room, q); if (w) tell(w, true); else unnote(); }
const PIANO_LIST = () => [['Grand', PI.KINDS.grand], ['Upright', PI.KINDS.upright]];
function pianoIcon(key) {   // the list's picture: a grand from above, an upright from the front, in the accent colour
  const q = { ...PI.SIZES[key], shape: PI.TYPES[PI.SIZES[key].type].shape }; if (isGrandP(q)) { const k = 26 / q.d, L = PI.local({ ...q, x: 0, y: 0, a: 0 }); return `<svg class="kico pico" viewBox="-21 -14 42 28" aria-hidden="true"><path d="M${L.map(c => (c[0] * k).toFixed(1) + ' ' + (c[1] * k).toFixed(1)).join('L')}Z"/><path d="M${(-q.w * k / 2 + 1.5).toFixed(1)} ${(q.d * k / 2 - 4).toFixed(1)}h${(q.w * k - 3).toFixed(1)}"/></svg>`; }
  const k = 22 / q.h * (q.h / 48), w = q.w * k * .52, h = q.h * k * .5; return `<svg class="kico pico" viewBox="-21 -14 42 28" aria-hidden="true"><path d="M${(-w).toFixed(1)} ${(-h).toFixed(1)}h${(2 * w).toFixed(1)}v${(2 * h).toFixed(1)}h${(-2 * w).toFixed(1)}z"/><path d="M${(-w).toFixed(1)} ${(-h + 3.5).toFixed(1)}h${(2 * w).toFixed(1)}M${(-w + 2).toFixed(1)} ${(h * .15).toFixed(1)}h${(2 * w - 4).toFixed(1)}v3.5h${(-2 * w + 4).toFixed(1)}z"/></svg>`;
}
const pianoListHtml = () => PIANO_LIST().map(([t, keys]) => `<h4>${t}</h4>` + keys.map(z => { const q = { ...PI.SIZES[z], shape: PI.TYPES[PI.SIZES[z].type].shape }; return `<button data-piece="pi:${z}" aria-label="${esc(PI.SIZES[z].full)}, ${esc(sizeTextP(q))}: drag it into the room, or tap">${pianoIcon(z)}<span>${esc(PI.SIZES[z].name)}</span><small>${esc(sizeTextP(q).replace(/ (long|high|wide)$/, ''))}</small></button>`; }).join('')).join('');

/* ---------- turning: one bar under the room ----------
   An arrow at each end, a ruler between, one rule for the whole of it: a sideways slide turns the piano with the thumb, 100 px for 60°. On an arrow a tap goes to
   the next 5° mark (a tall mark where the piano lies straight with a wall), and holding keeps turning, slow first. The words over the bar say what the lines mean. */
const PRATE = .6, PWAIT = 320, PNUDGE = 8, PWANDER = 22, pbarEl = $('#pbar'), psayEl = $('#psay'); let pbar = null, pTap = null, psayEnd = 0, psayT = 0;
const pturned = (r, p0, deg) => PI.spin(pfloor(r), p0, GD.angle(pfloor(r), p0, deg, 1.5)) || null;
function ptalls(r) { return [...new Set(PI.walls(pfloor(r)).map(k => ((Math.atan2(k.uy, k.ux) * 180 / Math.PI) % 90 + 90) % 90).map(k => k > 89.99 ? 0 : +k.toFixed(3)))]; }
function pmarks(r, lo, hi) { const out = []; for (const k of ptalls(r)) for (let a = Math.ceil((lo - 5 - k) / 90) * 90 + k; a <= hi + 5; a += 90) out.push({ a, tall: 1 }); const big = out.slice(); for (let a = Math.ceil(lo / 5) * 5; a <= hi; a += 5) if (!big.some(k => Math.abs(k.a - a) < 2.5)) out.push({ a }); return out.filter(k => k.a >= lo - 1e-6 && k.a <= hi + 1e-6).sort((x, y) => x.a - y.a); }
const pnextMark = (r, a, dir) => { const L = pmarks(r, a - 14, a + 14).filter(k => (k.a - a) * dir > 2.55); return (dir > 0 ? L[0] : L[L.length - 1]).a; };
const pspeak = () => { psayEnd = performance.now() + 1500; clearTimeout(psayT); psayT = setTimeout(() => { if (!pbar) refresh(); }, 1520); };
function pspin(deg) { const r = F().room, q = pturned(r, pbar.p0, deg); if (!q) return; pride(r, q); pbar.live = q; live = withPiano(r, q); draw(); pbarShow(); }
function pstep(p, dir) {   // quick taps in a row are one undo step
  unnote(); const r = F().room, q = pturned(r, p, pnextMark(r, p.a, dir) - p.a); if (!q) return tell('No room to turn it here.', true); pride(r, q); const chain = pTap && pTap.id === p.id && pTap.a === p.a && performance.now() - pTap.at < 1200; if (!chain) F().t = 0; commit(withPiano(r, q), { still: true, join: true, joinMs: 1200 }); pTap = { id: p.id, a: q.a, at: performance.now() }; pfade(q.id); pspeak(); refresh();
  const d = ((q.a - p.a) % 360 + 540) % 360 - 180, s = pbarEl.querySelector('s'); if (d && !calm() && s.animate) s.animate([{ transform: `translateX(${(-d / PRATE).toFixed(1)}px)` }, { transform: 'none' }], { duration: 150, easing: 'ease-out' });
}
function pholding() { if (!pbar || !pbar.dir || pbar.t !== 'bar' && pbar.t !== 'hold') return; const s = (performance.now() - pbar.t0 - PWAIT) / 1000; if (s > 0) { pbar.t = 'hold'; pbar.deg = Math.round(s < 1.5 ? 25 * s + 25 * s * s : 100 * s - 56.25); pspin(pbar.dir * pbar.deg); hint(); } requestAnimationFrame(pholding); }
function prested(k) { const now = performance.now(), at = t => { let x = null; for (const [u, v] of k.trail) if (u <= t) x = v; return x; }, a = at(now - 70), b = at(now - 220), z = k.trail[k.trail.length - 1][1]; return a !== null && b !== null && Math.abs(a - b) <= 2 && a !== z && Math.abs(z - a) <= 8 ? a : null; }
// the window's pointer events come here first; a second finger while the bar is held changes nothing
function barDown(e) { if (pbar) return true; if (!e.target.closest || !e.target.closest('#pbar')) return false; const p = pickedPiano(); if (!p || e.button > 0) return true; e.preventDefault(); const b = e.target.closest('[data-spin]'); pbar = { t: 'bar', id: e.pointerId, p0: p, x: e.clientX, dir: b ? +b.dataset.spin : 0, deg: 0, base: 0, t0: performance.now(), trail: [[performance.now(), e.clientX]] }; pLast = psigns(F().room, p); pbarShow(); if (b) requestAnimationFrame(pholding); return true; }
function barMove(e) { if (!pbar) return false; if (e.pointerId !== pbar.id) return true; if (pbar.dir && pbar.t !== 'slide' && e.clientY < pbarEl.getBoundingClientRect().top - 24) { pbar.t = 'off'; pbar.live = null; live = null; draw(); pbarShow(); return true; }   /* sliding up off an arrow cancels, also once it has started turning */
  if (pbar.t === 'off') return true; const d = e.clientX - pbar.x, slack = pbar.t === 'hold' ? PWANDER : pbar.dir ? PNUDGE : 3; if (pbar.t !== 'slide') { if (Math.abs(d) <= slack) return true; pbar.base = pbar.dir * pbar.deg; if (pbar.dir) pbar.x += Math.sign(d) * slack; pbar.t = 'slide'; } pbar.trail.push([performance.now(), e.clientX]); if (pbar.trail.length > 60) pbar.trail.shift(); pspin(pbar.base + (e.clientX - pbar.x) * PRATE); hint(); return true; }
function barUp(e, gone) {
  if (!pbar) return false; if (e.pointerId !== pbar.id) return true; const k = pbar; handled = performance.now(); if (!gone && k.t === 'slide') { const x = prested(k); if (x !== null) pspin(k.base + (x - k.x) * PRATE); } pbar = null; const q = k.live;
  if (gone || k.t === 'off') { live = null; refresh(); return true; }
  if (k.t === 'bar') { live = null; const R = pbarEl.getBoundingClientRect(); if (k.dir) { if (e.clientY > R.top - 24 && e.clientY < R.bottom + 24) pstep(k.p0, k.dir); else refresh(); } else { tell('Slide this to turn it, or tap an arrow.'); refresh(); } return true; }
  live = null; if (q && q.a !== k.p0.a) { unnote(); commit(withPiano(F().room, q), { still: true }); pfade(q.id); pspeak(); } refresh(); return true;
}
pbarEl.addEventListener('click', e => { const b = e.target.closest('[data-spin]'), p = pickedPiano(); if (b && p && e.detail === 0 && e.isTrusted) pstep(p, +b.dataset.spin); });   // from a keyboard or a screen reader
pbarEl.addEventListener('keydown', e => { const p = pickedPiano(); if (!p || e.target.id !== 'pstrip') return; const m = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!m) return; e.preventDefault(); const r = F().room, q = PI.spin(pfloor(r), p, m * (e.shiftKey ? 15 : 1)); if (!q) return tell('No room to turn it here.', true); commit(withPiano(r, q), { still: true, join: true, joinMs: 1200 }); pfade(q.id); pspeak(); refresh(); });
pbarEl.addEventListener('contextmenu', e => e.preventDefault());
const pTurning = () => !!pbar && (pbar.t === 'slide' || pbar.t === 'hold');
function pbarText(r, p) { return pwarn(r, p) || preading(r, p) || plying(r, p); }
function pbarShow() {   // where the bar and its words sit, and what the ruler shows
  const p = pbar && pbar.live || pickedPiano(), on = !!p && mode === 'plan' && !typing && !carry && !clash && !pen && !sheet && !S.down && !(drag && drag.k === 'pmove'); pbarEl.hidden = !on; stage.classList.toggle('pbar', on); if (!on) { psayEl.hidden = true; $('#hint').classList.remove('hush'); return; }
  const A = free(), side = stage.clientHeight < 330, w = side ? 246 : Math.min(400, A.x1 - A.x0 - 16), left = side ? 8 : (A.x0 + A.x1) / 2 - w / 2; Object.assign(pbarEl.style, { left: left + 'px', width: w + 'px' }); pbarEl.classList.toggle('side', side);
  const r = room(), s = pbarEl.querySelector('s'), wi = pbarEl.querySelector('i').clientWidth, G1 = 1 / PRATE, far = wi / 2 / G1 + 9, sliding = !!pbar && pbar.t === 'slide';
  s.innerHTML = pmarks(r, p.a - far, p.a + far).map(k => `<b${k.tall ? ' class="tall"' : ''} style="left:${(wi / 2 + (p.a - k.a) * G1).toFixed(1)}px"></b>`).join(''); const st = $('#pstrip'); st.classList.toggle('on', sliding); st.setAttribute('aria-valuenow', Math.round(PI.norm(p.a))); st.setAttribute('aria-valuetext', plying(r, p)); pbarEl.querySelectorAll('[data-spin]').forEach(b => b.classList.toggle('lit', !!pbar && !sliding && pbar.dir === +b.dataset.spin && pbar.t !== 'bar'));
  const up = pTurning() || !pbar && performance.now() < psayEnd; psayEl.hidden = !up; $('#hint').classList.toggle('hush', up); if (up) { const t = pbarText(r, p); psayEl.textContent = t; psayEl.classList.toggle('warn', !!pwarn(r, p)); Object.assign(psayEl.style, side ? { left: '8px', width: '246px', maxWidth: '' } : { left: (A.x0 + A.x1) / 2 + 'px', width: '', maxWidth: (A.x1 - A.x0 - 24) + 'px' }); psayEl.classList.toggle('side', side); }
}
// a number that would show only in part behind the bar or its words is left out while they are there
function ptuck() { const R = [pbarEl, psayEl].filter(e => !e.hidden).map(e => e.getBoundingClientRect()); for (const t of $('#nums').children) { const b = t.getBoundingClientRect(), hit0 = R.some(q => b.left < q.right + 2 && b.right > q.left - 2 && b.top < q.bottom + 1 && b.bottom > q.top - 1); if (hit0) t.style.visibility = 'hidden'; else if (t.style.visibility === 'hidden') t.style.visibility = ''; } }
// a piano picked low in a fitted view: the room slides up out from under the bar, if there is room above; a view you pinched stays as it is
function clearBar() { requestAnimationFrame(() => { if (!isPi() || pbarEl.hidden) return; if (zoomed) return clearOpen(); const r = room(), A = free(), top = pbarEl.offsetTop - 8, low = Math.max(...r.p.map(p => Y(p.y)), ...pis(r).map(p => Math.max(...PI.outline(p).map(q => Y(q.y))))) + 40, high = Math.min(...r.p.map(p => Y(p.y))) - 40; if (low <= top) return clearOpen(); const d = low - top; if (high - d >= A.y0) fly({ ...cam, oy: cam.oy - d }, 260); }); }   /* with room under the bar to spare, the box at the top left gets cleared instead */

/* ---------- its box at the top left, and the buttons ---------- */
function pianoBox(p) { return `<div class="ph"><b>${esc(p.name)}<small>${esc(sizeTextP(p))}</small></b><button class="nb ed" data-act="pedit" aria-label="${esc(p.name)} settings">${EDIT_IC}<span>Edit</span></button></div>` + (p.type === 'grand' || p.type === 'upright' ? `<div class="pseg" role="group" aria-label="Size">${PI.KINDS[p.type].map(z => `<button data-act="psize:${z}" aria-pressed="${p.size === z}">${esc(PI.SIZES[z].name)}<small>${esc(sizeTextP({ ...PI.SIZES[z], shape: PI.TYPES[PI.SIZES[z].type].shape }).replace(/ (long|high|wide)$/, ''))}</small></button>`).join('')}</div>` : ''); }
function pianoAct(a, x) {
  const r = F().room, p = pickedPiano(); if (!p) return; const f = pfloor(r);
  if (a === 'pquarter') { unnote(); const q = PI.spin(f, p, 90) || PI.settle(f, PI.turn(p, 90, PI.middle(p))); if (!q) return tell('No room to turn it here.', true); tick(10); commit(withPiano(r, q), { still: true }); pfade(q.id); pspeak(); return; }
  if (a === 'psize') { if (p.size === x) return; const n = PI.plain(x), q = PI.become(f, p, { ...n, id: p.id }); tick(8); commit(withPiano(r, q), { still: true }); const w = pwarn(F().room, q); if (w) tell(w, true); return; }
  if (a === 'pdel') { sel = null; commit(withPiano(r, null, p.id), { still: true }); return tell(p.name + ' removed. Undo brings it back.'); }
}
const pianoTray = () => [tile('pquarter', 'pquarter', '¼ turn'), tile('pdel', 'del', 'Delete', { red: 1 })];
function pianoHint(r) { const p = pickedPiano(); if (!p) return ''; const w = pwarn(r, p); if (drag && drag.k === 'pmove') return w || preading(r, p) || 'Let go to place it.'; if (w) return w; if (pglow && performance.now() < pglow.end && preading(r, p)) return preading(r, p); return 'Drag it to move it. Tap an arrow or slide to turn it.'; }

/* ---------- Edit: find my exact piano, or type its size; each number has a picture of what it measures ---------- */
const PDIMS = { d: p => isGrandP(p) ? ['Length', 'From the front of the keyboard to the tip of the tail'] : ['Depth', 'From the front of the keyboard to the back'], w: () => ['Width', 'Across the keyboard, side to side'], h: () => ['Height', 'From the floor to the top, lid closed'] };
const n1 = v => +v.toFixed(2);
function ptopG(p) { const f = p.d / 2 - 1.5, w = p.w - 5; return `<path class="b" d="M${PI.local(p).map(q => n1(q[0]) + ' ' + n1(q[1])).join('L')}Z"/><path class="kb" d="M${n1(-w / 2)} ${n1(f - 6)}h${n1(w)}v6h${n1(-w)}z"/>` + (p.shape === 'slab' ? '' : `<path class="nl" d="M${n1(-p.w / 2)} ${n1(f - 8.5)}h${n1(p.w)}"/>`); }
function psideG(p) {   // standing on the floor: a grand from the side with its keys at the left, an upright from the front
  const h = p.h, w = p.w; if (isGrandP(p)) { const d = p.d, leg = x => `M${n1(x)} 15h4.500l-1.200 ${n1(h - 15)}h-2.100z`; return `<path class="fl" d="${leg(7)}${leg(d - 14)}"/><path class="nl" d="M17 15v${n1(h - 19)}h-4M21 15v${n1(h - 19)}"/><path class="b" d="M9 0H${n1(d - 1)}q1 0 1 1v13q0 1-1 1H1q-1 0-1-1V8.500q0-1 1-1h6z"/><path class="nl" d="M9 3.500H${n1(d)}"/>`; }
  const key = Math.max(9, h - 29), one = (w - 7) / 14; let black = ''; for (let i = 0; i < 14; i++) if ([1, 1, 0, 1, 1, 1, 0][i % 7]) black += `M${n1(3.5 + (i + .7) * one)} ${n1(key)}h${n1(one * .55)}v2.600h${n1(-one * .55)}z`;
  return `<path class="b" d="M1 0H${n1(w - 1)}q1 0 1 1v${n1(h - 1)}H0V1q0-1 1-1z"/><path class="nl" d="M0 3H${n1(w)}"/><path class="kb" d="M3 ${n1(key)}h${n1(w - 6)}v4.500h${n1(6 - w)}z"/><path class="fl" d="${black}"/><path class="nl" d="M0 ${n1(key + 6)}H${n1(w)}"/>`;
}
const pabove = (p, k) => `<svg width="${n1(p.w * k + 2)}" height="${n1(p.d * k + 2)}" aria-hidden="true"><g transform="translate(${n1(p.w * k / 2 + 1)} ${n1(p.d * k / 2 + 1)}) scale(${k})">${ptopG({ ...p, x: 0, y: 0, a: 0 })}</g></svg>`;
const pstanding = (p, k) => { const w = isGrandP(p) ? p.d : p.w; return `<svg width="${n1(w * k + 2)}" height="${n1(p.h * k + 2)}" aria-hidden="true"><g transform="translate(1 1) scale(${k})">${psideG(p)}</g></svg>`; };
function pfigure(p, f) {   // the orange line runs from where to where
  const W0 = 108, H0 = 80, up = f === 'h', w = up ? isGrandP(p) ? p.d : p.w : p.w, h = up ? p.h : p.d, side = f !== 'w', k = Math.min((W0 - (side ? 30 : 12)) / w, (H0 - (side ? 10 : 24)) / h), x0 = side ? (W0 - w * k - 20) / 2 : (W0 - w * k) / 2, y0 = up ? H0 - 5 - h * k : side ? (H0 - h * k) / 2 : 4, x1 = x0 + w * k, y1 = y0 + h * k, arrow = (x, y, a) => `<path class="ma" d="M0 0-7 4V-4z" transform="translate(${n1(x)} ${n1(y)}) rotate(${a})"/>`;
  const art = up ? `<g transform="translate(${n1(x0)} ${n1(y0)}) scale(${n1(k * 1000) / 1000})">${psideG(p)}</g><path class="nl" d="M2 ${n1(y1)}H${W0 - 2}"/>` : `<g transform="translate(${n1((x0 + x1) / 2)} ${n1((y0 + y1) / 2)}) scale(${n1(k * 1000) / 1000})">${ptopG({ ...p, x: 0, y: 0, a: 0 })}</g>`, X = x1 + 13, Y = y1 + 12;
  const ln = side ? `<path class="mt" d="M${n1(up ? x1 - 4 : isGrandP(p) ? x0 + w * k * .34 : x1 - 3)} ${n1(y0)}H${n1(X + 4)}M${n1(x1)} ${n1(y1)}H${n1(X + 4)}"/><path class="m" d="M${n1(X)} ${n1(y0 + 6)}V${n1(y1 - 6)}"/>${arrow(X, y0, -90)}${arrow(X, y1, 90)}` : `<path class="mt" d="M${n1(x0)} ${n1(y1 - 3)}V${n1(Y + 4)}M${n1(x1)} ${n1(y1 - 3)}V${n1(Y + 4)}"/><path class="m" d="M${n1(x0 + 6)} ${n1(Y)}H${n1(x1 - 6)}"/>${arrow(x0, Y, 180)}${arrow(x1, Y, 0)}`;
  return `<svg viewBox="0 0 ${W0} ${H0}" role="img" aria-label="${PDIMS[f](p)[1]}">${art}${ln}</svg>`;
}
let pedit = null;   // { id, v: the sizes typed so far, bad: which one is out of range }
const ftin = v => { const ft = Math.floor(v / 12 + 1e-9), i = Math.round((v - ft * 12) * 16) / 16; return i >= 12 ? [ft + 1, 0] : [ft, i]; };
const limText = k => `${PDIMS[k](pickedPiano() || { shape: 'box' })[0]} goes from ${fmt(PI.LIM[k][0])} to ${fmt(PI.LIM[k][1])}.`;
function pianoSheet(top) {
  const p = pickedPiano(); if (!p) return top('Piano'); if (!pedit || pedit.id !== p.id) pedit = { id: p.id, v: { w: p.w, d: p.d, h: p.h }, bad: '' }; const q = { ...p, ...pedit.v };
  return top(esc(p.name) + ' settings') + bigB('pfind', 'search', 'Find my exact piano') + '<p class="fine">Or type its size:</p>' + ['d', 'w', 'h'].map(k => { const [n, t] = PDIMS[k](q), [ft, i] = ftin(pedit.v[k]); return `<div class="pdim${pedit.bad === k ? ' bad' : ''}"><div><b>${n}</b><small>${t}</small><div class="pnums"><label><input data-pdim="${k}" data-part="ft" inputmode="numeric" value="${ft}" aria-label="${n}, feet"><i>ft</i></label><label><input data-pdim="${k}" data-part="in" inputmode="decimal" value="${+i.toFixed(3)}" aria-label="${n}, inches"><i>in</i></label></div></div><span class="pfig">${pfigure(q, k)}</span>${pedit.bad === k ? `<span class="perr">${esc(limText(k))}</span>` : ''}</div>`; }).join('') + `<div class="prow">${bigB('pok', 'check', 'OK')}${bigB('x', 'close', 'Cancel')}</div>`;
}
function pianoTyped(e) { const t = e.target; if (!pedit || !t.dataset || !t.dataset.pdim) return; const k = t.dataset.pdim, box = veil.querySelectorAll(`[data-pdim="${k}"]`), ft = parseFloat(box[0].value) || 0, inch = parseFloat(box[1].value) || 0; pedit.v[k] = ft * 12 + inch; const fig = t.closest('.pdim').querySelector('.pfig'), q = { ...pickedPiano(), ...pedit.v }; veil.querySelectorAll('.pdim').forEach((d, j) => { d.querySelector('.pfig').innerHTML = pfigure(q, ['d', 'w', 'h'][j]); }); void fig; }
veil.addEventListener('input', pianoTyped);
function pianoOk() {
  const r = F().room, p = pickedPiano(); if (!p || !pedit) return closeSheet(); for (const k of ['d', 'w', 'h']) { const v = pedit.v[k]; if (!(v >= PI.LIM[k][0] - 1e-9 && v <= PI.LIM[k][1] + 1e-9)) { pedit.bad = k; return openSheet('piano'); } }
  let q = p; for (const k of ['w', 'd', 'h']) if (Math.abs(pedit.v[k] - q[k]) > 1e-6) q = PI.resize(pfloor(r), q, k, pedit.v[k]); pedit = null; closeSheet(); if (q === p) return; const f = pfloor(r); if (PI.inside(f.p, PI.outline(p))) q = PI.settle(f, q) || q; commit(withPiano(r, q), { still: true }); const w = pwarn(F().room, q); if (w) tell(w, true);
}
let pfind = null;   // the search
const prow = z => { const q = { ...PI.SIZES[z], shape: PI.TYPES[PI.SIZES[z].type].shape }; return `<button class="phit" data-act="pgot:size:${z}"><span class="ppic">${isGrandP(q) ? pabove(q, .38) : pstanding(q, .7)}</span><span><b>${esc(PI.SIZES[z].full)}</b><small>Usual size, ${esc(sizeTextP(q))}</small></span></button>`; }, pall = t => `<p class="psub">${t}</p>` + Object.keys(PI.SIZES).map(prow).join('');
const pmodel = k => { const q = PI.listed(k.id); return `<button class="phit" data-act="pgot:model:${esc(k.id)}"><span class="ppic">${isGrandP(q) ? pabove(q, .38) : /upright|small/.test(k.type) ? pstanding(q, .7) : pabove(q, .5)}</span><span><b>${esc(q.name)}</b><small>${{ upright: 'Upright', small: 'Upright', grand: 'Grand', digital: 'Digital', dgrand: 'Digital grand', stage: 'Digital, no stand', square: 'Square grand' }[k.type]}, ${esc(sizeTextP(q))}</small></span></button>`; };
function pfound() {
  const r = Find.find(pfind.q, pfind.maker), max = 24; let h = '';
  if (r.what === 'maker') h = `<p class="fine">${esc(pfind.maker)}, made about ${pfind.year}. The number tells the year, not the size.</p>${pall('Pick the size')}<p class="psub">Or a ${esc(pfind.maker)} model</p>` + r.models.map(pmodel).join('');
  else if (r.what === 'none') h = '<p class="fine">Type any one of these:</p><dl class="peg"><dt>Maker</dt><dd>Yamaha</dd><dt>Model</dt><dd>U1 or Steinway B</dd><dt>Serial number</dt><dd>391234</dd><dt>Size</dt><dd>5′&nbsp;7″</dd><dt>Everyday name</dt><dd>baby grand</dd></dl>';
  else if (r.what === 'serial') h = r.letters || !r.makers.length ? `<p class="fine">That serial number isn’t in this list. A serial number tells the year, not the size, so nothing is lost.</p>${pall('Pick the size')}` : '<p class="psub">Whose serial number is it?</p>' + r.makers.map(m => `<button class="phit w" data-act="pmaker:${esc(m.maker)}|${m.year}"><span><b>${esc(m.maker)}</b><small>Made about ${m.year}</small></span></button>`).join('') + '<button class="phit w" data-act="pmaker:"><span><b>Another maker</b></span></button>';
  else if (r.what === 'nothing') h = `<p class="fine">Nothing found for “${esc(pfind.q.trim())}”. Its size is all the plan needs.</p>${pall('Pick the size')}`;
  else h = (r.own ? `<button class="phit w" data-act="pgot:own:${r.own}|${r.v}"><span><b>${r.own === 'grand' ? 'Grand' : 'Upright'}, exactly ${esc(fmt(r.v))}${r.own === 'grand' ? ' long' : ' high'}</b><small>Your own size</small></span></button>` : '') + r.sizes.map(prow).join('') + r.models.slice(0, max).map(pmodel).join('') + (r.models.length > max ? `<p class="fine">${r.models.length - max} more. Type a little more to narrow it down.</p>` : '');
  const box = veil.querySelector('#pfound'); if (box) box.innerHTML = h;
}
function pfindSheet(top) { if (!pfind) pfind = { q: '', maker: null, year: null }; return top('Find my exact piano') + `<input type="search" id="pq" maxlength="60" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Maker, model or serial number" aria-label="Maker, model, serial number or size" value="${esc(pfind.q)}"><div id="pfound"></div>` + bigB('pback', 'back', 'Back to the sizes'); }
veil.addEventListener('input', e => { if (e.target.id === 'pq' && pfind) { pfind.q = e.target.value.slice(0, 60); pfind.maker = null; pfound(); } });
function pianoGot(how, x) {
  const r = F().room, p = pickedPiano(); if (!p) return closeSheet(); let n;
  if (how === 'size') n = PI.plain(x); else if (how === 'model') n = PI.listed(x); else { const [t, v] = x.split('|'), V = +v; n = { ...PI.plain(t === 'grand' ? V < 68 ? 'baby' : V < 90 ? 'parlor' : 'concert' : V < 45 ? 'console' : 'full'), size: null, name: t === 'grand' ? 'Grand piano' : 'Upright piano', src: 'own', [t === 'grand' ? 'd' : 'h']: V }; }
  if (!n) return; pfind = null; pedit = null; closeSheet(); const q = PI.become(pfloor(r), p, { ...n, id: p.id }); commit(withPiano(r, q), { still: true }); const w = pwarn(F().room, q); tell(w || q.name + '.', !!w);
}

/* ---------- 3D: a block as high as the piano, because a piano is in the way of sound; Share and Export name it ---------- */
function scenePianos(g, r, c, eye, face, up, hits) {
  const L = pis(r).map(p => ({ p, O: PI.outline(p), m: PI.middle(p) })).sort((a, b) => Math.hypot(b.m.x - eye.x, b.m.y - eye.y) - Math.hypot(a.m.x - eye.x, a.m.y - eye.y)), hot = rgb(ink.hot), base = rgb(ink.cDoor);
  for (const { p, O } of L) {
    const on = isPi() && sel.id === p.id, col = on ? mix(base, hot, .45) : base, z = p.h * up, n = O.length, cw = PI.area ? PI.area(O) > 0 : true;
    const sides = O.map((a, i) => { const b = O[(i + 1) % n], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ex = b.x - a.x, ey = b.y - a.y, nx = cw ? ey : -ey, ny = cw ? -ex : ex; return { a, b, d: Math.hypot(mx - eye.x, my - eye.y), sees: (eye.x - mx) * nx + (eye.y - my) * ny > 0 || true }; }).sort((u, v) => v.d - u.d);
    for (const s of sides) face([[s.a.x, s.a.y, 0], [s.b.x, s.b.y, 0], [s.b.x, s.b.y, z], [s.a.x, s.a.y, z]], css(col, .78), css(col, .6));
    const t = face(O.map(q => [q.x, q.y, z]), css(col, 1), css(col, .6)); if (hits && t && t.length > 2) hits.push({ t: 'pi', id: p.id, s: t });
  }
}
const pianoWords = r => pis(r).map(p => `${p.name}, ${sizeTextP(p)}: ${fmt(p.w)} wide, ${fmt(p.d)} deep, ${fmt(p.h)} high${pwarn(r, p) ? ' (' + pwarn(r, p).replace(/\.$/, '').toLowerCase() + ')' : ''}`);
const pianoSvg = (r, n, pts) => pis(r).map(p => { const O = PI.outline(p), m = PI.middle(p); return `<polygon fill="#ffffff" stroke="#2a4d8f" stroke-width=".8" points="${pts(O)}"/><text x="${n(m.x)}" y="${n(m.y + 2.8)}" fill="#1d2f57">${esc(p.name)}</text>`; }).join('');
const pianoData = r => pis(r).map(p => ({ name: p.name, kind: p.type, size: p.size || null, model: p.model || null, width: +p.w.toFixed(3), depth: +p.d.toFixed(3), height: +p.h.toFixed(3), x: +p.x.toFixed(3), y: +p.y.toFixed(3), turn: +PI.norm(p.a).toFixed(2) }));
const turnPianos = (q, C, deg) => { if (q.pi) q.pi = q.pi.map(p => PI.turn(p, deg, C)); };

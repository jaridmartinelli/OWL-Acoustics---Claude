// U-48 (owner, 2026-12-27: "90° doesn't snap at all. I don't think 180° does either."): square and straight corners catch wherever a pulled corner makes one.
// Each case pulls a real finger path: it starts on the corner's handle, swings away from the target, comes back slowing down, stops a few px short, pauses (long enough for fine moving to start), nudges and lets go.
// Cases: 90° at the corner (square, turned and slanted rooms), 270° at an inside corner, 90° and 180° at a neighbour, 180° at the corner, a corner on a rail, the owner's folded room pulled straight.
// Each runs in the Floor Plan Creator style and the earlier style, ending 3 px short (with a pause, slow and fast; 9, 12 and 10 px before U-61); controls ending 12 and 40 px short must not catch.
// PAGE=<older page> runs the same on an older build and passes only if that build misses (proof the checks bite).
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const rot = (pts, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [+(x * c - y * s).toFixed(4), +(x * s + y * c).toFixed(4)]); };
const SQ = [[0, 0], [180, 0], [180, 144], [0, 144]], ROT = rot(SQ, 25), RC = rot([[180, 144]], 25)[0];
const C = [   /* name, room, corner pulled, target (world), what must hold after (corner index in the start room, angle, or a merged corner) */
  ['90° at the corner, square room', [[0, 0], [180, 0], [214, 172], [0, 144]], 2, [180, 144], { at: 2, deg: 90, kind: 'circle' }],
  ['90° at the corner, room turned 25°', ROT.map((p, i) => i === 2 ? [p[0] + 28, p[1] + 20] : p), 2, RC, { at: 2, deg: 90, kind: 'circle' }],
  ['90° at the corner, slanted room', [[55.1, 48], [157.5, 0], [185, 165], [0, 143.5]], 2, null, { at: 2, deg: 90, kind: 'circle' }],
  ['270° at an inside corner (L room)', [[0, 0], [200, 0], [200, 80], [124, 104], [100, 160], [0, 160]], 3, [100, 80], { at: 3, deg: 270, kind: 'circle' }],
  ['90° next door: the corner before the pulled one, room turned 25°', ROT.map((p, i) => i === 2 ? [p[0] + 14, p[1] + 9] : i === 1 ? [p[0] + 6, p[1] - 10] : p), 2, 'nb90', { at: 1, deg: 90, kind: 'nb' }],
  ['180° next door: the pulled corner lines up with the wall before it', [[0, 0], [200, 0], [200, 150], [100, 190], [0, 150]], 3, [200, 240], { merged: 2, kind: 'along' }],
  ['180° at the corner: a bent wall pulled straight', [[0, 0], [200, 0], [200, 150], [100, 182], [0, 150]], 3, [100, 150], { merged: 3, kind: 'pq' }],
  ['90° next door on a rail (one wall square, one slanted)', [[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]], 1, 'rail', { at: 0, deg: 90, kind: 'rail' }],
  ['the owner\'s folded room: the folded corner pulled straight', [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]], 2, [362, 0], { merged: 2, kind: 'pq' }],
];
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const style of ['fpc', 'paper']) for (const [name, pts, ci, tgt, want] of C) for (const [how, short, pause, fast] of [['paused', 3, 1000, false], ['slow', 3, 0, false], ['fast', 3, 0, true], ['control: 12 px short', 12, 0, false], ['control: 40 px short', 40, 0, false]]) {   /* U-61 (owner, 2026-12-30: "The snapping is way to strong"): the catch is 4 px, so the finger stops 3 px short, and 12 px short (which used to catch) no longer does */
    const h = await open(PAGE, [414, 810], { calm: true, browser, style });
    await h.ev(s => { if (__t.S.style !== s) __t.S.style = s; __t.S.mag = 'smart'; }, style); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.ev(() => __t.act('fit')); await h.wait(250);
    const T = await h.ev(([ci, tgt]) => { const r = __t.room(), P = __t.P, n = r.p.length, Q = k => r.p[P.mod(k, n)];
      if (Array.isArray(tgt)) return { x: tgt[0], y: tgt[1] };
      if (tgt === null) { const p = Q(ci - 1), q = Q(ci + 1), c = r.p[ci], m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, R = Math.hypot(q.x - p.x, q.y - p.y) / 2, v = Math.hypot(c.x - m.x, c.y - m.y); return { x: m.x + (c.x - m.x) * R / v, y: m.y + (c.y - m.y) * R / v }; }
      if (tgt === 'nb90') { const b = Q(ci - 1), a = Q(ci - 2), c = r.p[ci], l = Math.hypot(b.x - a.x, b.y - a.y), ux = -(b.y - a.y) / l, uy = (b.x - a.x) / l, t = (c.x - b.x) * ux + (c.y - b.y) * uy; return { x: b.x + ux * t * .45, y: b.y + uy * t * .45 }; }
      if (tgt === 'rail') { const c0 = Q(ci - 1), far = Q(ci - 2), c = r.p[ci], dx = c0.x - far.x, dy = c0.y - far.y, l = Math.hypot(dx, dy), ux = -dy / l, uy = dx / l, t = (c.x - c0.x) / ux; return { x: c.x, y: c0.y + uy * t }; }
    }, [ci, tgt]);
    const off = await h.ev(([ci, T, want]) => { const r = __t.room(), P = __t.P, n = r.p.length, Q = k => r.p[P.mod(k, n)], u = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };   /* the way off the target: across the circle or line the target lies on, so a short finger is truly short */
      const p = Q(ci - 1), q = Q(ci + 1); if (want.kind === 'circle') return u(T.x - (p.x + q.x) / 2, T.y - (p.y + q.y) / 2); if (want.kind === 'pq') return u(-(q.y - p.y), q.x - p.x); if (want.kind === 'rail') { const w = __t.P.walls(r)[ci]; return { x: w.ux, y: w.uy }; }
      if (want.kind === 'nb') { const b = Q(ci - 1), a = Q(ci - 2), v = u(b.x - a.x, b.y - a.y), m = { x: (b.x + q.x) / 2, y: (b.y + q.y) / 2 }, R = Math.hypot(q.x - b.x, q.y - b.y) / 2, gap = k => Math.abs(Math.hypot(T.x + v.x * k - m.x, T.y + v.y * k - m.y) - R); return gap(8) > gap(-8) ? v : { x: -v.x, y: -v.y }; }   /* end off the target on the side away from the corner's own square, so only the neighbour's is near */ if (want.kind === 'along') { const b = Q(ci - 1), a = Q(ci - 2); return u(-(b.y - a.y), b.x - a.x); } return { x: 1, y: 0 }; }, [ci, T, want]);
    const watch = await h.ev(([ci, want]) => { const r = __t.room(), n = r.p.length; return want.merged !== undefined ? null : r.p[want.kind === 'nb' || want.kind === 'rail' ? __t.P.mod(ci - 1, n) : ci].id; }, [ci, want]);
    const g = await h.ev(([ci, T, off]) => { const r = __t.room(), b = document.querySelector('#stage').getBoundingClientRect(), id = r.p[ci].id; __t.sel = { t: 'c', id }; __t.refresh(); return null; }, [ci, T, off]); await h.wait(300); const g2 = await h.ev(([ci, T, off]) => { const r = __t.room(), b = document.querySelector('#stage').getBoundingClientRect(), id = r.p[ci].id; const k = __t.pads.find(k => k.corner && k.id === id) || __t.pads.find(k => k.id === id); const c = { x: __t.X(r.p[ci].x), y: __t.Y(r.p[ci].y) }, t = { x: __t.X(T.x), y: __t.Y(T.y) }, h0 = k ? { x: k.x, y: k.y } : c; const o2 = { x: __t.X(T.x + off.x * 10) - t.x, y: __t.Y(T.y + off.y * 10) - t.y }, ol = Math.hypot(o2.x, o2.y) || 1; return { b: [b.x, b.y], h: [h0.x + b.x, h0.y + b.y], d: [h0.x - c.x, h0.y - c.y], t: [t.x + b.x, t.y + b.y], o: [o2.x / ol, o2.y / ol] }; }, [ci, T, off]); void g;
    const G = g2, tf = [G.t[0] + G.d[0], G.t[1] + G.d[1]], dir = [tf[0] - G.h[0], tf[1] - G.h[1]], L = Math.hypot(...dir) || 1, side = G.o, away = [tf[0] + side[0] * 45 - dir[0] / L * 20, tf[1] + side[1] * 45 - dir[1] / L * 20], end = [tf[0] + side[0] * short, tf[1] + side[1] * short];
    await h.T('touchStart', [G.h]); await h.wait(30);
    for (let s = 1; s <= 10; s++) { const f = s / 10; await h.T('touchMove', [[G.h[0] + (away[0] - G.h[0]) * f, G.h[1] + (away[1] - G.h[1]) * f]]); await h.wait(16); }
    const N = fast ? 5 : 16; for (let s = 1; s <= N; s++) { const f = 1 - (1 - s / N) ** 2; await h.T('touchMove', [[away[0] + (end[0] - away[0]) * f, away[1] + (end[1] - away[1]) * f]]); await h.wait(fast ? 16 : 24 + s * 4); }
    if (pause) { await h.wait(pause); await h.T('touchMove', [[end[0] + .6, end[1]]]); await h.wait(80); }
    if (fast) await h.wait(48);   /* the finger stays down; a busy CI machine may not have drawn the last fast move yet (failed twice in CI, Dec 30, never here) */
    const during = await h.ev(() => __t.drag ? (__t.drag.marks || []).map(m => m.deg).join(',') || (__t.drag.rightAt ? '90' : '') : 'no drag'), dbg = await h.ev(() => __t.drag ? __t.drag.k + ' ' + JSON.stringify(__t.drag.dbg || null) : 'no drag');
    await h.T('touchEnd', []); await h.wait(250);
    const after = await h.ev(([watch, n0]) => { const r = __t.room(), P = __t.P; if (!watch) return { n: r.p.length, n0 }; const j = r.p.findIndex(p => p.id === watch); return { n: r.p.length, n0, deg: j < 0 ? -1 : P.angle(r, j), all: r.p.map((p, i) => +P.angle(r, i).toFixed(2)).join(' ') }; }, [watch, pts.length]);
    const ok = want.merged !== undefined ? after.n < pts.length : after.n === pts.length && Math.abs(after.deg - want.deg) < .01, ctl = short >= 12;
    const tag = `${style === 'fpc' ? 'Floor Plan Creator style' : 'earlier style'}, ${name}, ${how}`;
    if (ctl) line(!ok, `${tag}: does not catch (${after.deg !== undefined ? after.deg.toFixed(2) + '°' : after.n + ' corners'})`);
    else { line(ok, `${tag}: catches (${after.deg !== undefined ? after.deg.toFixed(3) + '°' : after.n + ' corners, was ' + pts.length})${ok ? '' : ' drag ' + dbg + ' angles ' + (after.all || '') + ' T ' + JSON.stringify(T) + ' stage ' + G.b.map(Math.round) + ' handle ' + G.h.map(Math.round) + ' target ' + G.t.map(Math.round) + ' away ' + away.map(Math.round) + ' end ' + end.map(Math.round)}`); if (!OLD) line(!!during && during !== 'no drag' && during.length > 0, `${tag}: shows the mark while held (${during || 'none'})`); }
    if (h.errors.length) line(false, `${tag}: script error ${h.errors[0]}`); await h.ctx.close();
  }
  /* the room's turning handle: a room turned 25° is turned back to 1° or 1.8° short of square and lets go; a wall must end up square to the screen */
  for (const short of [1, 1.8]) {   /* U-61: the turn catches within 2° (was 4°) */
    const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await h.ev(() => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.S.mag = 'smart'; }); await load(h, 'P.make(' + JSON.stringify(ROT) + ')', { set: false }); await h.ev(() => { __t.act('fit'); __t.sel = { t: 'r', id: 'room' }; __t.refresh(); }); await h.wait(250);
    const g = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(), cx = r.p.reduce((s, p) => s + p.x, 0) / r.p.length, cy = r.p.reduce((s, p) => s + p.y, 0) / r.p.length; for (const k of __t.pads) { const v = __t.hit(k.x, k.y); if (v && v.t === 'rot') return { h: [k.x + b.x, k.y + b.y], c: [__t.X(cx) + b.x, __t.Y(cy) + b.y] }; } return null; });
    if (!g) { line(false, 'turning handle found on a picked room'); await h.ctx.close(); continue; }
    const R = Math.hypot(g.h[0] - g.c[0], g.h[1] - g.c[1]), a0 = Math.atan2(g.h[1] - g.c[1], g.h[0] - g.c[0]), turn = (-25 + short) * Math.PI / 180;
    await h.T('touchStart', [g.h]); await h.wait(30); for (let s = 1; s <= 18; s++) { const f = 1 - (1 - s / 18) ** 2, a = a0 + turn * f; await h.T('touchMove', [[g.c[0] + R * Math.cos(a), g.c[1] + R * Math.sin(a)]]); await h.wait(20 + s * 3); } await h.wait(400); await h.T('touchEnd', []); await h.wait(250);
    const off = await h.ev(() => Math.min(...__t.P.walls(__t.room()).map(w => { const a = Math.abs(Math.atan2(w.uy, w.ux) * 180 / Math.PI) % 90; return Math.min(a, 90 - a); })));
    line(off < .01, `turning handle: a room turned back to ${short}° short of square ends square to the screen (${off.toFixed(3)}° off)`); await h.ctx.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

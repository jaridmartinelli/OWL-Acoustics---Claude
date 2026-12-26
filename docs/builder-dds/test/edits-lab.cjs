// Owner's Room Lab E list, 2026-12-26 evening (U-43), checked with real touch events on a 414 x 810 page:
//  1. "the moveable points are missing the handles that show the angle of the users finger in real time and adjusts it"
//  2. "The angle is overlapping the handles"
//  3. "The numbers move all over the place when using the handles ... I don't want the numbers to leave the canvas or line"
//  4. "The drag and drop for the shapes don't preview the drop when dragging them to a location"
//  5. "A right angle 90° should signal somewhere and soft snap when it does so I can see it's happened"
// Fails (exit 1) when any of them goes wrong.
const { open, chromium, load, SQ, at, on, st } = require('./lab-kit.cjs');
const rec = h => h.ev(() => { window.__r = []; window.__ron = true; const f = () => { if (!window.__ron) return; const { P } = __t, r = __t.room(), W = P.walls(r), sb = document.querySelector('#stage').getBoundingClientRect();
  const L = __t.lines.filter(e => e.key && e.text && /^(len|ang):/.test(e.key)).map(e => { const [k, id] = e.key.split(':'); let a = null; if (k === 'len') { const w = W.find(w => w.id === id); if (w) a = [__t.X((w.a.x + w.b.x) / 2), __t.Y((w.a.y + w.b.y) / 2)]; } else { const p = r.p.find(p => p.id === id); if (p) a = [__t.X(p.x), __t.Y(p.y)]; } return { key: e.key, x: e.x, y: e.y, w: e.lw || 0, h: e.hh || 0, ax: a && a[0], ay: a && a[1] }; });
  const grip = (__t.pads || []).find(k => k.grip); window.__r.push({ t: performance.now(), drag: __t.drag && __t.drag.k, L, W: sb.width, H: sb.height, pads: (__t.pads || []).map(k => k.box), grip: grip ? { x: grip.x, y: grip.y, a: grip.a, leash: !!grip.leash } : null, angs: r.p.map((p, i) => +P.angle(r, i).toFixed(3)), right: __t.drag && __t.drag.rightAt || null }); requestAnimationFrame(f); }; requestAnimationFrame(f); });
const stop = h => h.ev(() => { window.__ron = false; return window.__r; });
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const boxOf = l => [l.x - l.w / 2, l.y - l.h / 2, l.x + l.w / 2, l.y + l.h / 2];
function labels(R) { let jumps = 0, off = 0, over = 0; const ex = []; for (let k = 1; k < R.length; k++) { const a = new Map(R[k - 1].L.map(l => [l.key, l])); for (const l of R[k].L) { const p = a.get(l.key); if (p && p.ax !== null && l.ax !== null && Math.hypot((l.x - l.ax) - (p.x - p.ax), (l.y - l.ay) - (p.y - p.ay)) > 12) { jumps++; if (ex.length < 8) ex.push(`${l.key.split(':')[0]} f${k} ${Math.round(p.x - p.ax)},${Math.round(p.y - p.ay)}→${Math.round(l.x - l.ax)},${Math.round(l.y - l.ay)}`); } const b = boxOf(l); if (b[0] < -1 || b[1] < -1 || b[2] > R[k].W + 1 || b[3] > R[k].H + 1) off++; if (l.key.startsWith('ang')) for (const q of R[k].pads) if (q && overlap(b, q) > 4) over++; } } return { jumps, off, over, ex }; }
const arc = (c, n, rad, k = 1) => { const pts = [c]; for (let i = 1; i <= n; i++) { const a = i / n * Math.PI; pts.push([c[0] + rad * Math.sin(a) * k, c[1] - rad * (1 - Math.cos(a)) / 2]); } return pts; };
(async () => {
  const browser = await chromium.launch(); let bad = 0; const line = (ok, t) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  /* 1 to 3: a corner pulled around, in two rooms and both directions */
  for (const [name, code, i, k] of [['square room, corner 1', SQ, 1, 1], ['square room, corner 2, leftwards', SQ, 2, -1], ['L room, corner 1', 'P.shape("l")', 1, 1], ['L room, corner 3', 'P.shape("l")', 3, -1]]) {
    const h = await open('room-lab-e', [414, 810], { browser, calm: true }); await load(h, code, { set: false }); const c = await at(h, i);
    h.finger = { radiusX: 18, radiusY: 10, rotationAngle: 30 }; await rec(h); await h.drag(arc(c, 30, 50, k), { step: 4, ms: 16, wobble: 1, stay: true, mid: async () => { h.finger = { radiusX: 18, radiusY: 10, rotationAngle: 70 }; await h.T('touchMove', [[c[0] + 2 * k, c[1] - 1]]); await h.wait(120); } }); await h.T('touchEnd', []); await h.wait(80);
    const R = (await stop(h)).filter(f => f.drag === 'corner'); const g = R.filter(f => f.grip), late = R.slice(-3).filter(f => f.grip), deg = f => ((f.grip.a * 180 / Math.PI) % 180 + 180) % 180;
    line(g.length >= R.length * .9 && g.every(f => f.grip.leash), `${name}: a handle under the finger, tied to the point, in ${g.length} of ${R.length} frames`);
    const early = g.slice(2, Math.floor(g.length / 2)); line(early.length && early.every(f => Math.abs(deg(f) - 30) < 2) && late.length && late.every(f => Math.abs(deg(f) - 70) < 2), `${name}: the handle turns with the finger (30° then 70°): ${early.length ? deg(early[0]).toFixed(0) : '?'}° then ${late.length ? deg(late[late.length - 1]).toFixed(0) : '?'}°`);
    const s = labels(R); line(s.over === 0, `${name}: the angle never covers a handle (${s.over} frames)`); line(s.off === 0, `${name}: no number leaves the drawing (${s.off})`); line(s.jumps <= 4, `${name}: numbers jump ${s.jumps} times against their line or corner (at most 4)${s.jumps > 4 ? ': ' + s.ex.join('; ') : ''}`);
    if (h.errors.length) line(false, `${name}: script error ${h.errors[0]}`); await h.ctx.close();
  }
  /* 2. at rest: a picked corner's angle clear of every handle, in several rooms */
  for (const [name, code] of [['square', SQ], ['L', 'P.shape("l")'], ['U', 'P.shape("u")'], ['T', 'P.shape("t")'], ['small square', 'P.shape("square", 72, 60)']]) {
    const h = await open('room-lab-e', [414, 810], { browser, calm: true }); await load(h, code, { set: false }); const n = (await st(h)).room.p.length; let over = 0;
    for (let i = 0; i < n; i++) { await h.ev(i => { __t.sel = { t: 'c', id: __t.room().p[i].id }; __t.refresh(); }, i); await h.wait(60); over += await h.ev(() => { const L = __t.lines.filter(e => e.key && e.key.startsWith('ang:')); let o = 0; for (const e of L) { const b = [e.x - e.lw / 2, e.y - e.hh / 2, e.x + e.lw / 2, e.y + e.hh / 2]; for (const k of __t.pads) { const q = k.box, a = Math.max(0, Math.min(b[2], q[2]) - Math.max(b[0], q[0])) * Math.max(0, Math.min(b[3], q[3]) - Math.max(b[1], q[1])); if (a > 4) o++; } } return o; }); }
    line(over === 0, `${name} room, each corner picked: angles cover a handle ${over} times`); await h.ctx.close();
  }
  /* 4. pieces carried: the drop spot shows under the piece, and what it adds is drawn while dragging */
  for (const k of ['square', 'l', 'u', 't', 'slant', 'nook', 'corner', 'door', 'window', 'level']) {
    const h = await open('room-lab-e', [414, 810], { browser, calm: true }); await load(h, SQ, { set: false }); if (['door', 'window', 'level'].includes(k)) { await h.ev(() => __t.act('tab:add')); await h.wait(100); }
    const a = await h.mid(`[data-piece="${k}"]`), to = k === 'slant' ? await at(h, 1) : ['square', 'l', 'u', 't', 'level'].includes(k) ? await on(h, 0, 90, 72) : await on(h, 2, 60); let m = null;
    await h.drag([a, [a[0], a[1] - 40], [to[0], to[1] + 140]], { step: 8, ms: 16, stay: true, mid: async () => { /* the piece rides above the finger: bring its drop spot onto the target */ for (let j = 0; j < 30; j++) { const d = await h.ev(() => __t.carry && __t.carry.at && [__t.carry.at.x, __t.carry.at.y]); const sb = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x, b.y]; }); if (!d) break; const dx = to[0] - (d[0] + sb[0]), dy = to[1] - (d[1] + sb[1]); if (Math.hypot(dx, dy) < 4) break; const f = await h.ev(() => [__t.finger.x, __t.finger.y]); await h.T('touchMove', [[f[0] + sb[0] + dx * .7, f[1] + sb[1] + dy * .7]]); await h.wait(40); } await h.wait(120); m = await h.ev(() => ({ at: !!(__t.carry && __t.carry.at), live: !!__t.live, accent: !!__t.live && __t.live.w.some(w => w.id.startsWith(__t.carry.id)) || !!(__t.live && __t.live.o.some(o => o.id.startsWith(__t.carry.id))) || !!(__t.live && (__t.live.f || []).some(f => f.id === __t.carry.got)) })); } });
    await h.T('touchEnd', []); await h.wait(120); line(m && m.at && m.live && (m.accent || ['square', 'l', 'u', 't'].includes(k)), `carry ${k}: drop spot ${m && m.at}, preview ${m && m.live}, new part marked ${m && m.accent}`); await h.ctx.close();
  }
  /* 5. 90°: a corner moved alone, out of square and back: it catches 90, shows the mark and holds */
  { const h = await open('room-lab-e', [414, 810], { browser, calm: true }); await load(h, SQ, { set: false }); const c = await at(h, 1); await h.tapAt(...c); await h.wait(60); await h.ev(() => __t.act('alone')); await h.wait(60);
    await rec(h); const pts = [c, [c[0] + 28, c[1] + 6], [c[0] + 8, c[1] + 2], [c[0] + 3, c[1] + 1], [c[0] + 1, c[1]]]; await h.drag(pts, { step: 1.5, ms: 22, wobble: .8, stay: true }); await h.wait(300); const R = (await stop(h)).filter(f => f.drag === 'corner'); await h.T('touchEnd', []); await h.wait(100);
    const out = R.findIndex(f => Math.abs(f.angs[1] - 90) > 3), back = out >= 0 ? R.slice(out) : [], snapped = back.filter(f => f.angs[1] === 90), marked = back.filter(f => f.angs[1] === 90 && f.right), near = back.filter(f => f.angs[1] !== 90 && Math.abs(f.angs[1] - 90) < 1.5);
    line(out >= 0, `90°: the corner left square (${out >= 0 ? R[out].angs[1] : '-'}°)`); line(snapped.length >= 5, `90°: it caught 90° on the way back (${snapped.length} frames)`); line(marked.length === snapped.length && snapped.length > 0, `90°: the square mark shows whenever it is 90° (${marked.length} of ${snapped.length})`); line(near.length <= 3, `90°: it does not hover just off 90° (${near.length} frames within 1.5°)`);
    const end = (await st(h)).room; line(Math.abs(require('../src/poly.js').angle(end, 1) - 90) < .01, '90°: let go there, it stays 90°'); await h.ctx.close(); }
  await browser.close(); console.log(`\n== ${bad ? bad + ' failed' : 'all five edits hold'}`); if (bad) process.exit(1);
})();

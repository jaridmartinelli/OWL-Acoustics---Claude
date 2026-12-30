// U-58 (owner, 2026-12-29): "There is no way to tell that there is a point on the wall on the bottom. It shows the halfway mark, but it's missing the end
// point when not tapped. This makes it had to find the points to tap to adjust."
// In Blueprint, with nothing picked, a point put into a straight wall has a mark on the wall. U-60 (owner, 2026-12-30: "the point should not be so prominent
// when it's not selected ... A little line would be done, just make sure the halfway mark stays looking the same and the new mark is different"): a short
// line across the wall's thickness, from its inside face outward; the halfway tick points into the room.
// Checked on 360 x 640 and 414 x 810, light and dark, zoomed out, fitted and zoomed in, in rooms with one split, two splits on one wall, a split on a
// slanted wall, a door that ends at the split and a very short piece:
//   1. one mark per point in a straight wall, none at a real corner, each on the middle of the wall, a short line pointing out of the room, painted (its pixels read back)
//   2. its colour against the floor and the wall band: at least 3:1 (WCAG 2.1 AA for graphics)
//   3. no number and no note on it (the owner's room is also checked with a shown note on each piece)
//   4. a tap on it, or 10 px from it, picks that point; a tap on the wall 30 px away picks the wall; a tap on a halfway tick picks the wall;
//      a tap on the door's middle picks the door; then a drag from the point's handle moves it along the wall
// PAGE=<older page> runs the same on an older build and passes only if that build fails some. SHOTS=1 prints pictures between ===PNG name=== lines.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const BOX = 'P.make([[0,0],[319,0],[319,276],[0,276]])';
const ROOMS = {
  'owner room (20′ | 6′ 7″ along the bottom)': `P.split(${BOX}, 2, 79).room`,
  'owner room with notes on both pieces': `(() => { const r = P.split(${BOX}, 2, 79).room; r.w[2].note = { text: 'Hello this is a test to see how long can', show: true }; r.w[3].note = { text: 'radiator', show: true }; return r; })()`,
  'two splits on one wall': 'P.split(P.split(P.make([[0,0],[200,0],[200,150],[0,150]]), 0, 40).room, 1, 70).room',
  'split on a slanted wall': 'P.split(P.make([[55.1,48],[157.5,0],[157.5,143.5],[0,143.5]]), 3, 60).room',
  'door ending at the split': '(() => { let r = P.split(P.make([[0,0],[200,0],[200,150],[0,150]]), 0, 80).room; return P.addOpening(r, "door", r.w[0].id, 46, { width: 32 }).room; })()',
  'very short piece (8″)': `P.split(${BOX}, 0, 8).room`,
};
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const shot = async (h, name) => { if (!process.env.SHOTS) return; const b = (await h.p.screenshot()).toString('base64'); console.log(`===PNG ${OLD ? 'before' : 'after'}-${name}===`); for (let i = 0; i < b.length; i += 4000) console.log(b.slice(i, i + 4000)); console.log('===END==='); };
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  for (const size of [[360, 640], [414, 810]]) for (const theme of ['light', 'dark']) for (const [name, code] of Object.entries(ROOMS)) for (const zoom of ['fit', 'out', 'in']) {
    if (zoom !== 'fit' && (size[0] !== 414 || name.startsWith('two') || name.startsWith('door'))) continue;
    const where = `${name}, ${size[0]}x${size[1]}, ${theme}, ${zoom === 'fit' ? 'fitted' : zoom === 'in' ? 'zoomed in' : 'zoomed out'}`;
    const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, code, { set: false });
    await h.ev(z => { __t.sel = null; if (z !== 'fit') { const k = z === 'in' ? 1.8 : .6, c = __t.cam, st = document.querySelector('#stage'), cx = st.clientWidth / 2, cy = st.clientHeight * .4; c.ox = cx + (c.ox - cx) * k; c.oy = cy + (c.oy - cy) * k; c.s *= k; __t.zoomed = true; } __t.refresh(); }, zoom); await h.wait(250);
    const v = await h.ev(() => {
      const r = __t.room(), W = __t.P.walls(r), n = W.length, K = __t.fpcInk || {}, marks = K.split, flat = r.p.map((p, i) => { const u = W[__t.P.mod(i - 1, n)], w = W[i]; return Math.abs(u.ux * w.uy - u.uy * w.ux) < 1e-4 && u.ux * w.ux + u.uy * w.uy > 0; });
      const cv = document.querySelector('#cv'), g = cv.getContext('2d'), k = cv.width / cv.getBoundingClientRect().width, px = (x, y) => { const d = g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data; return '#' + [0, 1, 2].map(i => d[i].toString(16).padStart(2, '0')).join(''); };
      const css = name => { const e = document.createElement('i'); e.style.color = `var(${name})`; document.body.append(e); const m = getComputedStyle(e).color.match(/\d+(\.\d+)?/g).map(Number); e.remove(); return '#' + m.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join(''); };
      const boxes = [...__t.lines.filter(e => !e.area && e.lw).map(e => ({ key: e.key, text: e.text, b: [e.x - e.lw / 2, e.y - e.hh / 2, e.x + e.lw / 2, e.y + e.hh / 2] })), ...[...document.querySelectorAll('.num')].filter(b => !b.classList.contains('gone')).map(b => { const q = b.getBoundingClientRect(), s = document.querySelector('#stage').getBoundingClientRect(); return { key: b.dataset.num, text: b.textContent, b: [q.left - s.x, q.top - s.y, q.right - s.x, q.bottom - s.y] }; })];
      const out = { known: Array.isArray(marks), want: flat.map((f, i) => f ? r.p[i].id : null).filter(Boolean), marks: [], chain: css('--chain'), floor: css('--floor'), band: css('--bpWall') };
      for (const m of marks || []) { const i = r.p.findIndex(p => p.id === m.id), w = W[i], q = { x: __t.X(w.a.x), y: __t.Y(w.a.y) }, o = { x: __t.X(w.a.x - w.nx * (r.th > 0 ? r.th : 4.5) / 2), y: __t.Y(w.a.y - w.ny * (r.th > 0 ? r.th : 4.5) / 2) }, ang = [0, 1, 2, 3, 4, 5, 6, 7].map(a => a * Math.PI / 4);
        const ring = ang.map(a => [-1.5, -1, -.5, 0, .5, 1, 1.5].map(d => px(m.x + Math.cos(a) * (m.R + d), m.y + Math.sin(a) * (m.R + d)))), mid = px(m.x, m.y), hit = boxes.filter(e => e.b[0] < m.x + m.R && e.b[2] > m.x - m.R && e.b[1] < m.y + m.R && e.b[3] > m.y - m.R).map(e => e.key + ' ' + e.text);
        out.marks.push({ seam: m.a ? [.25, .5, .75].map(t => [-1, 0, 1].map(d => { const dx = m.b.x - m.a.x, dy = m.b.y - m.a.y, L = Math.hypot(dx, dy) || 1; return px(m.a.x + dx * t - dy / L * d, m.a.y + dy * t + dx / L * d); })) : [], out: m.a ? (m.b.x - m.a.x) * w.nx + (m.b.y - m.a.y) * w.ny : 1, len: m.a ? Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y) : 0, bandPx: (r.th > 0 ? r.th : 4.5) * __t.cam.s, id: m.id, x: m.x, y: m.y, R: m.R, off: Math.hypot(m.x - o.x, m.y - o.y), ring, mid, hit, inView: m.x > 0 && m.y > 0 && m.x < cv.getBoundingClientRect().width && m.y < document.querySelector('#stage').clientHeight }); }
      return out; });
    line(v.known && v.marks.length === v.want.length && v.want.every(id => v.marks.some(m => m.id === id)), `${where}: one mark for each point in a straight wall, none at a real corner (${v.known ? v.marks.length : 'no marks'} of ${v.want.length})`);
    if (!v.known) { await h.p.close(); continue; }
    const shown = v.marks.filter(m => m.inView);
    line(shown.every(m => m.off < 1.5), `${where}: each mark sits on the middle of its wall${shown.some(m => m.off >= 1.5) ? ' (off by ' + Math.max(...shown.map(m => m.off)).toFixed(1) + ' px)' : ''}`);
    const near = (a, b) => { const p = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), q = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return p.every((x, i) => Math.abs(x - q[i]) < 60); };
    const rgb = a => [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), dist = (a, b) => Math.hypot(...rgb(a).map((x, i) => x - rgb(b)[i])), inked = cs => { const c = cs.reduce((p, q) => dist(q, v.floor) > dist(p, v.floor) ? q : p); return dist(c, v.chain) < dist(c, v.floor); };   /* at each of 8 places round the ring, the pixel least like the floor is nearer the line colour than the floor colour */
    const inked2 = cs => { const c = cs.reduce((p, q) => Math.min(dist(q, v.floor), dist(q, v.band)) > Math.min(dist(p, v.floor), dist(p, v.band)) ? q : p); return dist(c, v.chain) < Math.min(dist(c, v.floor), dist(c, v.band)); };   /* U-60: along the line, the pixel least like the floor and the wall band is nearer the line colour */
    line(shown.every(m => m.seam.length === 3 && m.seam.every(inked2) && m.out < 0 && m.len <= Math.max(m.bandPx, 7) + .6), `${where}: each mark is a short line across the wall, from its inside face outward (the halfway mark points into the room), no longer than the wall is thick or 7 px${shown.length ? ' (' + shown[0].len.toFixed(1) + ' px, band ' + shown[0].bandPx.toFixed(1) + ' px)' : ''}`);
    if (zoom === 'fit' && size[0] === 414) line(ratio(v.chain, v.floor) >= 3 && ratio(v.chain, v.band) >= 3, `${theme}: the mark's colour against the floor ${ratio(v.chain, v.floor).toFixed(1)}:1 and the wall band ${ratio(v.chain, v.band).toFixed(1)}:1 (at least 3:1, WCAG 2.1 AA for graphics)`);
    line(shown.every(m => !m.hit.length), `${where}: no number or note on a mark${shown.some(m => m.hit.length) ? ': ' + shown.flatMap(m => m.hit).join(', ') : ''}`);
    if (zoom === 'fit') await shot(h, `${name.split(' ')[0]}-${size[0]}-${theme}`);
    if (zoom === 'fit' && theme === 'light' && shown.length) {
      const st = await h.ev(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return [s.x, s.y]; }), pick = async f => { await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(450); const xy = await f(); if (!xy) return 'skip'; await h.tapAt(xy[0] + st[0], xy[1] + st[1]); await h.wait(350); return h.ev(() => __t.sel); };   /* each place is read after the pick is cleared: picking something can slide the view */
      const m = shown[0]; const fresh = async () => (await h.ev(id => (__t.fpcInk.split || []).find(q => q.id === id), m.id)) || m;
      let q, s = await pick(async () => { q = await fresh(); return [q.x, q.y]; }); line(s && s.t === 'c' && s.id === m.id, `${where}: a tap on the mark picks that point (${JSON.stringify(s)})`);
      s = await pick(async () => { q = await fresh(); return [q.x + 10 * Math.SQRT1_2, q.y + 10 * Math.SQRT1_2 * (name.startsWith('owner') ? -1 : 1)]; }); line(s && s.t === 'c' && s.id === m.id, `${where}: a tap 10 px from the mark picks that point too (${JSON.stringify(s)})`);
      const WL = () => h.ev(id => { const r = __t.room(), W = __t.P.walls(r), i = r.p.findIndex(p => p.id === id), w = W[i], u = W[__t.P.mod(i - 1, W.length)], o = r.o.find(o => o.wall === w.id || o.wall === u.id), longer = w.len >= u.len ? w : u, d = 30 / __t.cam.s, p = longer === w ? __t.P.along(w, Math.min(d, w.len / 2), (r.th > 0 ? r.th : 4.5) / 2 - (r.th > 0 ? r.th : 4.5)) : __t.P.along(u, Math.max(u.len - d, u.len / 2), -(r.th > 0 ? r.th : 4.5) / 2), half = __t.P.along(longer, longer.len / 2, -1), door = o && __t.P.along(W.find(k => k.id === o.wall), o.pos + o.width / 2, -1);
        return { wall: longer.id, at: [__t.X(p.x), __t.Y(p.y)], half: [__t.X(half.x), __t.Y(half.y)], halfShown: (__t.fpcInk.half || []).some(([a]) => Math.hypot(a.x - __t.X(half.x), a.y - __t.Y(half.y)) < 4), door: door && [__t.X(door.x), __t.Y(door.y)], doorId: o && o.id }; }, m.id);
      const wl = await WL(); if (wl.at[0] > 0) { s = await pick(async () => (await WL()).at); line(s && s.t === 'w', `${where}: a tap on the wall 30 px from the mark picks the wall (${JSON.stringify(s)})`); }
      if (wl.halfShown) { s = await pick(async () => { const k = await WL(); return k.halfShown ? k.half : null; }); if (s !== 'skip') line(s && s.t === 'w', `${where}: a tap on a halfway tick picks the wall, not the point (${JSON.stringify(s)})`); }
      if (wl.door) { s = await pick(async () => (await WL()).door); line(s && s.t === 'o' && s.id === wl.doorId, `${where}: a tap on the door's middle picks the door (${JSON.stringify(s)})`); }
      s = await pick(async () => { q = await fresh(); return [q.x, q.y]; }); const before = await h.ev(() => __t.P.walls(__t.room()).map(w => +w.len.toFixed(2))), pad = await h.ev(id => (__t.pads || []).find(k => k.t === 'c' && k.id === id), m.id);
      if (pad) { const w = await h.ev(id => { const r = __t.room(), W = __t.P.walls(r), i = r.p.findIndex(p => p.id === id), a = W[i], b = W[__t.P.mod(i - 1, W.length)], k = a.len >= b.len ? 1 : -1, d = Math.min(30, Math.max(a.len, b.len) * __t.cam.s / 3); return [a.ux * k * d, a.uy * k * d]; }, m.id); await h.drag([[pad.x + st[0], pad.y + st[1]], [pad.x + st[0] + w[0] / 2, pad.y + st[1] + w[1] / 2], [pad.x + st[0] + w[0], pad.y + st[1] + w[1]]], { wobble: 0 });   /* toward the longer piece, 30 px or a third of it at most: far enough to leave the next corner's catch, short of the far corner */ await h.wait(250); }
      const after = await h.ev(() => __t.P.walls(__t.room()).map(w => +w.len.toFixed(2))); line(!!pad && after.length === before.length && after.some((x, i) => Math.abs(x - before[i]) > .5) && !!after, `${where}: then its handle drags the point along the wall (${before.join(',')} → ${after.join(',')})`);
    }
    line(!h.errors.length, `${where}: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.p.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

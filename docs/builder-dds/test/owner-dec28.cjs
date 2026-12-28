// U-51 (owner, 2026-12-28): "I should be able to split using drag and drop"; corner snap "a bit TOO much, tiny bit"; "a tiny little tiny tiny line at the halfway points between each wall".
// Plus two flaws found on the owner's screenshot: the top line's end dots were half covered by the small numbers, and the slanted right wall's number ran into the outside line beside it.
// Rooms: the owner's room from the screenshots (20′ 10″ by 20′ 0″, window top right), square and with its bottom right corner at 86.5°, plus the slanted, folded and random rooms, light and dark.
// PAGE=<older page> runs the same on an older build and passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const ROOM = [[0, 0], [250, 0], [250, 240], [0, 240]], BENT = [[0, 0], [250, 0], [235.5, 240], [0, 240]], OWNER = [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]], SLANT = [[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]];
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const room = async (pts, theme, size = [414, 810]) => { const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false, o: pts === ROOM || pts === BENT ? [['window', 1, 6, { width: 40 }]] : [] }); await h.ev(() => __t.act('fit')); await h.wait(250); return h; };
  const look = h => h.ev(() => { const st = document.querySelector('#stage').getBoundingClientRect(), K = __t.fpcInk || {}; return { dots: (K.dot || []).map(q => [q.x, q.y]), half: (K.half || []).map(([a, b]) => [a.x, a.y, b.x, b.y]), par: (K.par || []).map(([a, b]) => [a.x, a.y, b.x, b.y]), parKey: K.parKey || [], chain: (K.chain || []).map(([a, b]) => [a.x, a.y, b.x, b.y]), nums: [...document.querySelectorAll('#nums .num')].filter(b => !b.classList.contains('gone') && b.offsetWidth).map(b => { const q = b.getBoundingClientRect(); const m = getComputedStyle(b).transform, mm = m && m !== 'none' ? m.slice(7, -1).split(',').map(Number) : [1, 0], ang = Math.atan2(mm[1], mm[0]); return { key: b.dataset.num, t: b.textContent, box: [q.left - st.left, q.top - st.top, q.right - st.left, q.bottom - st.top], c: [(q.left + q.right) / 2 - st.left, (q.top + q.bottom) / 2 - st.top], hw: b.offsetWidth / 2, hh: b.offsetHeight / 2, ang }; }), walls: __t.P.walls(__t.live || __t.room()).filter(w => w.len > .05).map(w => ({ id: w.id, px: w.len * __t.cam.s, mid: [__t.X((w.a.x + w.b.x) / 2), __t.Y((w.a.y + w.b.y) / 2)], n: [w.nx, w.ny], odd: !!w.odd })) }; });
  const segNum = (s, e, pad = 0) => { const [x0, y0, x1, y1] = s, cs = Math.cos(-e.ang), sn = Math.sin(-e.ang); for (let k = 0; k <= 20; k++) { const x = x0 + (x1 - x0) * k / 20 - e.c[0], y = y0 + (y1 - y0) * k / 20 - e.c[1], u = x * cs - y * sn, v = x * sn + y * cs; if (Math.abs(u) < e.hw + pad && Math.abs(v) < e.hh + pad) return true; } return false; };   /* a turned number covers only its turned box */
  const segBox = (s, b) => { const [x0, y0, x1, y1] = s; for (let k = 0; k <= 20; k++) { const x = x0 + (x1 - x0) * k / 20, y = y0 + (y1 - y0) * k / 20; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return true; } return false; };
  for (const [name, pts] of [['the owner\'s room, square', ROOM], ['the owner\'s room, corner at 86.5°', BENT], ['the owner\'s folded room', OWNER], ['the slanted room', SLANT]]) for (const theme of ['light', 'dark']) for (const pick of ['nothing', 'corner', 'wall']) {
    const h = await room(pts, theme); await h.ev(p => { const r = __t.room(); __t.sel = p === 'nothing' ? null : p === 'corner' ? { t: 'c', id: r.p[2].id } : { t: 'w', id: r.w[1].id }; __t.refresh(); }, pick); await h.wait(150); const v = await look(h), tag = `${name}, ${theme}, ${pick} picked`;
    const cov = v.dots.filter(([x, y]) => v.nums.some(e => segNum([x, y, x, y], e, 2)));
    line(!cov.length, `${tag}: no number covers a dot at the end of a line (${v.dots.length} dots${cov.length ? ', ' + cov.length + ' covered' : ''})`);
    const want = v.walls.filter(w => w.px >= 30).length, got = v.half.length, hid = w => v.nums.some(e => segNum([w.mid[0], w.mid[1], w.mid[0] + w.n[0] * 5, w.mid[1] + w.n[1] * 5], e, 1)), under = v.walls.filter(w => w.px >= 30 && hid(w)).length, miss = v.walls.filter(w => w.px >= 30 && !hid(w) && !v.half.some(t => Math.hypot(t[0] - w.mid[0], t[1] - w.mid[1]) < 1.5));
    line(!miss.length && under <= 1, `${tag}: a halfway mark at the middle of every wall 30 px or longer, unless a number had no other room (${got} marks, ${want} walls, ${under} under a number${miss.length ? ', missing ' + miss.length : ''})`);
    const into = v.half.every(t => { const w = v.walls.find(w => Math.hypot(t[0] - w.mid[0], t[1] - w.mid[1]) < 1.5); return w && (t[2] - t[0]) * w.n[0] + (t[3] - t[1]) * w.n[1] > 3 && Math.hypot(t[2] - t[0], t[3] - t[1]) <= 6; });
    line(into, `${tag}: each mark is tiny (6 px at most) and points into the room`);
    const hit = v.half.filter(t => v.nums.some(e => segNum(t, e))); line(!hit.length, `${tag}: no mark under a number${hit.length ? ' (' + hit.map(t => v.nums.filter(e => segNum(t, e)).map(e => e.key + ' "' + e.t + '" box ' + e.box.map(Math.round) + ' mark ' + t.map(Math.round)).join('/')).join('; ') + ')' : ''}`);
    const cross = []; for (const p of v.par) for (const c of v.chain) { const d = (a, b) => (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]), A = [p[0], p[1], p[2], p[3]]; const s1 = d(c, [c[0], c[1], p[0], p[1]]), s2 = d(c, [c[0], c[1], p[2], p[3]]), s3 = d(A, [p[0], p[1], c[0], c[1]]), s4 = d(A, [p[0], p[1], c[2], c[3]]); if (s1 * s2 < 0 && s3 * s4 < 0) cross.push(1); }
    line(!cross.length, `${tag}: a slanted wall's line never runs into an outside line`);
    const thru = []; v.par.forEach((p, j) => { for (const e of v.nums) if (e.key !== v.parKey[j] && segNum(p, e, -1)) thru.push(e.t); }); line(!thru.length, `${tag}: a slanted wall's line runs through no other number${thru.length ? ' (' + thru.join(', ') + ')' : ''}`);
    if (h.errors.length) line(false, `${tag}: script error ${h.errors[0]}`); await h.ctx.close();
  }
  /* split by drag and drop: carry the Split tile of a picked wall onto a wall */
  for (const theme of ['light', 'dark']) {
    const h = await room(ROOM, theme); const s0 = await h.ev(() => __t.cam.s);
    await h.ev(() => { const r = __t.room(); __t.sel = { t: 'w', id: r.w[2].id }; __t.refresh(); }); await h.wait(150);
    const tileAt = await h.ev(() => { const b = document.querySelector('[data-act="split"]'); if (!b) return null; const q = b.getBoundingClientRect(); return { xy: [q.x + q.width / 2, q.y + q.height / 2], carry: b.dataset.carry || '' }; });
    line(!!tileAt && tileAt.carry === 'corner', `${theme}: a picked wall's Split tile can be dragged (${tileAt ? 'carry ' + (tileAt.carry || 'none') : 'no tile'})`);
    if (tileAt) {
      const to = await h.ev(() => { const r = __t.room(), w = __t.P.walls(r)[0], b = document.querySelector('#stage').getBoundingClientRect(), q = __t.P.along(w, 80, -2); return [__t.X(q.x) + b.x, __t.Y(q.y) + b.y]; }), a = tileAt.xy, cy = (to[1] + 70 + .3 * a[1]) / 1.3;
      await h.T('touchStart', [a]); await h.wait(40); for (let i = 1; i <= 16; i++) { const f = i / 16; await h.T('touchMove', [[a[0] + (to[0] - a[0]) * f, a[1] + (cy - a[1]) * f]]); await h.wait(20); } await h.wait(120);
      const mid = await h.ev(() => ({ live: !!__t.live, n: (__t.live || __t.room()).p.length, nums: [...document.querySelectorAll('#nums .num')].filter(b => !b.classList.contains('gone') && b.offsetWidth).map(b => b.textContent.trim()) }));
      await h.T('touchEnd', []); await h.wait(250); const s = await h.ev(() => ({ n: __t.room().p.length, s: __t.cam.s, lens: __t.P.walls(__t.room()).map(w => +w.len.toFixed(2)) }));
      line(mid.live && mid.n === 5, `${theme}: while carried over the wall the split shows live (${mid.n} corners; ${mid.nums.slice(0, 6).join(' | ')})`);
      line(s.n === 5 && s.lens.some(l => l > 72 && l < 98), `${theme}: let go on the wall, it splits there (${s.lens.join(', ')})`);
      line(Math.abs(s.s - s0) < 1e-6, `${theme}: the zoom stays (${s0.toFixed(4)} → ${s.s.toFixed(4)})`);
      await h.ev(() => { __t.act('undo'); __t.sel = { t: 'w', id: __t.room().w[2].id }; __t.refresh(); }); await h.wait(150);
      const t2 = await h.ev(() => { const b = document.querySelector('[data-act="split"]'), q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }), n1 = await h.ev(() => __t.room().p.length), c0 = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(125) + b.x, __t.Y(120) + b.y]; }), off = [c0[0], (c0[1] + 70 + .3 * t2[1]) / 1.3];
      await h.T('touchStart', [t2]); await h.wait(40); for (let i = 1; i <= 12; i++) { await h.T('touchMove', [[t2[0] + (off[0] - t2[0]) * i / 12, t2[1] + (off[1] - t2[1]) * i / 12]]); await h.wait(20); } await h.T('touchEnd', []); await h.wait(200);
      const z = await h.ev(() => ({ n: __t.room().p.length, hint: (document.querySelector('#place') || {}).textContent + ' ' + (document.querySelector('#hint') || {}).textContent }));
      line(z.n === n1 && /near a wall/i.test(z.hint), `${theme}: let go in the middle of the room, nothing splits and it says so (${n1} → ${z.n} corners, "${z.hint.trim().slice(0, 60)}")`);
      const n2 = await h.ev(() => __t.room().p.length); await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[2].id }; __t.refresh(); }); await h.wait(100); await h.tap('[data-act="split"]'); await h.wait(150); line(await h.ev(() => __t.room().p.length) === n2 + 1, `${theme}: a tap on Split still splits the picked wall`);
    }
    if (h.errors.length) line(false, `${theme} split: script error ${h.errors[0]}`); await h.ctx.close();
  }
  if (process.env.SHOTS) for (const [name, pts] of [['square', ROOM], ['865', BENT]]) for (const theme of ['light', 'dark']) {
    const h = await room(pts, theme, [414, 860]); await h.ev(() => { const r = __t.room(); __t.sel = { t: 'c', id: r.p[2].id }; __t.refresh(); }); await h.wait(300);
    const b = (await h.p.screenshot()).toString('base64'); console.log(`===PNG ${OLD ? 'before' : 'after'}-${name}-${theme}===`); for (let i = 0; i < b.length; i += 4000) console.log(b.slice(i, i + 4000)); console.log('===END==='); await h.ctx.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

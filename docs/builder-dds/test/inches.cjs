// U-49 (owner, 2026-12-27: "I need to see the inches in the measurements..."): every size of a foot or more says its inches (15′ 0″), everywhere,
// a pulled wall shows its inches while held and can stop a few inches past a whole foot at a normal zoom, and the picked slanted wall's number stays beside its wall.
// PAGE=<older page> runs the same on an older build and passes only if that build fails some.
const { open, chromium, load, on } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const OWNER = [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]], SLANT = [[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]];
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const feetOnly = t => /\d′(\s*\??)$/.test(t.trim()) || /\d′\s*[^\d\s?]/.test(t);
  for (const style of ['fpc']) for (const [name, pts] of [['square 15′ by 12′', [[0, 0], [180, 0], [180, 144], [0, 144]]], ['owner\'s folded room', OWNER], ['slanted room', SLANT]]) {
    const h = await open(PAGE, [414, 810], { calm: true, browser, style }); await h.ev(s => { if (__t.S.style !== s) __t.S.style = s; }, style); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.wait(150);
    const tag = `${style === 'fpc' ? 'Floor Plan Creator style' : 'earlier style'}, ${name}`;
    for (const pick of ['none', 'w0', 'c0']) {
      await h.ev(p => { const r = __t.room(); __t.sel = p === 'none' ? null : p === 'w0' ? { t: 'w', id: r.w[0].id } : { t: 'c', id: r.p[0].id }; __t.refresh(); }, pick); await h.wait(60);
      const t = await h.ev(() => [...document.querySelectorAll('#nums .num')].filter(b => !b.classList.contains('gone') && b.offsetWidth).map(b => b.textContent.trim()));
      const fo = t.filter(feetOnly); line(!fo.length, `${tag}, ${pick === 'none' ? 'nothing' : pick === 'w0' ? 'a wall' : 'a corner'} picked: every size of a foot or more says its inches${fo.length ? ' (' + fo.join(', ') + ')' : ''}`);
    }
    { await h.ev(() => { __t.sel = null; __t.act('large'); }); await h.wait(700); const t = await h.ev(() => [...document.querySelectorAll('#nums .num')].filter(b => !b.classList.contains('gone') && b.offsetWidth).map(b => b.textContent.trim())); const fo = t.filter(feetOnly); line(t.length > 0 && !fo.length, `${tag}, 3D: every size says its inches${fo.length ? ' (' + fo.join(', ') + ')' : ''} (${t.length} numbers)`); await h.ev(() => __t.act('plan')); await h.wait(500); }
    if (style === 'fpc') { await h.ev(() => { __t.sel = null; __t.act('share'); }); await h.wait(150); const txt = await h.ev(() => document.querySelector('#veil') ? document.querySelector('#veil').innerText : ''); const fo = (txt.match(/\d+′(?![ ]\d)/g) || []); line(!fo.length && txt.length > 20, `${tag}: copied text says the inches${fo.length ? ' (' + fo.slice(0, 4).join(', ') + ')' : ''}`); await h.ev(() => __t.act('x')); }
    line(!h.errors.length, `${tag}: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
  }
  /* a pull that stops 3″ past a whole foot at a normal zoom lands there, and the number says it while held */
  for (const [label, target, speed] of [['slow', 183, 'slow'], ['slow, 4″ short of a foot', 176, 'slow'], ['normal', 185, 'normal'], ['slow, 3″ past 5 ft (15′ 3″ on a 5 ft mark)', 183, 'slow']]) {
    const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await h.ev(() => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.S.mag = 'smart'; }); await load(h, 'P.make([[0,0],[144,0],[144,120],[0,120]])', { set: false }); await h.ev(() => __t.act('fit')); await h.wait(200);
    const s0 = await h.ev(() => __t.cam.s); await h.ev(() => { const r = __t.room(); __t.sel = { t: 'w', id: r.w[1].id }; __t.refresh(); }); await h.wait(150);
    const a = await on(h, 1, null, 0), dx = (target - 144) * s0, end = [a[0] + dx, a[1]], N = speed === 'slow' ? 40 : 14;
    await h.T('touchStart', [a]); await h.wait(30); for (let i = 1; i <= N; i++) { const f = 1 - (1 - i / N) ** 2.2; await h.T('touchMove', [[a[0] + dx * f, a[1]]]); await h.wait(speed === 'slow' ? 34 : 16); }
    await h.wait(120); const held = await h.ev(() => { const r = __t.live || __t.room(), len = __t.P.walls(r)[0].len, b = [...document.querySelectorAll('#nums .num')].map(b => b.textContent.trim()); return { len, txt: b.filter(t => /′/.test(t)).join(' | '), dragging: !!__t.drag }; });
    await h.T('touchEnd', []); await h.wait(200); const len = await h.ev(() => __t.P.walls(__t.room())[0].len), want = __t => 0;
    line(Math.abs(len - target) <= 3 && Math.abs(len - Math.round(len / 12) * 12) >= 2, `a pull at a normal zoom (${s0.toFixed(2)} px/in), ${label}: lands within 3″ of ${target}″ and at least 2″ off the whole foot (got ${len.toFixed(2)}″)`);
    line(held.dragging && new RegExp((Math.floor(held.len / 12)) + '′ ' + Math.round(held.len % 12) + '″').test(held.txt), `${label}: while held the number says the inches (${held.len.toFixed(1)}″; shows ${held.txt.slice(0, 120)})`);
    void want; await h.ctx.close();
  }
  /* the picked slanted wall's number sits beside its wall */
  for (const [name, pts, wi] of [['owner\'s folded room, slanted wall', OWNER, 5], ['owner\'s folded room, fold wall', OWNER, 1], ['slanted room, slanted wall', SLANT, 3]]) for (const theme of ['light', 'dark']) {
    const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await h.ev(t => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.wait(150);
    await h.ev(wi => { const r = __t.room(), w = __t.P.walls(r)[wi]; __t.sel = { t: 'w', id: w.id }; __t.refresh(); }, wi); await h.wait(400); const d = await h.ev(wi => { const r = __t.room(), w = __t.P.walls(r)[wi]; const n = document.querySelector(`#nums .num[data-num="len:${w.id}"]`), st = document.querySelector('#stage').getBoundingClientRect(); if (!n) return null; const q = n.getBoundingClientRect(), e = { x: q.x + q.width / 2 - st.x, y: q.y + q.height / 2 - st.y, text: n.textContent };   /* where a person sees it, not where the layout meant it */ const ax = __t.X(w.a.x), ay = __t.Y(w.a.y), bx = __t.X(w.b.x), by = __t.Y(w.b.y), L = Math.hypot(bx - ax, by - ay), t = Math.max(0, Math.min(1, ((e.x - ax) * (bx - ax) + (e.y - ay) * (by - ay)) / L / L)); const L2 = __t.lines.find(k => k.key === 'len:' + w.id), hs = __t.pads.filter(k => !k.dot || true).map(k => Math.max(k.box[2] - k.box[0], k.box[3] - k.box[1])), room = L - hs.reduce((a, b) => a + b, 0); return { L: Math.round(L), room: Math.round(room), lw: L2 ? Math.round(L2.lw0 || L2.lw) : 0, lead: !!(L2 && L2.lead),  d: Math.hypot(e.x - (ax + (bx - ax) * t), e.y - (ay + (by - ay) * t)), t, text: e.text, dbg: L2 ? [Math.round(L2.x), Math.round(L2.y), Math.round(L2.rx), Math.round(L2.ry), !!L2.lead, L2.cls, Math.round(e.x), Math.round(e.y), __t.pads.map(k => k.box.map(Math.round).join(',')).join(' ')] : null }; }, wi);
    const fits = d && d.room >= d.lw; line(d && d.t > .05 && d.t < .95 && (d.d <= 56 || !fits && d.lead && d.d <= 110), `${name}, ${theme}, picked: its number ${d ? d.text : '(none)'} sits beside its wall, or, where the wall's handles leave it no room, just past them with a line back (${d ? 'wall ' + d.L + ' px, ' + d.room + ' px free of handles, number ' + d.lw + ' px; ' : ''}${d ? d.d.toFixed(0) + ' px from it, ' + Math.round(d.t * 100) + '% along' : 'missing'})${d && d.d > 56 ? ' layout ' + JSON.stringify(d.dbg) : ''}`); await h.ctx.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

// U-52 (owner, 2026-12-28): "When I enter measurements, it shouldn't assume it's inches, it should be feet and another box for inches, and let me fill out either.
// Instead of editing the numbers directly on the canvas, I want to change the tap to edit function to a static box at the top left. It should show as feet inches and a seperate box
// that says [ ]Show Measurement and a note button ... make it match the canvas theme. Make the note have a toggle on and off to show it on the canvas or just keep it internal. Put a max
// character length on the note ... all measurements except the editable number will hide on the chart ... numbers on the chart will no longer be tappable".
// And: "If you edit the feet and the inches are 1/2, don't change the 1/2 to 0 if you change just the ft measurement."
// PAGE=<older page> runs the same on an older build and passes only if that build fails some. SHOTS=1 prints pictures between ===PNG name=== lines.
const { open, chromium, load, on, keys, tape } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const ROOM = [[0, 0], [180.5, 0], [180.5, 150], [0, 150]], SLANT = [[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]], BUSY = [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]];
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const shot = async (h, name) => { if (!process.env.SHOTS) return; const b = (await h.p.screenshot()).toString('base64'); console.log(`===PNG ${OLD ? 'before' : 'after'}-${name}===`); for (let i = 0; i < b.length; i += 4000) console.log(b.slice(i, i + 4000)); console.log('===END==='); };
  const room = async (pts, theme, size = [414, 810], o = []) => { const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false, o }); await h.ev(() => __t.act('fit')); await h.wait(250); return h; };
  const back = async (h, i = 0) => { await h.ev(i => { if (__t.typing) { const k = document.querySelector('[data-key="x"]'); if (k) k.click(); } __t.sel = { t: 'w', id: __t.room().w[i].id }; __t.refresh(); }, i); await h.wait(80); };
  const pick = async (h, i) => { await h.tapAt(...await on(h, i)); await h.wait(200); };
  const box = h => h.ev(() => { const b = document.querySelector('#edit'), s = document.querySelector('#stage').getBoundingClientRect(); if (!b || b.hidden) return null; const q = b.getBoundingClientRect(), t = s => [...b.querySelectorAll(s)].map(e => e.textContent.trim()); return { x: q.left - s.left, y: q.top - s.top, w: q.width, h: q.height, bg: getComputedStyle(b).backgroundColor, ft: t('[data-act="ebox:ft"] b')[0], inch: t('[data-act="ebox:in"] b')[0], eq: t('.eq')[0] || '', chips: t('.chip'), showm: (b.querySelector('[data-act="showm"]') || {}).ariaChecked, note: !!b.querySelector('[data-act="note"]'), svg: !!b.querySelector('[data-act="note"] svg') }; });
  const canvasBg = h => h.ev(() => { const d = document.createElement('div'); d.style.background = 'var(--bg)'; document.querySelector('#app').appendChild(d); const c = getComputedStyle(d).backgroundColor; d.remove(); return c; });
  const L = (h, i) => h.ev(i => +__t.P.walls(__t.room()).find((w, k) => k === i).len.toFixed(3), i), nums = h => h.ev(() => [...document.querySelectorAll('#nums .num')].filter(b => !b.classList.contains('gone') && b.offsetWidth && getComputedStyle(b).visibility !== 'hidden').map(b => ({ key: b.dataset.num, t: b.textContent.trim(), cls: b.className })));
  for (const theme of ['light', 'dark']) {
    const h = await room(ROOM, theme); const T = `${theme}:`; try {
    line(!(await box(h)), `${T} nothing picked, no box`); await shot(h, `nothing-${theme}`);
    const before = (await nums(h)).length; await pick(h, 0); const b = await box(h), sg = await canvasBg(h);
    line(!!b && b.x < 20 && b.y < 20, `${T} a picked wall opens a box at the top left (${b ? Math.round(b.x) + ',' + Math.round(b.y) : 'none'})`);
    line(!!b && b.ft === '15' && /^0\s*½$/.test(b.inch || ''), `${T} the box shows feet and inches in two boxes (${b && b.ft} ft, ${b && b.inch} in)`);
    line(!!b && b.showm === 'true' && b.note && b.svg, `${T} the box has Show Measurement ticked and a drawn note button`);
    line(!!b && b.bg === sg && b.bg !== 'rgb(255, 255, 255)', `${T} the box has the canvas colour, not plain white (${b && b.bg} = ${sg})`);
    const alone = await nums(h); line(alone.length === 1 && alone[0].key === 'len:' + await h.ev(() => __t.sel.id), `${T} only the picked wall's number shows (${alone.map(e => e.t).join(' | ')}; ${before} before)`);
    await shot(h, `wall-${theme}`);
    /* feet alone keeps the half inch */
    await h.tap('[data-act="ebox:ft"]'); await h.wait(80); await keys(h, '16'); const ty = await box(h); line(!!ty && ty.ft === '16' && /^0\s*½$/.test(ty.inch || ''), `${T} the boxes show each key as it is typed (${ty && ty.ft} ft, ${ty && ty.inch} in)`); await keys(h, 'OK'); await h.wait(120); line(Math.abs(await L(h, 0) - 192.5) < .01, `${T} feet changed alone keeps the ½: 15′ 0½″ → 16′ 0½″ (${await L(h, 0)})`);
    /* inches alone, carried over */
    await back(h);
    await h.tap('[data-act="ebox:in"]'); await h.wait(80); await keys(h, '14'); const c = await box(h); line(/17′\s*2/.test(c && c.eq || ''), `${T} 14 inches with 16 feet shows the result before you keep it (${c && c.eq})`); await keys(h, 'OK'); await h.wait(120); line(Math.abs(await L(h, 0) - 206) < .01, `${T} inches changed alone: 16 ft and 14 in is 17′ 2″ (${await L(h, 0)})`);
    /* both, with a tape fraction */
    await back(h);
    await h.tap('[data-act="ebox:ft"]'); await h.wait(80); await keys(h, '12ft3¼OK'); await h.wait(120); line(Math.abs(await L(h, 0) - 147.25) < .01, `${T} both boxes: 12 ft and 3¼ in (${await L(h, 0)})`);
    /* feet box cleared */
    await back(h);
    await h.tap('[data-act="ebox:ft"]'); await h.wait(80); await keys(h, '<OK'); await h.wait(120); const k1 = await L(h, 0); line(Math.abs(k1 - 3.25) < .01, `${T} feet emptied counts as 0 and the inches stay: 0′ 3¼″ (${k1})`); await h.ev(() => __t.act('undo')); await h.wait(80);
    /* inches box cleared */
    await back(h);
    await h.tap('[data-act="ebox:in"]'); await h.wait(80); await keys(h, '<<OK'); await h.wait(120); line(Math.abs(await L(h, 0) - 144) < .01, `${T} inches emptied counts as 0: 12′ 0″ (${await L(h, 0)})`);
    /* undo, step by step */
    await h.ev(() => __t.act('undo')); await h.wait(100); line(Math.abs(await L(h, 0) - 147.25) < .01, `${T} undo brings back 12′ 3¼″ (${await L(h, 0)})`);
    /* nothing assumed: one digit is feet, not inches */
    await back(h);
    await h.tap('[data-act="ebox:ft"]'); await h.wait(80); await keys(h, '9OK'); await h.wait(120); line(Math.abs(await L(h, 0) - 111.25) < .01, `${T} "9" in the feet box is 9 feet, never 9 inches (${await L(h, 0)})`);
    /* keypad up: the box and the picked wall both in view */
    await back(h);
    await h.tap('[data-act="ebox:in"]'); await h.wait(150); const kb = await box(h), wv = await h.ev(() => { const r = __t.room(), w = __t.P.walls(r)[0], s = document.querySelector('#stage'); const m = __t.P.along(w, w.len / 2); return [__t.X(m.x), __t.Y(m.y), s.clientWidth, s.clientHeight]; });
    line(!!kb && wv[0] > 0 && wv[0] < wv[2] && wv[1] > 0 && wv[1] < wv[3] && !(wv[0] > kb.x - 4 && wv[0] < kb.x + kb.w + 4 && wv[1] > kb.y - 4 && wv[1] < kb.y + kb.h + 4), `${T} keypad up: the box and the picked wall are both in view, the wall not under the box`);
    await shot(h, `keypad-${theme}`); await h.ev(() => __t.act('x')); await h.wait(80);
    /* numbers are not tappable: a touch on a number goes through */
    await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(100); const pe = await h.ev(() => [...document.querySelectorAll('#nums .num')].every(b => getComputedStyle(b).pointerEvents === 'none' && b.tagName !== 'BUTTON'));
    line(pe, `${T} no number on the plan can be tapped`);
    const np = await h.ev(() => { const b = [...document.querySelectorAll('#nums .num')].find(b => /^len:/.test(b.dataset.num)), q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); await h.tapAt(...np); await h.wait(150); line(!(await h.ev(() => __t.typing)), `${T} a tap on a number opens no typing`);
    /* Show Measurement */
    await pick(h, 1); await h.tap('[data-act="showm"]'); await h.wait(120); const hid = await h.ev(() => __t.room().w[1].hide === true); const hs = await nums(h); line(hid && hs.length === 1, `${T} unticked: kept, and the picked wall's own number still shows (${hs.map(e => e.t).join('|')})`);
    await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(100); const id1 = await h.ev(() => __t.room().w[1].id); line(!(await nums(h)).some(e => e.key === 'len:' + id1), `${T} its number is gone from the plan once the wall is let go`);
    await h.ev(() => { const r = __t.room(); __t.sel = { t: 'w', id: r.w[1].id }; __t.refresh(); }); await h.wait(80); await h.tap('[data-act="ptadd"]'); await h.wait(500); line(await h.ev(() => __t.room().w[1].hide && __t.room().w[2].hide), `${T} a split keeps both pieces hidden`); await h.ev(() => __t.act('undo')); await h.wait(80);
    await h.ev(() => __t.act('undo')); await h.wait(80); line(!(await h.ev(() => __t.room().w[1].hide)), `${T} undo shows it again`);
    /* note */
    await pick(h, 2); await h.tap('[data-act="note"]'); await h.wait(150); const ta = await h.ev(() => { const t = document.querySelector('#noteText'); return t && { max: t.maxLength, focus: document.activeElement === t }; });
    line(!!ta && ta.max === 40, `${T} the note box takes up to 40 letters (${ta && ta.max})`);
    await h.tap('#noteText'); await h.p.keyboard.type('Outlet under the window, 30 in from left corner'); await h.wait(80); const cnt = await h.ev(() => [document.querySelector('#noteText').value.length, document.querySelector('#noteCount').textContent]); line(cnt[0] === 40 && cnt[1] === '40/40', `${T} typing past 40 stops at 40 and the count shows it (${cnt.join(' ')})`);
    await h.tap('[data-act="notesave"]'); await h.wait(150); const nt = await h.ev(() => __t.room().w[2].note), shown = await h.ev(() => { const id = __t.room().w[2].id; return (__t.ND.L || []).some(o => o.key.includes(id)) && { t: 'notepad' }; });   /* U-64: a shown note is a notepad on its wall (4 Mix) */
    line(nt && nt.show && nt.text.length === 40 && !!shown, `${T} saved and shown on the plan beside its wall (${shown && shown.t})`); await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(100); await shot(h, `note-${theme}`);
    line(/Outlet under/.test(await h.ev(() => __t.dataText ? __t.dataText() : JSON.stringify(__t.room()))), `${T} a shown note goes out with the room's data`);
    await pick(h, 2); await h.tap('[data-act="note"]'); await h.wait(120); await h.tap('[data-act="noteshow"]'); await h.wait(60); await h.tap('[data-act="notesave"]'); await h.wait(150); await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(100);
    line(!(await nums(h)).some(e => /note/.test(e.cls)), `${T} a note kept to yourself is not on the plan`);
    const exp = await h.ev(() => __t.dataText ? __t.dataText() : ''); line(!!exp && !/Outlet under/.test(exp), `${T} a note kept to yourself never goes out with the room's data`);
    await h.ev(() => { const r = __t.room(); __t.sel = { t: 'w', id: r.w[2].id }; __t.refresh(); }); await h.tap('[data-act="ptadd"]'); await h.wait(500); line(await h.ev(() => !!__t.room().w[2].note && !__t.room().w[3].note), `${T} a split keeps the note on the first piece`); await h.ev(() => __t.act('undo')); await h.wait(60);
    await h.ev(() => __t.act('undo')); await h.wait(60); line(await h.ev(() => __t.room().w[2].note.show === true), `${T} undo brings the note back as it was (shown)`);
    } catch (e) { line(false, `${T} stopped: ${e.message.split('\n')[0]}`); }
    if (h.errors.length) line(false, `${T} script error ${h.errors[0]}`); await h.ctx.close();
  }
  /* someone measuring a real room with a tape: tap a wall, feet, inches with the tape's mark, Next; a mistake fixed; a note; a number hidden */
  for (const theme of ['light', 'dark']) {
    const h = await room([[0, 0], [144, 0], [144, 120], [0, 120]], theme); const T = `tape walk, ${theme}:`; try {
      await pick(h, 0); await h.tap('[data-act="ebox:ft"]'); await h.wait(80); await keys(h, '12ft6¼OK'); await h.wait(150);
      const nx = await h.ev(() => ({ typing: __t.typing && __t.typing.f.id, sel: __t.sel && __t.sel.id, w1: __t.room().w[1].id }));
      line(nx.typing === nx.w1 && nx.sel === nx.w1, `${T} Next goes on to the next wall, picked, its box ready to type`);
      await keys(h, '10ft5OK'); await h.wait(150); line(Math.abs(await L(h, 1) - 125) < .01, `${T} the right wall typed 10 ft 5 in by mistake (${await L(h, 1)})`);
      await back(h, 1); await h.tap('[data-act="ebox:in"]'); await h.wait(80); await keys(h, '0½OK'); await h.wait(150); line(Math.abs(await L(h, 1) - 120.5) < .01, `${T} fixed by retyping only the inches: 10′ 0½″ (${await L(h, 1)})`);
      const all = await h.ev(() => __t.P.walls(__t.room()).map(w => +w.len.toFixed(2))); line(Math.abs(all[0] - 150.25) < .01 && Math.abs(all[2] - 150.25) < .01 && Math.abs(all[3] - 120.5) < .01, `${T} the room follows: ${all.join(', ')}`);
      await back(h, 3); await h.tap('[data-act="note"]'); await h.wait(120); await h.tap('#noteText'); await h.p.keyboard.type('Door to hall'); await h.tap('[data-act="notesave"]'); await h.wait(120);
      await back(h, 2); await h.tap('[data-act="showm"]'); await h.wait(120); await h.ev(() => { if (__t.typing) __t.act('x'); __t.sel = null; __t.refresh(); }); await h.wait(150);
      const v = await nums(h), id2 = await h.ev(() => __t.room().w[2].id); const pads = await h.ev(() => (__t.ND.L || []).length), said = await h.ev(() => [...__t.room().w, ...__t.room().o].some(k => k.note && k.note.show && k.note.text === 'Door to hall')); line(pads > 0 && said && !v.some(e => e.key === 'len:' + id2), `${T} the note shows and the hidden number stays hidden (${v.map(e => e.t).join(' | ')})`);
      await shot(h, `walk-${theme}`);
    } catch (e) { line(false, `${T} stopped: ${e.message.split('\n')[0]}`); }
    if (h.errors.length) line(false, `${T} script error ${h.errors[0]}`); await h.ctx.close();
  }
  /* a size nobody typed: the box shows it as the plan does (to the half inch), and feet changed alone keep the exact inches */
  { const h = await room([[0, 0], [100.3, 0], [100.3, 90], [0, 90]], 'light'); try { await pick(h, 0); const b = await box(h); line(!!b && b.ft === '8' && /^4\s*½$/.test(b.inch || ''), `rounded like the plan: 100.3″ shows 8 ft 4½ in (${b && b.ft} ft, ${b && b.inch} in)`);
    await h.tap('[data-act="ebox:ft"]'); await h.wait(80); await keys(h, '9OK'); await h.wait(120); const v = await L(h, 0); line(Math.abs(v - 112.3) < .001, `feet changed alone keep the stored inches exactly: 9 ft + 4.3 in = 112.3″ (${v})`);
  } catch (e) { line(false, `rounded: stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  /* U-52b (coordinator, from the pictures): one left edge in the box; a long note never over a wall, line, dot or number; the area inside a small room; a notch wall's number near it; a short box while typing on a small phone */
  const geo = h => h.ev(() => { const st = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(), W = __t.P.walls(r), K = __t.fpcInk, s = __t.cam.s, th = r.th > 0 ? r.th : 4.5, X = p => [__t.X(p.x), __t.Y(p.y)];
    const nums = [...document.querySelectorAll('#nums .num')].filter(b => b.offsetWidth && !b.classList.contains('gone')).map(b => { const q = b.getBoundingClientRect(), m = getComputedStyle(b).transform, mm = m && m !== 'none' ? m.slice(7, -1).split(',').map(Number) : [1, 0]; return { key: b.dataset.num, t: b.textContent, cls: b.className, c: [(q.left + q.right) / 2 - st.left, (q.top + q.bottom) / 2 - st.top], hw: b.offsetWidth / 2, hh: b.offsetHeight / 2, ang: Math.atan2(mm[1], mm[0]), box: [q.left - st.left, q.top - st.top, q.right - st.left, q.bottom - st.top] }; });
    return { nums, walls: W.map(w => ({ a: X(w.a), b: X(w.b), n: [w.nx, w.ny], t: th * s, mid: X(__t.P.along(w, w.len / 2)) })), chain: K.chain.map(([a, b]) => [a.x, a.y, b.x, b.y]), par: K.par.map(([a, b]) => [a.x, a.y, b.x, b.y]), dots: K.dot.map(q => [q.x, q.y]), poly: r.p.map(X) }; });
  const inNum = (x, y, e, pad = 0) => { const dx = x - e.c[0], dy = y - e.c[1], cs = Math.cos(-e.ang), sn = Math.sin(-e.ang), u = dx * cs - dy * sn, v = dx * sn + dy * cs; return Math.abs(u) < e.hw + pad && Math.abs(v) < e.hh + pad; };
  const segIn = (sg, e, pad = 0) => { for (let k = 0; k <= 40; k++) if (inNum(sg[0] + (sg[2] - sg[0]) * k / 40, sg[1] + (sg[3] - sg[1]) * k / 40, e, pad)) return true; return false; };
  const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  for (const [theme, size] of [['light', [414, 810]], ['dark', [414, 810]], ['light', [360, 640]]]) { const h = await room([[0, 0], [108, 0], [108, 120], [0, 120]], theme, size), T = `9 ft room, ${theme}, ${size.join('×')}:`; try {
    await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(150); let g = await geo(h), ar = g.nums.find(e => e.key === 'area');
    line(!!ar && [[ar.box[0], ar.box[1]], [ar.box[2], ar.box[1]], [ar.box[0], ar.box[3]], [ar.box[2], ar.box[3]]].every(([x, y]) => inPoly(x, y, g.poly)), `${T} the area sits inside the room (${ar ? ar.t : 'none'})`);
    await back(h, 2); await h.tap('[data-act="note"]'); await h.wait(120); await h.tap('#noteText'); await h.p.keyboard.press('Control+A'); await h.p.keyboard.type('Outlet under the window, 30 in from left'); await h.tap('[data-act="notesave"]'); await h.wait(150); await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(150);
    g = await geo(h); const np = await h.ev(() => (__t.ND.L || [])[0]), nt = np && { t: 'notepad', c: [np.x, np.y], hw: np.w / 2, hh: np.h / 2, ang: 0, box: [np.x - np.w / 2, np.y - np.h / 2, np.x + np.w / 2, np.y + np.h / 2] }, bad = [];   /* U-64: the note is a 20 px notepad */
    if (!nt) bad.push('no note'); else { g.walls.forEach((w, i) => { const o = [-w.n[0], -w.n[1]]; for (const d of [-1, w.t / 2, w.t]) if (segIn([w.a[0] + o[0] * d, w.a[1] + o[1] * d, w.b[0] + o[0] * d, w.b[1] + o[1] * d], nt)) { bad.push('wall ' + i); break; } }); for (const c of [...g.chain, ...g.par]) if (segIn(c, nt)) bad.push('line'); for (const d of g.dots) if (inNum(d[0], d[1], nt, 2)) bad.push('dot'); for (const e of g.nums) if (e !== nt && [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].some(([u, v]) => inNum(e.c[0] + u * (e.hw - 1) * Math.cos(e.ang) - v * (e.hh - 1) * Math.sin(e.ang), e.c[1] + u * (e.hw - 1) * Math.sin(e.ang) + v * (e.hh - 1) * Math.cos(e.ang), nt))) bad.push('number ' + e.t); }
    line(!bad.length, `${T} the 40-letter note's notepad covers no wall, line, dot or number (${nt ? nt.t + ', ' + Math.round(nt.hw * 2) + '×' + Math.round(nt.hh * 2) : ''}${bad.length ? '; ' + [...new Set(bad)].join(', ') : ''})`);
    await shot(h, `note9-${theme}-${size[0]}`);
  } catch (e) { line(false, `${T} stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  for (const size of [[414, 810], [360, 640]]) { const h = await room(SLANT, 'light', size), T = `box, ${size.join('×')}:`; try {
    const rt = await h.ev(() => __t.P.walls(__t.room()).findIndex(w => w.odd)); await back(h, rt); await h.tap('[data-act="ebox:ft"]'); await h.wait(150);
    const e = await h.ev(() => { const b = document.querySelector('#edit'), L = s => { const q = b.querySelector(s); return q ? Math.round(q.getBoundingClientRect().left) : null; }; return { chip: L('.chip'), ft: L('[data-act="ebox:ft"]'), cb: L('[data-act="showm"]'), h: Math.round(b.getBoundingClientRect().height), sh: document.querySelector('#stage').clientHeight }; });
    line(e.chip === e.ft && (e.cb === null || e.cb === e.ft), `${T} the chips, the feet box and the tick start on one left edge (${e.chip}, ${e.ft}, ${e.cb})`);
    if (size[0] === 360) line(e.h <= 100, `${T} while typing on a small phone the box is ${e.h} px tall (100 at most; the plan has ${e.sh} px)`);
    await shot(h, `keypad-slanted-${size[0]}`);
  } catch (e) { line(false, `${T} stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  for (const theme of ['light', 'dark']) { const h = await room(BUSY, theme, [360, 640]); try { await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(150); const g = await geo(h), id = await h.ev(() => __t.room().w[1].id), e = g.nums.find(n => n.key === 'len:' + id), w = g.walls[1];
    const d = e && Math.abs((e.c[0] - w.mid[0]) * w.n[0] + (e.c[1] - w.mid[1]) * w.n[1]); line(!!e && d < 40, `crowded room 360×640 ${theme}: the notch wall's ${e ? e.t : 'number'} is ${d ? Math.round(d) : '?'} px from its wall (40 at most)`); await shot(h, `crowded2-${theme}-360`);
  } catch (e) { line(false, `crowded ${theme}: stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  /* every edit a tapped number made has a place in the box */
  {
    const h = await room(SLANT, 'light', [414, 810], [['window', 2, 30, { width: 36 }]]); try { const rt = await h.ev(() => __t.P.walls(__t.room()).findIndex(w => w.odd));
    await h.ev(i => { __t.sel = { t: 'w', id: __t.room().w[i].id }; __t.refresh(); }, rt); await h.wait(100); let b = await box(h); line(!!b && b.chips.join(',') === 'Length,Cut before,Cut after,Thickness', `slanted wall: Length, both cuts and Thickness (${b && b.chips.join(',')})`); await shot(h, 'slanted-light');
    const t0 = await h.ev(() => __t.room().th || 4.5); await h.tap('.chip:nth-of-type(4)'); await h.wait(60); await h.tap('[data-act="ebox:in"]'); await h.wait(60); await keys(h, '6OK'); await h.wait(120); line(await h.ev(() => __t.room().th) === 6, `thickness typed in the box: ${t0}″ → 6″`);
    await h.ev(() => { __t.sel = { t: 'c', id: __t.room().p[2].id }; __t.refresh(); }); await h.wait(100); b = await box(h); line(!!b && /Angle/.test(await h.ev(() => document.querySelector('#edit').textContent)), `a corner: its angle`);
    await h.ev(() => { __t.sel = { t: 'o', id: __t.room().o[0].id }; __t.refresh(); }); await h.wait(100); b = await box(h); line(!!b && b.chips.join(',') === (OLD ? 'Width,Left space,Right space' : 'Width,Height,Left space,Right space'), `a window: width and both spaces (${b && b.chips.join(',')})`);
    await h.tap('[data-act="ebox:ft"]'); await h.wait(60); await keys(h, '3ft4OK'); await h.wait(120); line(await h.ev(() => __t.room().o[0].width) === 40, `window width typed in the box`);
    } catch (e) { line(false, `kinds: stopped: ${e.message.split('\n')[0]}`); }
    if (h.errors.length) line(false, `kinds: script error ${h.errors[0]}`); await h.ctx.close();
  }
  /* a crowded room, light and dark, and a small phone */
  for (const [theme, size] of [['light', [414, 810]], ['dark', [414, 810]], ['light', [360, 640]]]) { const h = await room(BUSY, theme, size); try { await shot(h, `crowded-${theme}-${size[0]}`); await pick(h, 5); const b = await box(h); line(!!b && b.x + b.w < size[0], `crowded room on ${size.join('×')}: the box fits`); await h.tap('[data-act="ebox:ft"]'); await h.wait(150); const v = await h.ev(() => { const w = __t.P.walls(__t.room())[5], m = __t.P.along(w, w.len / 2), s = document.querySelector('#stage'); return [__t.X(m.x), __t.Y(m.y), s.clientWidth, s.clientHeight]; }); line(v[0] > 0 && v[0] < v[2] && v[1] > 0 && v[1] < v[3], `crowded room on ${size.join('×')}: keypad up, the picked wall in view`); if (size[0] === 360) await shot(h, `keypad-small-${theme}`); } catch (e) { line(false, `crowded ${size.join('×')}: stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  /* U-57 (found in the round's pictures, 2026-12-29): after the fit button, a picked top wall that starts under the box and ends beside it had its left end, its handle
     and its number under the box. Every wall of these rooms, picked by a tap where it shows, after the fit button and after Delete point: nothing of it under the box */
  for (const size of [[360, 640], [372, 718], [414, 810]]) for (const [rname, code] of [['box', `P.make(${JSON.stringify(ROOM)})`], ['split box', `P.split(P.make(${JSON.stringify(ROOM)}), 0, 60).room`], ['L', 'P.shape("l")'], ['slanted', `P.make(${JSON.stringify(SLANT)})`]]) {
    const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(() => { __t.S.style = 'fpc'; __t.refresh(); }); await load(h, code, { set: false }); await h.ev(() => __t.act('fit')); await h.wait(450);
    const under = () => h.ev(() => { const b = document.querySelector('#edit'); if (!b || b.hidden || !__t.sel || __t.sel.t !== 'w') return null; const st = document.querySelector('#stage').getBoundingClientRect(), q = b.getBoundingClientRect(), B = [q.left - st.x, q.top - st.y, q.right - st.x, q.bottom - st.y], hit = k => k[0] < B[2] && k[2] > B[0] && k[1] < B[3] && k[3] > B[1], id = __t.sel.id, out = [];
      for (const e of __t.lines) if (e.key === 'len:' + id && hit([e.x - (e.lw || 0) / 2, e.y - (e.hh || 0) / 2, e.x + (e.lw || 0) / 2, e.y + (e.hh || 0) / 2])) out.push('its number ' + e.text);
      for (const k of __t.pads || []) if (k.box && hit(k.box)) out.push('a handle (' + k.t + ')'); return out; });
    const n0 = await h.ev(() => __t.room().w.length);
    for (let i = 0; i < n0; i++) { await h.ev(() => __t.act('fit')); await h.wait(400); const pt = await h.ev(i => { const w = __t.P.walls(__t.room())[i], st = document.querySelector('#stage').getBoundingClientRect(), q = document.querySelector('#edit'), B = q && !q.hidden ? q.getBoundingClientRect() : null; for (const f of [.5, .7, .3, .85, .15]) { const p = __t.P.along(w, w.len * f, 3), x = __t.X(p.x) + st.x, y = __t.Y(p.y) + st.y; if (!B || x > B.right + 4 || y > B.bottom + 4) return [x, y]; } return null; }, i); if (!pt) continue;
      await h.tapAt(...pt); await h.wait(450); const u = await under(); if (u === null) continue; line(!u.length, `${rname}, ${size[0]}x${size[1]}, after the fit button, wall ${i} picked: nothing of it under the box${u.length ? ': ' + u.join(', ') : ''}`);
      if (rname === 'split box' && i === 0 && await h.ev(() => { const p = __t.room().p.find(p => p.k); if (!p) return false; __t.sel = { t: 'c', id: p.id }; __t.refresh(); return !!document.querySelector('[data-act="ptdel"]'); })) { await h.wait(500); await h.tap('[data-act="ptdel"]'); await h.wait(450); const v = await under(); line(v !== null && !v.length, `${rname}, ${size[0]}x${size[1]}, Delete point: the wall made whole is picked and nothing of it is under the box${v && v.length ? ': ' + v.join(', ') : ''}`); await shot(h, `u62-delete-point-${size[0]}`); await h.ev(() => __t.act('undo')); await h.wait(300); }
    }
    await h.p.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

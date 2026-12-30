// Round F, audit rows (Dec 30). Each check reads what the Blueprint look draws and fails when it finds nothing.
//   row 41: a picked raised floor shows only the size the box is on, in the Blueprint number style; the box's chips switch which one
//   row 33: with the buttons hidden, a tap on a wall picks it and shows its handles, a handle drags, and the buttons stay hidden
//   row 43: the right list has Walls with Slant; dragging it onto a corner and tapping it both add an angled wall
//   row 58: drawing a room, the "which size" question and facing a wall use the Blueprint look (thin pale walls, small numbers)
//   row 31: facing a wall shows thin round handles, not ovals
// 360 x 640 and 414 x 810, light and dark. PAGE=<older page> passes only if that build fails some.
const { open, chromium, load, at } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) for (const theme of ['light', 'dark']) {
    const where = `${size.join('x')} ${theme}`, h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme);
    const shown = () => h.ev(() => [...document.querySelectorAll('#nums .num')].filter(e => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > .05).map(e => ({ k: e.dataset.num || e.dataset.key || '', c: e.className, t: e.textContent.trim(), fs: parseFloat(getComputedStyle(e).fontSize) })));
    const lines = () => h.ev(() => __t.lines.filter(e => e.text && !e.hide).map(e => ({ key: e.key, cls: e.cls || '' })));

    // row 41
    await load(h, 'P.make([[0,0],[168,0],[168,144],[0,144]])', { set: true }); await h.ev(() => { const q = __t.P.clone(__t.room()); q.f = [{ id: 'f1', x: 30, y: 30, w: 30, d: 24, z: 12 }]; __t.commit(q); __t.sel = { t: 'f', id: 'f1' }; __t.refresh(); }); await h.wait(250);
    let L = (await lines()).filter(e => /^f[zwd]:/.test(e.key)); line(L.length === 1 && /^fz:/.test(L[0].key) && /\bchain\b/.test(L[0].cls), `${where} row 41: a picked raised floor shows one number, its height, in the Blueprint style (${L.map(e => e.key.split(':')[0] + ' ' + e.cls).join(', ') || 'none'})`);
    const chips = await h.ev(() => [...document.querySelectorAll('[data-act^="efield:"]')].map(b => b.textContent.trim())); const wi = chips.findIndex(c => /width/i.test(c));
    if (wi >= 0) { await h.ev(i => document.querySelector(`[data-act="efield:${i}"]`).click(), wi); await h.wait(200); L = (await lines()).filter(e => /^f[zwd]:/.test(e.key)); line(L.length === 1 && /^fw:/.test(L[0].key), `${where} row 41: the box on Width shows only the width on the plan (${L.map(e => e.key.split(':')[0]).join(', ') || 'none'})`); }
    else line(false, `${where} row 41: the box has a Width chip (${chips.join(', ') || 'no chips'})`);
    const hint = await h.ev(() => document.querySelector('#hint').textContent); line(/top left/.test(hint), `${where} row 41: the hint says where to type it ("${hint}")`);

    // row 33
    await load(h, 'P.make([[0,0],[168,0],[168,144],[0,144]])', { set: true }); await h.ev(() => { __t.sel = null; __t.act('down'); }); await h.wait(250);
    const wall = await h.ev(() => { const r = __t.room(), a = __t.pr(__t.cam, 84, 0, 0); return [a.x + document.querySelector('canvas').getBoundingClientRect().left, a.y + document.querySelector('canvas').getBoundingClientRect().top]; });
    await h.p.mouse.click(wall[0], wall[1] - 1); await h.wait(300);
    let s = await h.ev(() => ({ down: __t.S.down, sel: __t.sel, pads: __t.pads.length, up: !document.querySelector('#up').hidden }));
    line(s.down && s.sel && s.sel.t === 'w' && s.pads > 0 && s.up, `${where} row 33: buttons hidden, a tap picks the wall and shows its handles; the buttons stay hidden (${JSON.stringify(s)})`);
    if (s.pads) { const pd = await h.ev(() => { const k = __t.pads.find(k => k.m !== undefined && k.t !== 'g') || __t.pads[0], b = document.querySelector('canvas').getBoundingClientRect(); return [k.x + b.left, k.y + b.top]; }); const before = await h.ev(() => JSON.stringify(__t.room().p)); await h.drag([pd, [pd[0] + 4, pd[1] + 40]], { steps: 10 }); await h.wait(300); s = await h.ev(() => ({ down: __t.S.down, moved: JSON.stringify(__t.room().p) })); line(s.moved !== before && s.down, `${where} row 33: a handle drags with the buttons hidden, and they stay hidden (${s.moved !== before ? 'moved' : 'did not move'}, hidden ${s.down})`); }
    else line(false, `${where} row 33: no handle to drag`);
    await h.ev(() => __t.act('up'));

    // row 43
    await load(h, 'P.make([[0,0],[168,0],[168,144],[0,144]])', { set: false }); await h.ev(() => { __t.sel = null; __t.act('tab:add'); }); await h.wait(150);
    const cats = await h.ev(() => [...document.querySelectorAll('#kinds select[data-act="cat"] option')].map(o => o.value + ':' + o.textContent)); line(cats.some(c => /^aw:Walls$/.test(c)), `${where} row 43: the right list's drop-down has Walls (${cats.join(', ')})`);
    if (cats.some(c => /^aw:/.test(c))) {
      await h.ev(() => { const q = document.querySelector('#kinds select[data-act="cat"]'); q.value = 'aw'; q.dispatchEvent(new Event('change', { bubbles: true })); }); await h.wait(200);
      const n0 = await h.ev(() => __t.room().p.length); const b = await h.mid('#kinds [data-piece="slant"]').catch(() => null); if (b) { const c = await at(h, 1); await h.drag([b, [c[0] - 30, c[1] + 30]], { steps: 14 }); await h.wait(400); }
      const n1 = await h.ev(() => __t.room().p.length); line(n1 === n0 + 1, `${where} row 43: Slant dragged onto a corner cuts it (${n0} → ${n1} corners)`);
      await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(150); if (await h.ev(() => !!document.querySelector('#kinds [data-piece="slant"]'))) { await h.tap('#kinds [data-piece="slant"]'); await h.wait(300); } const n2 = await h.ev(() => __t.room().p.length); line(n2 === n1 + 1, `${where} row 43: a tap on Slant cuts a corner too (${n1} → ${n2})`);
      const fit = await h.ev(() => { const e = document.querySelector('#kinds .ks input'), q = document.querySelector('#kinds select'); return { ph: e ? e.placeholder : '', fits: e ? e.scrollWidth <= e.clientWidth + 1 : false, sel: q ? q.scrollWidth <= q.clientWidth + 22 : false }; }); line(fit.fits, `${where} row 43: the list's search word fits its box ("${fit.ph}")`);
    }

    // row 58: drawing
    await load(h, 'P.make([[0,0],[168,0],[168,144],[0,144]])', { set: true }); await h.ev(() => { __t.act('tab:shape'); __t.act('pen'); const c = __t.pen; c.pts = [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 120 }]; c.end = { x: 48, y: 120 }; __t.refresh(); }); await h.wait(250);
    let N = await shown(); line(N.length > 0 && N.every(e => /\bchain\b/.test(e.c) && e.fs <= 11.5), `${where} row 58: drawing a room shows small Blueprint numbers (${N.map(e => e.t + ' ' + e.fs + 'px').join(', ') || 'none'})`);
    const thin = await h.ev(() => { const cv = document.querySelector('canvas'), g = cv.getContext('2d'), d = devicePixelRatio || 1, a = __t.pr(__t.cam, 60, 0, 0), L = p => (.2126 * p[0] + .7152 * p[1] + .0722 * p[2]) / 255, px = y => g.getImageData(Math.round(a.x * d), Math.round(y * d), 1, 1).data, bg = L(px(a.y - 40)); let n = 0; for (let y = -14; y <= 14; y++) if (Math.abs(L(px(a.y + y)) - bg) > .45) n++; return n; });
    line(thin <= 3, `${where} row 58: the wall being drawn is not the old thick black line (${thin} strong pixels across it; the old line has 9)`);
    await h.ev(() => __t.act('pen'));

    // row 58: the which-size question
    await load(h, 'P.make([[0,0],[168,0],[168,72],[96,72],[96,144],[0,144]])', { set: true }); await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[1].id }; __t.refresh(); __t.act('type'); }); for (const k of ['9', 'ft', 'OK']) { await h.ev(k => { const b = document.querySelector(`[data-key="${k}"]`); if (b) b.click(); }, k); await h.wait(60); } await h.wait(300);
    const cl = await h.ev(() => !!__t.clash); N = await shown(); const fp = await h.ev(() => !!(__t.fpcInk && __t.fpcInk.chain && __t.fpcInk.chain.length));
    line(cl && fp && N.filter(e => !/\barea\b/.test(e.c)).every(e => /\bchain\b/.test(e.c)), `${where} row 58: the "which size" question keeps the Blueprint look (question ${cl}, chain lines ${fp}, ${N.filter(e => !/\bchain\b/.test(e.c)).length} old-style numbers)`);
    const warn = await h.ev(() => [...document.querySelectorAll('#nums .num.clash')].filter(e => e.offsetParent).map(e => { const c = getComputedStyle(e).backgroundColor, b = getComputedStyle(document.body).backgroundColor; return c !== b && !/rgba\(0, 0, 0, 0\)/.test(c); }));
    line(warn.length >= 2 && warn.every(Boolean), `${where} row 58: the sizes in question stand out in the warning colour (${warn.length} marked, ${warn.filter(Boolean).length} coloured)`);
    await h.ev(() => __t.act('keep'));

    // row 58 + 31: facing a wall
    await load(h, 'P.make([[0,0],[144,0],[144,120],[0,120]])', { set: true }); await h.ev(() => { __t.act('large'); __t.act('wall'); }); await h.wait(1300);
    N = await shown(); const pads = await h.ev(() => ({ mode: __t.mode, n: __t.pads.length }));
    line(pads.mode === 'face' && N.length > 0 && N.every(e => /\bchain\b/.test(e.c)), `${where} row 58: facing a wall shows Blueprint numbers (${N.map(e => e.t + ' ' + e.c.replace(/num|\s+/g, ' ').trim()).join(', ') || 'none'})`);
    const ring = await h.ev(() => { const cv = document.querySelector('canvas'), g = cv.getContext('2d'), d = devicePixelRatio || 1, px = (x, y) => g.getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data; return __t.pads.filter(k => !k.dot).map(k => { const ref = px(k.x, k.y - 34); let hit = 0, tot = 0; for (let r = 21; r <= 25; r += 2) for (let i = 0; i < 24; i++) { const t = i * Math.PI / 12, p = px(k.x + r * Math.cos(t), k.y + r * Math.sin(t)); tot++; if (Math.abs(p[0] - ref[0]) + Math.abs(p[1] - ref[1]) + Math.abs(p[2] - ref[2]) > 60) hit++; } return hit / tot; }); });
    line(pads.n > 0 && ring.every(f => f < .12), `${where} row 31: facing a wall, the handles are thin rings, not ovals (${ring.map(f => Math.round(f * 100) + '%').join(', ')} of a band just outside a ring's size painted)`);

    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// U-67, ceiling types in Room Lab E (owner, Dec 30 2026; build note /mnt/project-files/owl-builder/ceiling-types/BUILD_NOTE.md). Shape > Ceiling opens the
// editor on the plan's own room (View > Ceiling shape); every type comes back to the plan, its 3D, Share, Export, undo, redo, floors, Save video and a reload. A room saved
// before opens as Flat at its height and stays byte for byte the same until something is changed. Fails when it finds nothing to check.
// PAGE=<older page> passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), CT = require('../src/ceiling/core.js'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const KINDS = CT.TYPES.map(t => t.k), ROOM = 'P.make([[0,0],[168,0],[168,144],[0,144]])', HOLES = { o: [['door', 1, 56, {}], ['window', 3, 54, {}]] };
const R = h => h.ev(() => { const r = document.querySelector('#ceilHost'); return r && r.shadowRoot ? 1 : 0; });
const pick = (h, k) => h.ev(k => { const r = document.querySelector('#ceilHost').shadowRoot, more = r.querySelector('[data-act="more"]'), less = r.querySelector('[data-act="less"]'); let b = r.querySelector(`[data-kind="${k}"]`); if (!b && more) { more.click(); b = r.querySelector(`[data-kind="${k}"]`); } if (!b && less) { less.click(); b = r.querySelector(`[data-kind="${k}"]`); } if (!b) return false; b.click(); const no = r.querySelector('[data-act="noteNo"]'); if (no) no.click(); return true; }, k);
const back = h => h.ev(() => { const b = document.querySelector('#ceilHost').shadowRoot.querySelector('[data-act="close"]'); if (b) b.click(); return !!b; });
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  // 1. the tile, at both phone sizes, light and dark; the editor takes the plan's look
  for (const size of [[360, 640], [414, 810]]) for (const theme of ['light', 'dark']) {
    const where = `${size.join('x')} ${theme}`, h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, ROOM, HOLES); await h.ev(() => __t.act('tab:view')); await h.wait(150);
    const tile = await h.ev(() => { const b = document.querySelector('[data-act="ceiling"]'); return b ? b.textContent.trim() : ''; }); line(tile === 'Ceiling shape', `${where}: View has a Ceiling shape tile (${tile || 'none'})`); const shape = await h.ev(() => { __t.act('tab:shape'); const n = document.querySelectorAll('#tray [data-act], #tray [data-piece]').length, c = document.querySelector('#tray').className; __t.act('tab:view'); return { n, c }; }); line(shape.n === 8 && !/many/.test(shape.c), `${where}: Shape keeps its 8 tiles in two rows (${shape.n}, ${shape.c})`);
    if (tile) { await h.tap('[data-act="ceiling"]').catch(async () => { await h.ev(() => __t.act('ceiling')); }); await h.wait(500); }
    const v = await h.ev(() => { const host = document.querySelector('#ceilHost'), r = host && host.shadowRoot, app = r && r.querySelector('#app'); return { open: !!host && !host.hidden && !!r, scheme: app ? getComputedStyle(app).colorScheme : '', bg: app ? getComputedStyle(app).backgroundColor : '', back: !!(r && r.querySelector('[data-act="close"]')), tiles: r ? [...r.querySelectorAll('[data-kind]')].map(b => b.dataset.kind) : [] }; });
    line(v.open && v.back, `${where}: the editor opens over the plan, with Plan to go back`);
    line(v.open && JSON.stringify(v.tiles) === JSON.stringify(['flat', 'slope', 'peak', 'attic', 'steps', 'coffer']), `${where}: its first view is the six common types, More and Note (${v.tiles.join(' ')})`);
    if (v.open) { const lum = v.bg.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0); line(theme === 'dark' ? lum < 200 : lum > 500, `${where}: the editor follows the plan's ${theme} look (${v.bg})`); }
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  // 2. a room saved before opens as Flat at its own height and is not changed by a look; a low-eave ceiling over a tall door still reloads (U-67 found: the room's height had been the lowest wall top, so its checks failed and the save was not opened)
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await load(h, ROOM, HOLES); await h.ev(() => { const r = __t.room(); r.h = { v: 101.5, set: true }; delete r.c; }); const before = await h.ev(() => JSON.stringify(__t.room())), past = await h.ev(() => __t.F().past.length);
    await h.ev(() => __t.act('ceiling')); await h.wait(400); const st = await h.ev(() => { const m = __t.CL && __t.CL.ui; return m ? { type: m.S.st.type, h: m.S.st.sz.flat && m.S.st.sz.flat.h, set: !!m.S.st.set['flat.h'] } : null; });
    line(!!st && st.type === 'flat' && st.h === 101.5 && st.set, `a room saved before: the editor shows Flat at its height, as measured (${JSON.stringify(st)})`);
    if (st) await back(h); await h.wait(200); line(st && await h.ev(() => JSON.stringify(__t.room())) === before && await h.ev(() => __t.F().past.length) === past, 'a room saved before: looking and going back changes nothing and adds no undo step');
    await h.p.close(); }
  // 3. every type: picked, back on the plan, in 3D, in Share, Export and the drawing, after undo, redo and a reload
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await load(h, ROOM, HOLES); let done = 0;
    for (const k of KINDS) {
      await h.ev(() => __t.act('ceiling')); await h.wait(250); const ok = await R(h) && await pick(h, k); if (!ok) { line(false, `${k}: no way to pick it`); continue; } await h.wait(150); await back(h); await h.wait(200); done++;
      const s = await h.ev(() => { const r = __t.room(), B = r.c && __t.CL.built(r); let data = null; try { data = JSON.parse(__t.dataText()).floors[0].ceiling; } catch { } return { type: r.c && r.c.type, top: B ? B.topMost : null, h: r.h.v, words: __t.words().split('\n').filter(l => /^Ceiling/.test(l)).join(' '), data, svg: /<text[^>]*>Ceiling/.test(__t.svgText()) }; });
      const name = CT.type(k).name; line(k === 'flat' ? !s.type || s.type === 'flat' : s.type === k, `${name}: kept on the plan's room (${s.type || 'none: a room saved before stays as it was'})`);
      if (k === 'flat') line(/^Ceiling height: /.test(s.words) && !s.svg, `Flat: Share says the height as before (${s.words})`);
      else line(s.words.startsWith('Ceiling: ' + name) && s.data && s.data.type === k && s.svg, `${name}: Share, Export (data) and Export (drawing) name it (${s.words.slice(0, 70)})`);
      if (!/^(flat|other)$/.test(k)) line(s.top > 0, `${name}: the 3D has its shape (highest point ${s.top && s.top.toFixed(1)}″, walls from ${s.h}″)`);
      await h.ev(() => __t.act('large')); await h.wait(250); await h.ev(() => __t.act('back') || __t.act('tab:shape')); await h.wait(100);
    }
    line(done === KINDS.length, `all ${KINDS.length} types picked (${done})`);
    await h.ev(() => __t.act('undo')); const u = await h.ev(() => __t.room().c && __t.room().c.type); line(u === KINDS[KINDS.length - 2], `undo brings back the type before (${u})`); await h.ev(() => __t.act('redo')); const rd = await h.ev(() => __t.room().c && __t.room().c.type); line(rd === KINDS[KINDS.length - 1], `redo brings the last one back (${rd})`);
    if (h.errors.length) line(false, `every type: script error ${h.errors[0]}`); await h.p.close(); }
  // 4. a reload keeps every type and its typed sizes
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); let kept = 0, tried = 0;
    for (const k of KINDS.filter(k => !/^(flat|other)$/.test(k))) {   /* Flat on a new room changes nothing, so nothing is saved */ tried++; await load(h, ROOM, HOLES); await h.ev(() => __t.act('ceiling')); await h.wait(200); if (!await R(h) || !await pick(h, k)) continue; const z = await h.ev(() => { const m = __t.CL.ui; return JSON.stringify(m.S.st.sz[m.S.st.type]); }); await back(h); await h.wait(1100); await h.p.reload(); await h.wait(700);
      const now = await h.ev(() => { const r = __t.room(); return r.c ? JSON.stringify({ t: r.c.type, z: r.c.sz[r.c.type] }) : ''; }); if (now === JSON.stringify({ t: k, z: JSON.parse(z) })) kept++; else line(false, `${k}: after a reload ${now.slice(0, 120)}`); }
    line(tried > 0 && kept === tried, `a reload keeps every type and its sizes (${kept} of ${tried})`); await h.p.close(); }
  // 5. Move it in the editor moves the door on the plan; a shaped ceiling is typed in the editor, not pulled facing a wall
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await load(h, ROOM, HOLES); await h.ev(() => __t.act('ceiling')); await h.wait(250);
    const moved = await R(h) && await h.ev(async () => { const m = __t.CL.ui, C = m.C; let st = C.withType(m.S.st, 'slope'); st.sz.slope = { a: 60, b: 108 }; m.set(st); for (let i = 0; i < 4 && !m.B.clash.length; i++) { m.set(C.turn(m.S.st)); } if (!m.B.clash.length) return 'no clash'; const r = document.querySelector('#ceilHost').shadowRoot; r.querySelector('[data-act="fix"]') && r.querySelector('[data-act="fix"]').click(); m.render(); await new Promise(f => setTimeout(f, 50)); const b = r.querySelector('[data-act="fixMove"]'); if (!b) return 'no Move it'; const i = m.B.clash[0].i, id = m.S.st.o[i].id, was = m.S.st.o[i].pos; b.click(); await new Promise(f => setTimeout(f, 50)); return { id, was, now: m.S.st.o[i].pos }; });
    if (moved && moved.id) { await back(h); await h.wait(150); const p = await h.ev(id => { const o = __t.room().o.find(o => o.id === id); return o && o.pos; }, moved.id); line(Math.abs(p - moved.now) < .01 && Math.abs(p - moved.was) > .5, `Move it moves the door or window on the plan too (${moved.was} → ${p})`); }
    else line(false, `Move it: ${JSON.stringify(moved)}`);
    await h.ev(() => { __t.act('large'); }); await h.wait(300); await h.ev(() => __t.act('wall')); await h.wait(900); const f = await h.ev(() => ({ ceil: __t.pads.some(k => k.t === 'ceil'), mode: document.querySelector('#app').className }));
    line(!f.ceil, `facing a wall with a sloped ceiling: no ceiling handle to pull (${f.ceil ? 'there is one' : 'none'})`); await h.p.close(); }
  // 6. floors each keep their own; a type this page does not know is drawn flat and kept
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await load(h, ROOM, HOLES); await h.ev(() => __t.act('ceiling')); await h.wait(250);
    if (await R(h)) { await pick(h, 'peak'); await back(h); await h.wait(150); const two = await h.ev(() => { try { __t.act('newfloor:1'); } catch { } return __t.S.floors.length; }); await h.wait(150); const c2 = await h.ev(() => __t.room().c ? __t.room().c.type : 'none');
      await h.ev(() => __t.act('floor:0')); await h.wait(150); const c1 = await h.ev(() => __t.room().c ? __t.room().c.type : 'none'); line(two === 2 && c2 === 'none' && c1 === 'peak', `floors: each floor keeps its own ceiling (main ${c1}, new floor ${c2}, ${two} floors)`); }
    await h.ev(() => { const r = __t.room(); r.c = { type: 'zigzag', dir: 90, sz: { zigzag: { q: 1 } }, set: {}, parts: [], n: 0 }; __t.refresh(); }); await h.ev(() => __t.act('large')); await h.wait(300); const u = await h.ev(() => ({ flat: !!__t.CL && __t.CL.flatC(__t.room()), kept: __t.room().c.type, data: JSON.parse(__t.dataText()).floors[0].ceiling }));
    line(u.flat && u.kept === 'zigzag' && u.data.unknown && u.data.unknown.type === 'zigzag', `a type from a newer version: drawn flat, its data kept (${JSON.stringify(u.data).slice(0, 80)})`);
    if (h.errors.length) line(false, `floors: script error ${h.errors[0]}`); await h.p.close(); }
  // 7. Save video with a shaped ceiling opens without an error
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); await load(h, ROOM, HOLES); await h.ev(() => __t.act('ceiling')); await h.wait(250);
    if (await R(h)) { await pick(h, 'barn'); await back(h); await h.wait(150); await h.ev(() => { __t.act('large'); }); await h.wait(300); await h.ev(() => __t.act('video')); await h.wait(1500); line(!h.errors.length && await h.ev(() => !document.querySelector('#veil').hidden), `Save video opens with a barn ceiling${h.errors.length ? ': ' + h.errors[0] : ''}`); } else line(false, 'Save video: no editor');
    await h.p.close(); }
  await browser.close(); if (!n) { console.log('FAIL  nothing was checked'); process.exit(1); }
  console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

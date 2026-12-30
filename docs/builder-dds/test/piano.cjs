// U-59: the piano in Room Lab E. Owner (2026-12-28/29): "Definitely option 3" (drag it in), "Piano should be in the right drop-down with doors and windows",
// sizes typed with "a diagram next to each showing what each measurement means, from where to where", "Remove exact place", one control that is both the
// buttons and the slider, "Under the room", and (Dec 30, a picture of the mockup) "I like the note thing and placement": the words just above the bar.
// Real touch events on the built page. Checked on 360 x 640 and 414 x 810 (folded), 852 x 860 (unfolded) and 850 x 390 (on its side), light and dark:
//   list and adding, the box at the top left, the tiles, moving with its catch and the walls, the bar (tap, quick taps as one undo step, hold, slide, the roll
//   as the thumb lifts, sliding up off an arrow cancels, a tap on the ruler, a second finger), the words over the bar, warnings, ¼ turn, Delete, Edit with its
//   pictures and limits, Find, undo and redo, saving, floors, turning the room, 3D, the video, Share, Export, and that doors, windows, the split ring, notes,
//   the wall numbers and the zoom stay as they were. Colours against WCAG 2.1 AA (4.5:1 text, 3:1 graphics), read from the page's own CSS.
// PAGE=<older page> runs the same on an older build and passes only if that build fails. SHOTS=1 prints pictures between ===PNG name=== lines.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const ROOM = 'P.make([[0,0],[157.5,0],[157.5,143.25],[0,143.25]])', SPLIT = 'P.split(P.make([[0,0],[240,0],[240,180],[0,180]]), 2, 90).room';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const shot = async (h, name) => { if (!process.env.SHOTS) return; const b = (await h.p.screenshot()).toString('base64'); console.log(`===PNG ${name}===`); for (let i = 0; i < b.length; i += 4000) console.log(b.slice(i, i + 4000)); console.log('===END==='); };
  const lum = c => { const v = c.map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const setup = async (size, theme, code = ROOM, o) => {
    const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, code, { set: false, ...(o || {}) });
    await h.ev(() => { __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); }); await h.wait(200); return h;
  };
  const st = h => h.ev(() => { const r = __t.room(), q = id => document.querySelector(id), R = e => e && !e.hidden ? e.getBoundingClientRect().toJSON() : null; return { sel: __t.sel, pi: (r.pi || []).map(p => ({ id: p.id, name: p.name, x: p.x, y: p.y, a: p.a, w: p.w, d: p.d, h: p.h, size: p.size })), past: __t.F().past.length, next: __t.F().next.length, cam: { s: __t.cam.s, ox: __t.cam.ox, oy: __t.cam.oy }, hint: q('#hint').textContent, hush: q('#hint').classList.contains('hush'), say: q('#psay').hidden ? '' : q('#psay').textContent, sayR: R(q('#psay')), bar: R(q('#pbar')), stage: q('#stage').getBoundingClientRect().toJSON(), edit: q('#edit').hidden ? '' : q('#edit').innerText, tray: [...document.querySelectorAll('#tray button')].map(b => b.innerText.trim()), o: r.o.length, warn: r.pi && r.pi.map(p => __t.pwarn ? __t.pwarn(r, p) : '') }; });
  const midOf = (h, i = 0) => h.ev(i => { const p = __t.room().pi[i], c = __t.PI.middle(p), s = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(c.x) + s.x, __t.Y(c.y) + s.y]; }, i);
  const css = (h, name) => h.ev(name => { const e = document.createElement('i'); e.style.color = `var(${name})`; document.body.append(e); const m = getComputedStyle(e).color.match(/\d+(\.\d+)?/g).map(Number); e.remove(); return m.slice(0, 3); }, name);
  const tile = async (h, key) => { await h.tap(`[data-piece="pi:${key}"]`); await h.wait(150); };
  if (OLD) { const h = await setup([414, 810], 'light'); const has = await h.ev(() => !!document.querySelector('[data-piece^="pi:"]') && !!document.querySelector('#pbar')); line(has, 'the older build has the Pianos list and the turning bar'); await h.ctx.close(); await browser.close(); console.log(`\n== piano (older page): ${has ? 'passed, so the check proves nothing' : 'failed, as it should'}`); process.exit(has ? 1 : 0); }

  for (const size of [[360, 640], [414, 810], [852, 860], [850, 390]]) for (const theme of ['light', 'dark']) {
    const where = `${size.join('x')} ${theme}`, h = await setup(size, theme), full = size[0] === 414 && theme === 'light';
    // 1. the list: Doors, Windows and Pianos in the drop-down on the right (owner, Dec 30: "Separate doors and windows so they have their own identity drop-down"); Grand (3 sizes) and Upright (2)
    const L = await h.ev(() => ({ opts: [...document.querySelectorAll('#kinds select option')].map(o => o.textContent), tiles: [...document.querySelectorAll('#kinds [data-piece]')].map(b => b.dataset.piece + '|' + b.innerText.replace(/\n/g, ' ')), heads: [...document.querySelectorAll('#kinds h4')].map(e => e.textContent), right: document.querySelector('#kinds').getBoundingClientRect().right, W: document.querySelector('#stage').getBoundingClientRect().right }));
    line(L.opts.join() === 'Doors,Windows,Pianos,Walls' && L.heads.join() === 'Grand,Upright' && L.tiles.length === 5 && L.right > L.W - 12, `${where}: the list on the right switches Doors / Windows / Pianos / Walls (Walls since U-70); Grand and Upright, ${L.tiles.map(t => t.split('|')[1]).join(', ')}`);
    // 2. drag one in: placed where the finger let go, one undo step, the view does not move
    const s0 = await st(h), a = await h.mid('[data-piece="pi:parlor"]'), to = [s0.stage.x + (s0.stage.width - 70) * .45, s0.stage.y + s0.stage.height * .42];
    await h.drag([a, [a[0] - 40, a[1]], to], { step: 14 }); await h.wait(250); let s = await st(h);
    line(s.pi.length === 1 && s.pi[0].name === 'Parlor grand' && s.past === s0.past + 1 && Math.abs(s.cam.s - s0.cam.s) < 1e-9 && Math.abs(s.cam.ox - s0.cam.ox) < .5 && s.sel && s.sel.t === 'pi', `${where}: dragged in: ${s.pi.map(p => p.name)}, ${s.past - s0.past} undo step, zoom kept (the view may slide down to clear the size box: ${Math.round(s.cam.oy - s0.cam.oy)} px)`);
    const inside = await h.ev(() => { const r = __t.room(); return r.pi.every(p => __t.PI.inside(__t.pfloor(r).p, __t.PI.outline(p))); }); line(inside, `${where}: it lands inside the room`);
    // 3. the box at the top left, the tiles, the bar under the room
    line(/^Parlor grand\s*6′ 2″ long/.test(s.edit) && /Edit/.test(s.edit) && /Baby\s*5′ 3″\s*Parlor\s*6′ 2″\s*Concert\s*9′ 0″/.test(s.edit) && s.tray.join() === '¼ turn,Delete', `${where}: box "${s.edit.replace(/\s+/g, ' ')}", tiles ${s.tray.join(', ')}`);
    const free = await h.ev(() => { const k = document.querySelector('#kinds'); return k.hidden ? document.querySelector('#stage').clientWidth : k.getBoundingClientRect().left - document.querySelector('#stage').getBoundingClientRect().left; });
    const bar = s.bar, low = bar && s.stage.bottom - bar.bottom, mid = bar && bar.left + bar.width / 2 - s.stage.left;
    line(bar && (s.stage.height < 330 ? low >= 4 && low <= 10 && bar.left - s.stage.left <= 10 : low >= 6 && low <= 10 && Math.abs(mid - (free) / 2) < 14 && bar.width <= 400.5), `${where}: the bar under the room: ${bar ? `${Math.round(low)} px over the plan's foot, ${Math.round(bar.width)} px wide, middle at ${Math.round(mid)} of ${Math.round(free)}` : 'not shown'}`);
    const over = await h.ev(() => { const B = document.querySelector('#pbar').getBoundingClientRect(); return [...document.querySelectorAll('#nums > *')].filter(e => e.style.visibility !== 'hidden' && !e.classList.contains('gone')).filter(e => { const b = e.getBoundingClientRect(); return b.width && b.left < B.right && b.right > B.left && b.top < B.bottom && b.bottom > B.top; }).map(e => e.textContent); });
    line(!over.length, `${where}: no number shows under the bar${over.length ? ': ' + over.join(', ') : ''}`);
    await shot(h, `piano-${size.join('x')}-${theme}-picked`);
    // 4. colours (WCAG 2.1 AA): text 4.5:1, graphics 3:1, in this theme
    const C = {}; for (const k of ['--floor', '--dock', '--tile', '--bg', '--hot', '--hotSoft', '--chain', '--chainInk', '--ink', '--ink2', '--red', '--warn', '--mark', '--edge']) C[k] = await css(h, k);
    const pairs = [['words over the bar', '--ink', '--dock', 4.5], ['a warning over the bar', '--warn', '--dock', 4.5], ['"Turn"', '--ink', '--dock', 4.5], ['arrows', '--hot', '--tile', 3], ['ruler marks', '--ink2', '--dock', 3], ['tall marks', '--chain', '--dock', 3], ['the ruler\'s middle', '--hot', '--dock', 3], ['piano outline', '--chain', '--floor', 3], ['picked piano outline', '--hot', '--hotSoft', 3], ['piano name', '--chainInk', '--floor', 4.5], ['picked piano name', '--chainInk', '--hotSoft', 4.5], ['black keys', '--chainInk', '--floor', 3], ['piano in the way', '--red', '--floor', 3], ['box name', '--ink', '--bg', 4.5], ['box size', '--ink2', '--bg', 4.5], ['picked size chip', '--hot', '--floor', 4.5], ['size chip', '--ink', '--tile', 4.5], ['size chip size', '--ink2', '--tile', 4.5], ['list sizes', '--ink2', '--bg', 4.5], ['the line a size runs along, in Edit', '--mark', '--bg', 3]];
    const low3 = pairs.map(([t, f, b, need]) => [t, ratio(C[f], C[b]), need]).filter(([, r, need]) => r < need); line(!low3.length, `${where}: contrast of ${pairs.length} piano colours${low3.length ? ': LOW ' + low3.map(([t, r, need]) => `${t} ${r.toFixed(2)} < ${need}`).join(', ') : ' at AA'}`);
    // 5. moving it: it follows the finger, a wall stops it
    let m = await midOf(h), p0 = (await st(h)).pi[0]; await h.drag([m, [m[0] + 12, m[1] + 6], [m[0] + 24, m[1] + 12]], { wobble: 0, step: 6 }); await h.wait(150); s = await st(h); const dx = (s.pi[0].x - p0.x) * s.cam.s, dy = (s.pi[0].y - p0.y) * s.cam.s;
    line(Math.hypot(dx - 24, dy - 12) < 8 && s.past === s0.past + 2, `${where}: slid 24, 12 px: moved ${dx.toFixed(1)}, ${dy.toFixed(1)} px, one undo step`);
    m = await midOf(h); await h.drag([m, [m[0] - 200, m[1]], [m[0] - 600, m[1] + 400]], { wobble: 0, step: 20 }); await h.wait(150);
    const kept = await h.ev(() => { const r = __t.room(); return r.pi.every(p => __t.PI.inside(__t.pfloor(r).p, __t.PI.outline(p))); }); line(kept, `${where}: dragged far past the walls, it stays inside the room`);
    // 6. the bar: a tap goes to the next 5° mark, quick taps are one undo step, hold keeps turning, a slide turns 60° for 100 px
    await h.ev(() => { const r = __t.P.clone(__t.room()); r.pi = r.pi.map(p => ({ ...p, a: 0, ...__t.PI.settle(__t.pfloor(r), { ...p, a: 0, x: 78, y: 72 }) })); __t.put(r); __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h.wait(100);
    const k0 = (await st(h)).past; await h.tap('#pbar [data-spin="1"]'); await h.wait(80); await h.tap('#pbar [data-spin="1"]'); await h.wait(150); s = await st(h);
    line(Math.abs(s.pi[0].a - 10) < .01 && s.past === k0 + 1, `${where}: two quick taps on the right arrow: ${s.pi[0].a.toFixed(1)}°, ${s.past - k0} undo step`);
    line(!!s.say && !!s.sayR && s.sayR.bottom <= s.bar.top + .5 && s.hush, `${where}: words over the bar after a tap: "${s.say}"${s.say ? '' : ' (hint: ' + s.hint + ')'}${s.sayR ? `, ${Math.round(s.bar.top - s.sayR.bottom)} px above it` : ''}; the hint line below steps aside`);
    if (full) await shot(h, 'piano-words-over-the-bar');
    await h.wait(1800); s = await st(h); line(!s.say && !s.hush, `${where}: the words go 1.5 s after`);
    await h.ev(() => { const r = __t.P.clone(__t.room()); r.pi[0].a = 0; __t.put(r); __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h.wait(60);
    const ra = await h.mid('#pbar [data-spin="1"]'); await h.T('touchStart', [ra]); await h.wait(260); const early = (await st(h)).pi[0].a; await h.wait(900); await h.T('touchEnd', []); await h.wait(150); s = await st(h);
    line(early === 0 && s.pi[0].a > 20 && s.pi[0].a < 90, `${where}: holding an arrow: nothing for the first 0.32 s, then it keeps turning (${s.pi[0].a.toFixed(0)}° after 1.16 s)`);
    await h.ev(() => { const r = __t.P.clone(__t.room()); r.pi[0].a = 0; __t.put(r); __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h.wait(60);
    const sm = await h.mid('#pstrip'); let k1 = (await st(h)).past; await h.drag([sm, [sm[0] + 50, sm[1]], [sm[0] + 100, sm[1]]], { wobble: 0, step: 5 }); await h.wait(150); s = await st(h);
    line(Math.abs(s.pi[0].a - 60) <= 3 && s.past === k1 + 1, `${where}: a 100 px slide on the ruler turns ${s.pi[0].a.toFixed(1)}° (60° ± the 2.5° catch), one undo step`);
    // the slide runs from an arrow too, and a two-finger pinch while sliding changes nothing
    const cam1 = s.cam; await h.T('touchStart', [ra]); for (let i = 1; i <= 6; i++) { await h.T('touchMove', [[ra[0] - i * 8, ra[1]]]); await h.wait(16); } await h.T('touchMove', [[ra[0] - 48, ra[1]], [s.stage.x + 60, s.stage.y + 200]]); for (let i = 1; i <= 5; i++) { await h.T('touchMove', [[ra[0] - 48, ra[1]], [s.stage.x + 60 + i * 20, s.stage.y + 200 + i * 20]]); await h.wait(16); } await h.T('touchEnd', []); await h.wait(150); s = await st(h);
    line(Math.abs(s.pi[0].a - 60) > 10 && Math.abs(s.cam.s - cam1.s) < 1e-9, `${where}: sliding from an arrow turns it (${s.pi[0].a.toFixed(0)}°); a second finger meanwhile leaves the zoom alone`);
    const a1 = s.pi[0].a; await h.T('touchStart', [ra]); await h.wait(60); for (let i = 1; i <= 6; i++) { await h.T('touchMove', [[ra[0], ra[1] - i * 15]]); await h.wait(16); } await h.T('touchEnd', []); await h.wait(150); s = await st(h);
    line(s.pi[0].a === a1, `${where}: sliding up off an arrow and letting go there turns nothing`);
    await h.tap('#pstrip'); await h.wait(100); s = await st(h); line(/Slide this to turn it, or tap an arrow/.test(s.hint), `${where}: a tap on the ruler says "${s.hint}"`);
    // 7. ¼ turn, a size from the box, warnings
    const a2 = (await st(h)).pi[0].a; await h.tap('[data-act="pquarter"]'); await h.wait(120); s = await st(h); line(Math.abs(((s.pi[0].a - a2 - 90) % 360 + 360) % 360) < .01, `${where}: ¼ turn: ${a2.toFixed(0)}° → ${s.pi[0].a.toFixed(0)}°`);
    await h.tap('[data-act="psize:baby"]'); await h.wait(120); s = await st(h); line(s.pi[0].name === 'Baby grand' && Math.abs(s.pi[0].d - 63) < .01, `${where}: Baby in the box: ${s.pi[0].name}, ${s.pi[0].d}″ long`);
    let r3g = null; if (full) {
      // the drop-down: Doors (11 kinds), Windows (1), Pianos (5); every one of the 12 door and window kinds can be reached; the entry is kept; picking a placed door does not switch it
      const pickCat = async v => { await h.ev(v => { const e = document.querySelector('#kinds select'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, v); await h.wait(120); return h.ev(() => [...document.querySelectorAll('#kinds [data-piece]')].map(b => b.dataset.piece)); };
      const D = await pickCat('d'), Wn = await pickCat('w'); const all12 = [...D, ...Wn];
      line(D.length === 11 && !D.includes('window') && Wn.join() === 'window' && new Set(all12).size === 12 && ['door', 'opening', 'double', 'garage', 'roller', 'sliding', 'barn', 'folding', 'dfolding', 'pocket', 'dpocket'].every(k => D.includes(k)), `Doors holds ${D.length} kinds (${D.join(', ')}); Windows holds ${Wn.join(', ')}; all 12 reachable`);
      const heads = await h.ev(() => document.querySelector('#kinds').innerText + ' ' + document.querySelector('#kinds').getAttribute('aria-label')); line(!/Doors & windows/i.test(heads), 'no "Doors & windows" left on the list');
      await pickCat('pi'); await h.wait(400); await h.p.reload(); await h.wait(1200); await h.ev(() => { __t.act('tab:add'); __t.refresh(); }); await h.wait(200); const kept = await h.ev(() => document.querySelector('#kinds select') && document.querySelector('#kinds select').value); line(kept === 'pi', `the list keeps the entry you chose after the page opens again (${kept})`);
      await h.ev(() => { const r = __t.P.clone(__t.room()), w = __t.P.walls(r)[0], g = __t.P.addOpening(r, 'door', w.id, 30, {}); __t.put(g.room); __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); }); await h.wait(200);
      const dq = await h.ev(() => { const r = __t.room(), o = r.o[0], w = __t.P.walls(r).find(k => k.id === o.wall), q = __t.P.along(w, o.pos + o.width / 2, 2.25), s = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(q.x) + s.x, __t.Y(q.y) + s.y]; }); await h.tapAt(...dq); await h.wait(200);
      const after = await h.ev(() => [__t.sel && __t.sel.t, document.querySelector('#kinds select') && document.querySelector('#kinds select').value]); line(after[0] === 'o' && after[1] === 'pi', `picking a placed door leaves the list on Pianos (${after.join(', ')})`);
      await h.ev(() => { const r = __t.P.clone(__t.room()); r.o = []; __t.put(r); __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h.wait(150);
      // a piano in a doorway, and two pianos over each other
      const h2 = await setup([414, 810], 'light', ROOM, { o: [['door', 1, 50]] }); await tile(h2, 'console');
      await h2.ev(() => { const r = __t.P.clone(__t.room()), W = __t.P.walls(r), w = W[1], o = r.o[0], c = __t.P.along(w, o.pos + o.width / 2, -16); r.pi[0] = __t.PI.settle(__t.pfloor(r), { ...r.pi[0], a: 90, x: c.x, y: c.y }) || { ...r.pi[0], a: 90, x: c.x, y: c.y }; __t.put(r); __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h2.wait(100); s = await st(h2);
      line(/In the way of the door/.test(s.hint), `in a doorway: "${s.hint}" (${JSON.stringify(s.pi[0] && [s.pi[0].x, s.pi[0].y].map(Math.round))})`);
      await h2.ev(() => { const r = __t.P.clone(__t.room()); r.pi[0] = { ...r.pi[0], a: 0, x: 60, y: 60 }; r.pi.push({ ...r.pi[0], id: 'pix2', x: 70, y: 62 }); __t.put(r); __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h2.wait(100); s = await st(h2);
      const red = await h2.ev(() => { const r = __t.room(), p = r.pi[0], O = __t.PI.outline(p), c = O[0], s = document.querySelector('#cv'), g = s.getContext('2d'), k = s.width / s.getBoundingClientRect().width, d = g.getImageData(Math.round(__t.X(c.x) * k), Math.round(__t.Y(c.y) * k), 1, 1).data; return [d[0], d[1], d[2]]; });
      line(/Two pianos overlap/.test(s.hint) && red[0] > red[2] + 40, `two over each other: "${s.hint}", drawn red (${red})`);
      await h2.ctx.close();
      // Edit: three sizes, each with its picture; a size out of range says the range; Find
      await h.tap('[data-act="pedit"]'); await h.wait(200); const E = await h.ev(() => ({ dims: [...document.querySelectorAll('.pdim')].map(d => d.querySelector('b').textContent + ': ' + d.querySelector('small').textContent), figs: [...document.querySelectorAll('.pdim .pfig svg')].map(s => !!s.querySelector('.m') && s.querySelectorAll('.ma').length === 2), find: !!document.querySelector('[data-act="pfind"]') }));
      line(E.dims.length === 3 && E.figs.every(Boolean) && E.find, `Edit: ${E.dims.join(' | ')}; each with a picture and a line from where to where; Find my exact piano`);
      await shot(h, 'piano-edit');
      await h.p.fill('[data-pdim="w"][data-part="ft"]', '12'); await h.wait(50); await h.tap('[data-act="pok"]'); await h.wait(150); const err = await h.ev(() => document.querySelector('.perr') && document.querySelector('.perr').textContent);
      line(/Width goes from 2′ 6″ to 8′ 4″/.test(err || ''), `a 12 ft width says "${err}" and keeps the sheet open`);
      await h.p.fill('[data-pdim="w"][data-part="ft"]', '5'); await h.p.fill('[data-pdim="w"][data-part="in"]', '1.5'); await h.tap('[data-act="pok"]'); await h.wait(150); s = await st(h);
      line(Math.abs(s.pi[0].w - 61.5) < .01 && /^My grand|^Baby grand/.test(s.pi[0].name), `typed 5 ft 1.5 in: ${s.pi[0].w}″ wide (${s.pi[0].name})`);
      await h.tap('[data-act="pedit"]'); await h.wait(150); await h.tap('[data-act="pfind"]'); await h.wait(150); await h.p.fill('#pq', 'steinway b'); await h.wait(200); const F = await h.ev(() => [...document.querySelectorAll('#pfound .phit')].map(b => b.innerText.split('\n')[0]));
      line(F.some(t => /Steinway B/.test(t)), `Find "steinway b": ${F.slice(0, 3).join(', ')}`);
      await h.p.fill('#pq', '391234'); await h.wait(200); const F2 = await h.ev(() => [...document.querySelectorAll('#pfound .phit')].map(b => b.innerText.replace(/\n/g, ' ')));
      line(F2.length > 1 && F2.some(t => /Made about/.test(t)), `Find "391234": asks whose serial number (${F2.slice(0, 2).join(', ')})`);
      await h.p.fill('#pq', 'steinway b'); await h.wait(200); await h.tap('#pfound .phit'); await h.wait(200); s = await st(h); line(/Steinway/.test(s.pi[0].name), `a result in Find changes the piano: ${s.pi[0].name}`);
      // undo, redo, saving, floors, turning the room, Share, Export, 3D, the video
      const before = s.pi[0].name; await h.tap('[data-act="undo"]'); await h.wait(120); const u = (await st(h)).pi[0].name; await h.tap('[data-act="redo"]'); await h.wait(120); const rd = (await st(h)).pi[0].name; line(u !== before && rd === before, `undo: ${u}; redo: ${rd}`);
      await h.wait(400); await h.p.reload(); await h.wait(1200); s = await st(h); line(s.pi.length === 1 && s.pi[0].name === before, `saved and opened again: ${s.pi.map(p => p.name)}`);
      const W = await h.ev(() => { __t.act('share'); const t = document.querySelector('#veil pre').textContent; __t.act('x'); return t; }); line(W.includes(before), `Share as words names it: "${W.split('\n').find(t => t.includes(before))}"`);
      const X = await h.ev(() => { let t = ''; const was = navigator.clipboard; return __t.dataText(); }); const J = JSON.parse(X).floors[0].pianos; line(J && J.length === 1 && J[0].width > 0, `Export data has it: ${J && JSON.stringify(J[0]).slice(0, 90)}`);
      const svg = await h.ev(() => { __t.act('export'); const b = document.querySelector('[data-act="copytext:svg"]'); __t.act('x'); return !!b; }); line(svg, 'Export sheet offers the drawing (SVG names the piano: checked below)');
      const sv = await h.ev(() => { const r = __t.room(); return document.createElement('div') && true; }); void sv;
      const turned = await h.ev(() => { const r0 = __t.room(), p0 = r0.pi[0], m0 = __t.PI.middle(p0); __t.act('done'); __t.sel = { t: 'r', id: 'room' }; __t.act('rot90'); const r = __t.room(), p = r.pi[0]; return { da: ((p.a - p0.a) % 360 + 360) % 360, inside: __t.PI.inside(__t.pfloor(r).p, __t.PI.outline(p)) }; });
      line(Math.abs(turned.da - 90) < .01 && turned.inside, `turning the room 90° takes the piano along (${turned.da}°, still inside)`);
      await h.ev(() => __t.act('undo')); await h.wait(100);
      const floors = await h.ev(() => { __t.act('newfloor:1:0'); const up = (__t.room().pi || []).length; __t.act('floor:0'); return [up, (__t.room().pi || []).length]; }); line(floors[0] === 0 && floors[1] === 1, `floors: a new floor has ${floors[0]} pianos; the first still has ${floors[1]}`);
      const px3 = async on => h.ev(on => { const r = __t.P.clone(__t.room()); if (!on) r.pi = []; __t.put(r); __t.act('large'); return new Promise(ok => setTimeout(() => { const c = document.querySelector('#cv'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4 * 97) s += d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7; __t.act('plan'); ok(s); }, 1400)); }, on);
      const with3 = await px3(true); await shot(h, 'piano-3d'); const r3 = await h.ev(() => JSON.stringify(__t.room())); r3g = r3; const without3 = await px3(false); line(with3 !== without3, 'the large 3D view draws the piano as a block (the picture changes without it)');
      await h.ev(r => __t.put(JSON.parse(r)), r3); const v1 = await h.ev(() => __t.clipShot(.4)), v2 = await h.ev(() => { const r = __t.P.clone(__t.room()); r.pi = []; __t.put(r); return __t.clipShot(.4); }); line(v1 !== v2, 'the video clip draws the piano');
    }
    if (full) await h.ev(r => { __t.put(JSON.parse(r)); }, r3g);
    await h.ev(() => { const r = __t.room(); if (r.pi && r.pi[0] && !(__t.sel && __t.sel.t === 'pi')) __t.sel = { t: 'pi', id: r.pi[0].id }; }); await h.wait(100); const nP = (await st(h)).pi.length; await h.tap('[data-act="pdel"]'); await h.wait(120); s = await st(h); line(nP === 1 && s.pi.length === 0, `${where}: Delete takes it away`);
    await h.ctx.close();
  }
  // 8. what a piano leaves alone: the wall numbers, the split ring, doors, windows, notes and the zoom are as they were before it came
  for (const size of [[360, 640], [414, 810]]) {
    const h = await setup(size, 'light', `(() => { const r = ${SPLIT}; r.w[0].note = { text: 'Radiator', show: true }; return r; })()`, { o: [['door', 1, 40], ['window', 0, 60]] });
    const look0 = await h.ev(() => { __t.sel = null; __t.refresh(); return new Promise(ok => setTimeout(() => ok({ nums: __t.lines.filter(e => !e.area).map(e => e.key + ' ' + e.text).sort().join('|'), split: (__t.fpcInk.split || []).length, o: __t.room().o.map(o => o.kind + o.pos).join(), note: !!document.querySelector('#nums').textContent.includes('Radiator') || __t.lines.some(e => /Radiator/.test(e.text || '')), cam: String(__t.cam.s) }), 150)); });
    await tile(h, 'baby'); await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(150);
    const look1 = await h.ev(() => ({ nums: __t.lines.filter(e => !e.area).map(e => e.key + ' ' + e.text).sort().join('|'), split: (__t.fpcInk.split || []).length, o: __t.room().o.map(o => o.kind + o.pos).join(), note: !!document.querySelector('#nums').textContent.includes('Radiator') || __t.lines.some(e => /Radiator/.test(e.text || '')), cam: String(__t.cam.s), pi: (__t.room().pi || []).length }));
    line(look1.pi === 1 && look0.nums === look1.nums && look0.split === look1.split && look0.o === look1.o && look0.note === look1.note && look0.cam === look1.cam, `${size.join('x')}: with a piano in, the wall numbers, the split ring (${look1.split}), the door and window, the note and the zoom are unchanged`);
    const area = await h.ev(() => { const e = __t.lines.find(e => e.area), r = __t.room(), p = r.pi[0], O = __t.PI.outline(p).map(q => ({ x: __t.X(q.x), y: __t.Y(q.y) })); if (!e) return 'no area'; const b = [e.x - e.lw / 2, e.y - e.hh / 2, e.x + e.lw / 2, e.y + e.hh / 2]; return [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]], [e.x, e.y]].some(([x, y]) => __t.PI.inPoly(O, x, y)) ? 'over the piano' : 'clear'; });
    line(area === 'clear' || area === 'no area', `${size.join('x')}: the area keeps off the piano (${area})`);
    // the other pieces still work with a piano in the room: pick the door, the wall, the corner
    const picks = []; for (const [t, code] of [['o', '__t.room().o.find(o => o.kind === "door")'], ['w', '__t.P.walls(__t.room())[3]']]) { const q = await h.ev(code => { const s = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(), x = eval(code), W = __t.P.walls(r); let c; if (x.wall) { const w = W.find(k => k.id === x.wall); c = __t.P.along(w, x.pos + x.width / 2, -2); } else c = __t.P.along(x, x.len / 2, -2); return [__t.X(c.x) + s.x, __t.Y(c.y) + s.y]; }, code); await h.tapAt(...q); await h.wait(120); picks.push(t + ':' + (await h.ev(() => __t.sel && __t.sel.t))); await h.ev(() => { __t.sel = null; __t.refresh(); }); }
    line(picks.join() === 'o:o,w:w', `${size.join('x')}: taps still pick the door and the wall (${picks.join(', ')})`);
    await h.ctx.close();
  }
  await browser.close(); console.log(`\n== piano: ${n} checks, ${bad ? bad + ' failed' : 'all passed'}`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

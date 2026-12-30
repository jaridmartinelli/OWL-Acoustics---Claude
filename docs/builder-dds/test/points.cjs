// U-62, Add point / Delete point (way 1, Button, from the points mockup; owner, 2026-12-30: "I like just a delete button but the point should not be so
// prominent when it's not selected"). Checked by real touches on 360 x 640 and 414 x 810:
//   1. a tap on a wall puts the ring where you tapped (a round size); Add point puts the point there, picked; the room's sizes stay
//   2. a picked point shows Delete point alone; a picked wall shows Add point (and Delete wall where that works); no Split or Make one wall anywhere
//   3. Delete point leaves the room exactly as it was before Add point, typed sizes included; one undo step each; a second press within 0.45 s does nothing
//   4. a picked point's box shows the two parts of the wall, not "Angle of this corner 180°"; typing one part slides the point and keeps the whole wall
//   5. doors and windows stay where they are; Delete takes out that one point; a real corner says Delete corner; three walls at least
//   6. dragging Add point onto a wall adds a point; pulling a point bends the wall and Delete point then makes it straight again
//   7. the ring: 3:1 against the floor, light and dark
// PAGE=<older page> runs the same on an older build and passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const BOX = 'P.make([[0,0],[319,0],[319,276],[0,276]])', OWNER = `(() => { const r = P.split(${BOX}, 2, 79).room; r.w[3].set = true; return r; })()`;
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const plain = r => JSON.stringify({ p: r.p.map(p => [Math.round(p.x * 1e3), Math.round(p.y * 1e3), !!p.k]), w: r.w.map(w => [w.id, !!w.set, w.note && w.note.text]), o: r.o.map(o => [o.id, o.wall, Math.round(o.pos * 1e3), o.width]) });
  for (const size of [[360, 640], [414, 810]]) {
    const where = `${size[0]}x${size[1]}`, h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('look:light'); __t.act('x'); });
    const st = await h.ev(() => { const s = document.querySelector('#cv').getBoundingClientRect(); return [s.x, s.y]; }), get = () => h.ev(() => ({ room: __t.room(), sel: __t.sel, past: __t.F().past.length }));
    const tray = () => h.ev(() => [...document.querySelectorAll('#tray [data-act], #tray [data-piece]')].filter(b => b.offsetParent).map(b => ({ act: b.dataset.act || 'piece:' + b.dataset.piece, text: b.textContent.trim(), dead: b.disabled || b.classList.contains('dead') || b.getAttribute('aria-disabled') === 'true' })));
    const has = act => h.ev(a => !!document.querySelector(`#tray [data-act="${a}"]`), act), press = async (act, ms = 500) => { if (!(await has(act))) { line(false, `${where}: no ${act === 'ptadd' ? 'Add point' : 'Delete point'} button here`); return; } await h.tap(`#tray [data-act="${act}"]`); await h.wait(ms); };
    const onWall = (i, t) => h.ev(([i, t]) => { const r = __t.room(), w = __t.P.walls(r)[i], q = __t.P.along(w, t, (r.th > 0 ? r.th : 4.5) / 2); return [__t.X(q.x), __t.Y(q.y)]; }, [i, t]);
    const tapWall = async (i, t) => { const [x, y] = await onWall(i, t); await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(450); await h.tapAt(x + st[0], y + st[1]); await h.wait(400); };
    await load(h, OWNER, { set: false }); const r0 = (await get()).room;
    // 1: the ring where you tapped, then Add point
    await tapWall(0, 240); let s = await get(); const ring = await h.ev(() => __t.PT && __t.PT.mark);
    line(s.sel && s.sel.t === 'w' && s.sel.id === r0.w[0].id && !!ring, `${where}: a tap on the top wall 20′ from its left end picks it and puts the ring there (${JSON.stringify(ring)})`);
    let T = await tray(); const names = T.map(b => b.text).join(' | ');
    line(T.some(b => b.act === 'ptadd' && !b.dead && /Add point/.test(b.text)) && !T.some(b => b.act === 'ptdel'), `${where}: a picked wall shows Add point, and no Delete point (${names})`);
    line(!T.some(b => /Split|Make one wall/.test(b.text)), `${where}: no Split and no Make one wall on a picked wall (${names})`);
    await press('ptadd'); s = await get(); const W1 = s.room.p.length === r0.p.length + 1 && s.room.p.find(p => p.k && Math.abs(p.y) < .01);
    line(!!W1 && Math.abs(W1.x - 240) < .01, `${where}: Add point puts the point where the wall was tapped, at 20′ (${W1 ? W1.x.toFixed(2) : 'none'})`);
    line(s.sel && s.sel.t === 'c' && W1 && s.sel.id === W1.id, `${where}: the new point is picked`);
    line(s.past === 1, `${where}: Add point is one undo step (${s.past})`);
    const box = await h.ev(() => __t.P.walls(__t.room()).map(w => +w.len.toFixed(3))); line(Math.abs(box[0] + box[1] - 319) < .01 && box.includes(276), `${where}: the room keeps its size (top wall ${box[0]} + ${box[1]})`);
    T = await tray(); line(T.length === 1 && T[0].act === 'ptdel' && /Delete point/.test(T[0].text), `${where}: a picked point shows Delete point alone (${T.map(b => b.text).join(' | ')})`);
    // 4: the box shows its two parts
    const chips = await h.ev(() => [...document.querySelectorAll('#edit')].map(e => e.textContent.replace(/\s+/g, ' ').trim()).join(' '));
    line(/Left part/.test(chips) && /Right part/.test(chips) && !/180/.test(chips), `${where}: the picked point's box shows the left and right part, no 180° (${chips.slice(0, 90)})`);
    const ang = await h.ev(() => __t.lines.filter(e => e.text && /180/.test(e.text)).length); line(ang === 0, `${where}: no "180°" drawn at the picked point (${ang})`);
    // 3: Delete point gives the room back exactly; a second quick press does nothing
    await press('ptdel', 120); s = await get();
    line(plain(s.room) === plain(r0), `${where}: Delete point leaves the room exactly as it was, typed sizes included`);
    line(s.sel && s.sel.t === 'w' && s.sel.id === r0.w[0].id, `${where}: after Delete point the wall is picked (${JSON.stringify(s.sel)})`);
    await press('ptadd', 60); s = await get(); line(s.room.p.length === r0.p.length, `${where}: Add point pressed within 0.45 s of Delete point does nothing (${s.room.p.length - r0.p.length} added)`);
    await h.wait(500); await h.ev(() => __t.act('undo')); await h.wait(200); s = await get(); line(s.room.p.length === r0.p.length + 1, `${where}: undo brings the point back in one step`);
    await h.ev(() => __t.act('undo')); await h.wait(200); s = await get(); line(plain(s.room) === plain(r0), `${where}: a second undo takes it out again`);
    // the owner's point at 79″ on the bottom wall: Delete point, then the room is a plain box with the bottom wall back to typed
    const pid = r0.p.find(p => p.k).id; await h.ev(id => { __t.sel = { t: 'c', id }; __t.refresh(); }, pid); await h.wait(300); T = await tray(); line(T.length === 1 && T[0].act === 'ptdel', `${where}: the owner's point (79″) shows Delete point alone (${T.map(b => b.text).join(' | ')})`);
    // 4: typing one part slides the point; the whole wall stays 319
    const typed = await h.ev(id => { const r = __t.room(), i = r.p.findIndex(p => p.id === id), W = __t.P.walls(r), g = __t.PT && __t.PT.size(r, { k: 'len', id: W[i].id }, 100); if (!g || !g.room) return null; const V = __t.P.walls(g.room); return [V[i - 1].len + V[i].len, V[i].len, V.map(w => +w.len.toFixed(2))]; }, pid);
    line(typed && Math.abs(typed[0] - 319) < .01 && Math.abs(typed[1] - 100) < .01, `${where}: typing 8′ 4″ for one part slides the point and the wall stays 26′ 7″ (${JSON.stringify(typed)})`);
    await press('ptdel'); s = await get(); line(s.room.p.length === 4 && __t_box(s.room), `${where}: Delete point on the owner's point leaves a plain box (${s.room.p.length} corners)`);
    // 5: a real corner
    await h.ev(() => { __t.sel = { t: 'c', id: __t.room().p[0].id }; __t.refresh(); }); await h.wait(300); T = await tray();
    line(T.some(b => /Delete corner/.test(b.text)) && !T.some(b => b.act === 'ptdel' || /Make one wall|Split/.test(b.text)), `${where}: a real corner shows Delete corner, not Delete point (${T.map(b => b.text).join(' | ')})`);
    // 5: doors stay where they are; two points on one wall, Delete takes out one
    await load(h, `(() => { let r = P.make([[0,0],[319,0],[319,276],[0,276]]); r = P.addOpening(r, 'door', r.w[0].id, 150, { width: 32 }).room; return r; })()`, { set: true });
    const d0 = await h.ev(() => { const r = __t.room(), o = r.o[0], w = __t.P.walls(r).find(w => w.id === o.wall), a = __t.P.along(w, o.pos); return [a.x, a.y]; });
    await tapWall(0, 60); await press('ptadd'); await tapWall(0, 280); await press('ptadd'); s = await get();
    const d1 = await h.ev(() => { const r = __t.room(), o = r.o[0], w = __t.P.walls(r).find(w => w.id === o.wall), a = __t.P.along(w, o.pos); return [a.x, a.y]; });
    line(s.room.p.filter(p => p.k).length === 2 && Math.hypot(d1[0] - d0[0], d1[1] - d0[1]) < .01, `${where}: two points added on the door's wall; the door stays where it was (moved ${Math.hypot(d1[0] - d0[0], d1[1] - d0[1]).toFixed(3)}″)`);
    await press('ptdel'); s = await get(); const d2 = await h.ev(() => { const r = __t.room(), o = r.o[0], w = __t.P.walls(r).find(w => w.id === o.wall), a = __t.P.along(w, o.pos); return [a.x, a.y]; });
    line(s.room.p.filter(p => p.k).length === 1 && Math.hypot(d2[0] - d0[0], d2[1] - d0[1]) < .01, `${where}: Delete point takes out only that point; the door stays (${s.room.p.filter(p => p.k).length} left)`);
    const inDoor = await h.ev(() => { const r = __t.room(), o = r.o[0], w = __t.P.walls(r).find(w => w.id === o.wall); return __t.PT ? __t.PT.land(r, w, o.pos + o.width / 2) : o.pos + o.width / 2; });
    const dd = await h.ev(() => __t.room().o[0]); line(inDoor === null || inDoor <= dd.pos - .99 || inDoor >= dd.pos + dd.width + .99, `${where}: a point aimed at the middle of the door lands beside it (${inDoor})`);
    // 6: pull a point out, Delete point makes the wall straight
    await load(h, `P.split(${BOX}, 0, 160).room`, { set: true }); const kid = (await get()).room.p.find(p => p.k).id;
    await h.ev(id => { __t.sel = { t: 'c', id }; __t.refresh(); }, kid); await h.wait(400);
    const from = await h.ev(id => { const p = __t.room().p.find(p => p.id === id); return [__t.X(p.x), __t.Y(p.y)]; }, kid);
    await h.drag([[from[0] + st[0], from[1] + st[1]], [from[0] + st[0], from[1] + st[1] + 60]]); await h.wait(400); s = await get();
    const bent = s.room.p.find(p => p.id === kid); line(bent && bent.y > 20, `${where}: pulling the point bends the wall (${bent ? bent.y.toFixed(1) : 'gone'}″ down)`);
    T = await tray(); line(T.some(b => b.act === 'ptdel') && !T.some(b => /Make one wall|Split/.test(b.text)), `${where}: a pulled point shows Delete point (${T.map(b => b.text).join(' | ')})`);
    await h.ev(id => { __t.sel = { t: 'c', id }; __t.refresh(); }, kid); await h.wait(500); await press('ptdel'); s = await get();
    line(s.room.p.length === 4 && s.room.p.every(p => Math.abs(p.y) < .01 || Math.abs(p.y - 276) < .01), `${where}: Delete point on a pulled point makes the wall straight again (${s.room.p.length} corners)`);
    // 6: drag Add point onto a wall
    await load(h, BOX, { set: true }); await tapWall(1, 100); const a = (await has('ptadd')) ? await h.mid('#tray [data-act="ptadd"]') : await h.mid('#tray'); const to = await onWall(2, 200);
    const ty = to[1] + st[1], fy = Math.min(ty + 70, (ty + 70 + .3 * a[1]) / 1.3) > a[1] ? ty + 70 : (ty + 70 + .3 * a[1]) / 1.3; await h.drag([a, [a[0] - 40, a[1] - 10], [to[0] + st[0], fy]], { step: 14 });   /* the piece rides above the finger, as in lab-kit's carry */ await h.wait(500); s = await get();
    line(s.room.p.length === 5 && s.room.p.some(p => p.k && Math.abs(p.y - 276) < .01), `${where}: dragging Add point onto the bottom wall adds a point there (${JSON.stringify(s.room.p.filter(p => p.k).map(p => [+p.x.toFixed(1), +p.y.toFixed(1)]))})`);
    // 5: three walls at least
    await load(h, 'P.make([[0,0],[200,0],[100,150]])', { set: true }); await tapWall(0, 100); await press('ptadd'); s = await get(); const tri = s.room.p.find(p => p.k);
    if (tri) { await h.ev(id => { __t.sel = { t: 'c', id }; __t.refresh(); }, tri.id); await h.wait(500); await press('ptdel'); s = await get(); }
    line(!!tri && s.room.p.length === 3, `${where}: a triangle takes a point and gives it back (${s.room.p.length} corners)`);
    // 7: the ring's colour
    for (const theme of ['light', 'dark']) { await h.ev(t => __t.act('look:' + t), theme); await load(h, BOX, { set: true }); await tapWall(0, 100); const c = await h.ev(() => { const css = n => { const e = document.createElement('i'); e.style.color = `var(${n})`; document.body.append(e); const m = getComputedStyle(e).color.match(/\d+(\.\d+)?/g).map(Number); e.remove(); return '#' + m.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join(''); }; return [css('--hot'), css('--floor'), css('--bpWall')]; }); line(ratio(c[0], c[1]) >= 3, `${where} ${theme}: the ring against the floor ${ratio(c[0], c[1]).toFixed(1)}:1 (at least 3:1)`); }
    await h.ev(() => __t.act('look:light'));
    // 2: no Split or Make one wall in the guide
    await h.ev(() => __t.act('help')); await h.wait(300); const help = await h.ev(() => (document.querySelector('.sheet') || document.body).textContent);
    line(!/Make one wall|\bSplit\b/.test(help) && /Add point/.test(help), `${where}: How it works says Add point, not Split or Make one wall`);
    await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
function __t_box(r) { return r.p.every(p => [0, 319].some(v => Math.abs(p.x - v) < .01) && [0, 276].some(v => Math.abs(p.y - v) < .01)); }

// U-47: Room Lab E held against the Blueprint layout the owner picked (2026-12-27: "I want you to use this layout", then "Why do they look so different?").
// Every check here compares the lab with what the owner asked for or saw, not only with itself:
//   rooms   the owner's folded room (19.6° and 348.8° corners), their slanted room, a square, and 24 random rooms of 7 to 10 corners with folds and very sharp corners
//   themes  dark and light (the lab follows the phone)
//   picks   nothing, a wall, a corner, the room
//   rules   R1-R6 above fpcLab in lab.html: every number at its rule spot, or moved with a leader back to its piece; never off the canvas, on a handle, on another number
//   look    the sizes the owner saw on their phone, no grid, quiet "?" marks, halves (not sixteenths) unless typed, fractions as one glyph
//   mockup  on the owner's room and the slanted room the lab shows the same lengths and angles as the picked mockup (blueprint-mock.cjs)
//   zoom    pinch only: one finger never changes the zoom; pinch works from a number, a handle, a wall, with something picked and during a drag
// PAGE=room-lab-e-old runs the same checks on an older build and passes only if that build fails them (proof the checks bite).
const { open, chromium, load, on } = require('./lab-kit.cjs'), M = require('./blueprint-mock.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const OWNER = [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]], SLANT = [[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]], SQUARE = [[0, 0], [180, 0], [180, 144], [0, 144]];
const obb = n => { const a = (n.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = (n.box[0] + n.box[2]) / 2, cy = (n.box[1] + n.box[3]) / 2, hw = n.w / 2, hh = n.h / 2, P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]); P.ax = [[c, s], [-s, c]]; return P; };
const rect = b => { const P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; P.ax = [[1, 0], [0, 1]]; return P; };
const oct = b => { const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = Math.min(b[2] - b[0], b[3] - b[1]) / 2 - 3, P = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [cx + r * Math.cos(k * Math.PI / 4 + Math.PI / 8) / Math.cos(Math.PI / 8), cy + r * Math.sin(k * Math.PI / 4 + Math.PI / 8) / Math.cos(Math.PI / 8)]); P.ax = [0, 1, 2, 3].map(k => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]); return P; };   /* a round handle, as the lab places around it */
const depth = (A, B) => { let m = 1e9; for (const ax of [...A.ax, ...B.ax]) { const pa = A.map(p => p[0] * ax[0] + p[1] * ax[1]), pb = B.map(p => p[0] * ax[0] + p[1] * ax[1]), o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)); if (o < m) m = o; } return m; };
const getVisible = e => !/ gone/.test(' ' + e.cls) && e.op !== '0' && e.vis !== 'hidden';   /* a number counts only if a person can see it */
const glyph = t => t.replace(/(\d)? ?(\d+)\/(\d+)/g, (m, d, a, b) => (d || '') + ({ '1/2': '½', '1/4': '¼', '3/4': '¾' }[a + '/' + b] || a + '/' + b));
const view = h => h.ev(() => {
  const st = document.querySelector('#stage'), b = st.getBoundingClientRect(), r = __t.room(), bg = getComputedStyle(st).backgroundColor; const fl = document.createElement('i'); fl.style.background = 'var(--floor)'; st.append(fl); const floor = getComputedStyle(fl).backgroundColor; fl.remove();
  const nums = [...document.querySelectorAll('#nums .num')].filter(n => !n.classList.contains('gone')).map(n => { const q = n.getBoundingClientRect(), m = /rotate\(([-\d.]+)deg\)/.exec(n.style.transform || ''), cs = getComputedStyle(n); return { key: n.dataset.num, cls: n.className, t: n.textContent, html: n.innerHTML, box: [q.left - b.left, q.top - b.top, q.right - b.left, q.bottom - b.top], rot: m ? +m[1] : 0, w: n.offsetWidth, h: n.offsetHeight, fs: parseFloat(cs.fontSize), bgc: cs.backgroundColor, col: cs.color, op: cs.opacity, vis: cs.visibility, q: !!n.querySelector('.q') }; });
  return { W: b.width, H: b.height, bg, floor, nums, pads: __t.pads.map(k => ({ box: k.box })), lines: __t.lines.map(e => ({ key: e.key, text: e.text, cls: e.cls, field: e.field, side: e.side, x: e.x, y: e.y, rx: e.rx, ry: e.ry, anchor: e.anchor, lead: !!e.lead, lw: e.lw, hh: e.hh })), gridOn: __t.S.grid, grid: __t.gridShown, set: r.w.map(w => !!w.set), walls: __t.P.walls(r).filter(w => w.len > .05).map(w => w.id), angs: r.p.map((p, i) => [p.id, __t.P.angle(r, i)]), cam: __t.cam.s };
});
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const check = (v, where, o = {}) => {
    const off = v.nums.filter(e => e.box[0] < -1 || e.box[1] < -1 || e.box[2] > v.W + 1 || e.box[3] > v.H + 1), onPad = v.nums.filter(e => v.pads.some(k => depth(obb(e), rect(k.box)) > 2.5)), over = [];
    for (let i = 0; i < v.nums.length; i++) for (let j = i + 1; j < v.nums.length; j++) if (depth(obb(v.nums[i]), obb(v.nums[j])) > 2.5) over.push(v.nums[i].t + ' / ' + v.nums[j].t);
    line(!off.length && !onPad.length && !over.length, `${where}: on the canvas, off the handles, clear of each other${off.length + onPad.length + over.length ? ' (' + [...off.map(e => 'off ' + e.t), ...onPad.map(e => 'on handle ' + e.t), ...over].join(', ') + ')' : ''}`);
    const keys = new Set(v.nums.filter(e => e.w > 4 && e.h > 4 && getVisible(e)).map(e => e.key)), odd = v.angs.filter(([, d]) => Math.abs(d - 90) > .05 && Math.abs(d - 270) > .05 && Math.abs(d - 180) > .05).map(([id]) => id), miss = [...(o.wall ? [o.wall].filter(id => !keys.has('len:' + id)).map(() => 'the picked wall') : []), ...odd.filter(id => !keys.has('ang:' + id)).map(() => 'angle')];
    if (!v.nums.some(e => /(^| )th( |$)/.test(e.cls) && getVisible(e))) miss.push('thickness'); if (!keys.has('area')) miss.push('area'); if (o.wall) line(keys.size === 1 && keys.has('len:' + o.wall), `${where}: only the picked wall's number shows (U-52)${keys.size !== 1 ? ' (' + [...keys].join(', ') + ')' : ''}`); else line(!miss.length, `${where}: nothing dropped (angles, thickness, area)${miss.length ? ' (' + miss.join(', ') + ')' : ''}`);
    const rule = v.lines.filter(e => /^(len|ch|ang|th):/.test(e.key)), stray = rule.filter(e => !(e.lead || (typeof e.rx === 'number' && Math.abs(e.x - e.rx) <= 1.5 && Math.abs(e.y - e.ry) <= 1.5) || (e.anchor && Math.hypot(e.x - e.anchor.x, e.y - e.anchor.y) <= Math.max(e.lw, e.hh) / 2 + 6))), far = rule.filter(e => !e.lead && e.anchor && Math.hypot(e.x - e.anchor.x, e.y - e.anchor.y) > 48);
    line(!stray.length && !far.length, `${where}: every number at its rule spot, touching its piece, or tied to it by a leader${stray.length + far.length ? ' (' + [...stray, ...far].map(e => e.text).join(', ') + ')' : ''}`);
    const fine = v.lines.filter(e => /^(len|ch):/.test(e.key) && /\d+\/(4|8|16)/.test(e.text) && !(e.field && e.field.k === 'len' && v.set[v.walls.indexOf(e.field.id)]));
    line(!fine.length, `${where}: halves, not quarters or sixteenths, on sizes nobody typed${fine.length ? ' (' + fine.map(e => e.text).join(', ') + ')' : ''}`);
    const asks = v.nums.filter(e => /chain/.test(e.cls) && /ask/.test(e.cls)), loud = asks.filter(e => e.bgc !== (/(^| )in( |$)/.test(e.cls) ? v.floor : v.bg) || e.q);   /* U-66: the owner had the ? marks removed (Dec 30, "5. Remove") */   /* U-51: inside the room a number sits on the floor's colour */
    line(!loud.length, `${where}: sizes still to measure carry no ? mark and no filled box (${asks.length} marked${loud.length ? ', ' + loud.length + ' loud' : ''})`);
    line(v.grid === (v.gridOn !== false), `${where}: the grid shows as View > Grid says (owner, Dec 30: "Add the grid back"; was: plain canvas) (${v.grid})`);
    line(!v.nums.some(e => /\b1\/2\b/.test(e.t)), `${where}: halves drawn as one ½ glyph`);
    const size = e => /wlen/.test(e.cls) ? 13 : /angle/.test(e.cls) ? 10 : /area/.test(e.cls) ? 11 : /still|th/.test(e.cls) ? 9 : /chain/.test(e.cls) ? 11 : null, wrong = v.nums.filter(e => size(e) && Math.abs(e.fs - size(e)) > .1 && !/ on/.test(' ' + e.cls));
    line(!wrong.length, `${where}: text at the size the owner saw (chain 11, short 9, angle 10, picked 13, area 11 px)${wrong.length ? ': ' + wrong.slice(0, 3).map(e => e.t + ' ' + e.fs + 'px').join(', ') : ''}`);
  };
  const pick = (h, t, test) => h.ev(([t, test]) => { const r = __t.room(), W = __t.P.walls(r), f = new Function('r', 'W', 'P', 'return ' + test); const id = t === 'r' ? 'room' : f(r, W, __t.P); __t.sel = { t, id }; __t.refresh(); }, [t, test]);
  const roomOpen = async (pts, theme, size = [414, 810]) => { const h = await open(PAGE, size, { browser, calm: true, style: 'fpc' }); await h.ev(t => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.wait(200); return h; };
  /* the owner's folded room and their slanted room, in both themes and every pick, and the same lengths and angles as the picked mockup */
  for (const [name, pts] of [['owner\'s folded room', OWNER], ['slanted room', SLANT], ['square room', SQUARE]]) for (const theme of ['dark', 'light']) {
    const h = await roomOpen(pts, theme); const tag = `${name}, ${theme}`;
    let v = await view(h); check(v, tag + ', nothing picked');
    if (theme === 'light' && pts !== SQUARE) {
      const mock = M.build(pts, null), norm = t => glyph(t.replace(/ \?$/, '').replace(/′ 0″$/, '′')),   /* U-49: the lab says 4′ 0″ where the mockup said 4′ */ lab = v.lines.filter(e => /^(len|ch):/.test(e.key)).map(e => norm(e.text)).sort(), mk = mock.labels.filter(e => ['in', 'th', 'proj', 'par', 'wlen'].includes(e.kind)).map(e => e.t).sort();
      const labA = v.lines.filter(e => /^ang:/.test(e.key)).map(e => { const d = parseFloat(e.text); return +(d > 180 ? 360 - d : d).toFixed(1); }).sort((a, b) => a - b), mkA = mock.labels.filter(e => e.kind === 'ang').map(e => parseFloat(e.t)).sort((a, b) => a - b);
      const left = lab.slice(), lost = mk.filter(t => { const i = left.indexOf(t); if (i < 0) return true; left.splice(i, 1); return false; });
      line(!lost.length, `${tag}: every length the picked mockup shows, the lab shows (mockup ${mk.join(' | ')}${lost.length ? '; missing ' + lost.join(', ') : ''}${left.length ? '; the lab also shows ' + left.join(', ') + ', which the mockup drops' : ''})`);
      line(labA.length === mkA.length && labA.every((a, i) => Math.abs(a - mkA[i]) < .15), `${tag}: the same angles as the picked mockup (lab ${labA.join(', ')}; mockup ${mkA.join(', ')}; a folded corner is read from the other side)`);
    }
    const ids = await h.ev(() => ({ w: __t.room().w.length, c: __t.room().p.length }));
    for (let i = 0; i < ids.w; i++) { await pick(h, 'w', `r.w[${i}].id`); await h.wait(40); const wid = await h.ev(i => __t.room().w[i].id, i); check(await view(h), `${tag}, wall ${i + 1} picked`, { wall: wid }); }
    for (let i = 0; i < ids.c; i++) { await pick(h, 'c', `r.p[${i}].id`); await h.wait(40); check(await view(h), `${tag}, corner ${i + 1} picked`); }
    await pick(h, 'r', ''); await h.wait(40); check(await view(h), `${tag}, room picked`);
    line(!h.errors.length, `${tag}: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
  }
  /* random rooms with folds and very sharp corners, 7 to 10 corners */
  { let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, h = await roomOpen(SQUARE, 'light', [390, 780]); let rooms = 0, tries = 0;
    while (rooms < 24 && tries < 800) {
      tries++; const k = 7 + Math.floor(rnd() * 4), pts = []; for (let i = 0; i < k; i++) { const a = i / k * 2 * Math.PI + (rnd() - .5) * .35, rr = 90 * (i % 3 === 1 && rnd() < .6 ? .35 + rnd() * .3 : .85 + rnd() * .3); pts.push([Math.round((100 + Math.cos(a) * rr) * 2) / 2, Math.round((90 + Math.sin(a) * rr) * 2) / 2]); }
      const ok = await h.ev(p => { const r = __t.P.make(p); if (__t.P.check(r) || !__t.P.walls(r).every(w => w.len > 24)) return false; const A = r.p.map((q, i) => __t.P.angle(r, i)); return A.some(d => d < 40 || d > 250); }, pts); if (!ok) continue; rooms++;
      await h.ev(t => { __t.act('look:' + t); __t.act('x'); }, rooms % 2 ? 'dark' : 'light'); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.wait(60);
      const tag = `random room ${rooms} (${pts.length} corners, ${rooms % 2 ? 'dark' : 'light'})`; check(await view(h), tag + ', nothing picked');
      const sharp = await h.ev(() => { const r = __t.room(); let b = 0, bd = 999; r.p.forEach((p, i) => { const d = __t.P.angle(r, i), e = Math.min(d, 360 - d); if (e < bd) { bd = e; b = i; } }); return b; });
      await pick(h, 'c', `r.p[${sharp}].id`); await h.wait(40); check(await view(h), tag + ', sharpest corner picked'); await pick(h, 'w', `r.w[${sharp}].id`); await h.wait(40); check(await view(h), tag + ', a wall at it picked', { wall: await h.ev(i => __t.room().w[i].id, sharp) }); await pick(h, 'r', ''); await h.wait(40); check(await view(h), tag + ', room picked');
    }
    line(rooms >= 24, `${rooms} random rooms with folds or sharp corners checked`); line(!h.errors.length, `random rooms: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
  }
  /* zoom is pinch only (owner, 2026-12-27) */
  if (!OLD) {
    const h = await roomOpen(SQUARE, 'light'), o = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }), s = () => h.ev(() => __t.cam.s), cam = () => h.ev(() => [__t.cam.s, __t.cam.ox, __t.cam.oy]);
    const mid = (t, i) => h.ev(([t, i]) => { const r = __t.room(), W = __t.P.walls(r), w = W[i], q = t === 'w' ? __t.P.along(w, w.len / 2) : r.p[i], b = document.querySelector('#stage').getBoundingClientRect(); return [__t.X(q.x) + b.x, __t.Y(q.y) + b.y]; }, [t, i]);
    const spread = async (a, b, by = 60) => { await h.T('touchStart', [a, b]); await h.wait(40); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[a[0] - by * i / 10, a[1]], [b[0] + by * i / 10, b[1]]]); await h.wait(18); } await h.T('touchEnd', []); await h.wait(200); };
    let z0 = await s(); await h.tapAt(...await mid('w', 1)); await h.wait(400); line(Math.abs(await s() - z0) < 1e-6 && (await h.ev(() => __t.sel && __t.sel.t)) === 'w', 'one finger: picking a wall does not zoom');
    const hm = await on(h, 1, null, 1); const len0 = await h.ev(() => __t.P.walls(__t.room())[0].len), c0 = await cam();
    if (hm) { const edgeX = o[0] + o[2] - 4; await h.T('touchStart', [hm]); await h.wait(40); for (let i = 1; i <= 14; i++) { await h.T('touchMove', [[hm[0] + (edgeX - hm[0]) * i / 14, hm[1]]]); await h.wait(20); } const during = []; for (let i = 0; i < 12; i++) { await h.T('touchMove', [[edgeX + (i % 2), hm[1]]]); await h.wait(100); during.push(await cam()); } await h.T('touchEnd', []); await h.wait(700); const c1 = await cam(), len1 = await h.ev(() => __t.P.walls(__t.room())[0].len);
      line(during.every(c => Math.abs(c[0] - c0[0]) < 1e-6) && Math.abs(c1[0] - c0[0]) < 1e-6, `one finger held at the screen edge: the zoom never changes (${c0[0].toFixed(3)} → ${c1[0].toFixed(3)})`);
      line(Math.abs(during[during.length - 1][1] - c0[1]) > 20 && len1 > len0 + 6, `held at the edge the view slides and the wall keeps growing (moved ${(during[during.length - 1][1] - c0[1]).toFixed(0)} px, ${len0.toFixed(1)} → ${len1.toFixed(1)} in)`);
      line(Math.abs(c1[0] - c0[0]) < 1e-6, 'let go at the edge: no re-fit, the zoom stays'); } else line(false, 'a picked wall has a middle handle');
    await h.ev(() => { __t.sel = null; __t.act('fit'); }); await h.wait(500);
    const numAt = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(), n = document.querySelector('#nums .num.chain'); const q = n.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); z0 = await s(); await spread(numAt, [numAt[0] + 40, numAt[1] + 120]); line(await s() > z0 * 1.1, `pinch that starts on a number zooms (${z0.toFixed(2)} → ${(await s()).toFixed(2)})`);
    await h.ev(() => __t.act('fit')); await h.wait(500); await pick(h, 'w', 'r.w[2].id'); await h.wait(100); const hp = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(), k = __t.pads.find(p => p.t === 'w'); return [k.x + b.x, k.y + b.y]; }); z0 = await s(); await spread(hp, [hp[0] + 30, hp[1] - 140]); line(await s() > z0 * 1.1, `with a wall picked, pinch that starts on its handle zooms (${z0.toFixed(2)} → ${(await s()).toFixed(2)})`);
    await h.ev(() => __t.act('fit')); await h.wait(500); const wm = await mid('w', 0); z0 = await s(); await spread([wm[0], wm[1] + 2], [wm[0] + 30, wm[1] + 160]); line(await s() > z0 * 1.1, `pinch that starts on a wall zooms (${z0.toFixed(2)} → ${(await s()).toFixed(2)})`);
    await h.ev(() => { __t.act('fit'); }); await h.wait(500); await pick(h, 'c', 'r.p[0].id'); await h.wait(100); const cp = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(), k = __t.pads[0]; return [k.x + b.x, k.y + b.y]; }); z0 = await s();
    await h.T('touchStart', [cp]); await h.wait(40); for (let i = 1; i <= 5; i++) { await h.T('touchMove', [[cp[0] + 3 * i, cp[1] + 3 * i]]); await h.wait(20); } const second = [cp[0] + 60, cp[1] + 150]; await h.T('touchStart', [[cp[0] + 15, cp[1] + 15], second]); await h.wait(40); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[cp[0] + 15 - 5 * i, cp[1] + 15 - 6 * i], [second[0] + 5 * i, second[1] + 6 * i]]); await h.wait(18); } await h.T('touchEnd', []); await h.wait(200);
    line(await s() > z0 * 1.1, `a second finger during a drag turns it into a pinch that zooms (${z0.toFixed(2)} → ${(await s()).toFixed(2)})`);
    await h.ev(() => { __t.sel = null; __t.act('fit'); }); await h.wait(500); const c2 = await cam(); const blank = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x + 30, b.y + 30]; }); await h.drag([blank, [blank[0] + 60, blank[1] + 40]], { step: 6 }); await h.wait(200); const c3 = await cam();
    line(Math.abs(c3[0] - c2[0]) < 1e-6 && Math.hypot(c3[1] - c2[1], c3[2] - c2[2]) > 20, `one finger on empty canvas pans without zooming (moved ${Math.hypot(c3[1] - c2[1], c3[2] - c2[2]).toFixed(0)} px)`);
    await h.ev(() => __t.act('large')); await h.wait(700); const z3 = await h.ev(() => __t.hold3.zoom); await spread([o[0] + 170, o[1] + 260], [o[0] + 230, o[1] + 260]); line(await h.ev(() => __t.hold3.zoom) > z3 * 1.1, '3D: pinch zooms');
    const z4 = await h.ev(() => __t.hold3.zoom); await h.drag([[o[0] + 200, o[1] + 260], [o[0] + 260, o[1] + 260]], { step: 6 }); await h.wait(200); line(Math.abs(await h.ev(() => __t.hold3.zoom) - z4) < 1e-6, '3D: one finger turns, never zooms');
    line(!h.errors.length, `zoom: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

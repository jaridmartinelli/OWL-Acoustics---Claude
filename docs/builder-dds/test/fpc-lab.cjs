// U-45 (owner, 2026-12-27, with six Floor Plan Creator screenshots: "I want you to change our app to this functionality").
// Checks the Floor Plan Creator style with real touch events on 414 x 810 and 360 x 780 pages. Fails (exit 1) when any check fails.
//   A. nothing picked: no handles; chained lines outside every side (thickness | inside length | thickness); the area in the room
//   B. a tapped corner: one 4-way handle on the inside corner
//   C. a tapped wall: 4-way handles on both ends, a 2-way handle across the wall at its middle, its length shown large
//   D. the room's middle tapped: 4-way handles on every corner, 2-way handles on wall middles, a turning handle tied to the middle
//   E. a corner handle dragged: the corner goes any way, angles show, the chained lines split, a dashed line runs along the walls, the area changes live
//   F. a wall's middle handle: the wall slides and the room stays square
//   G. the turning handle: the room turns, catching every 15 degrees
//   H. a drag on empty canvas moves the view and nothing else
//   I. the thickness typed on its chained number
//   J. 3D: one finger turns, two fingers move and pinch
//   K. every number stays on the canvas and off the handles in every state above; no script errors
//   L. Settings > Earlier style brings back the old corner dots
const { open, chromium, load, SQ, at, on, st, keys } = require('./lab-kit.cjs');
const S0 = 'P.shape("square", 180, 144)';
const look = h => h.ev(() => {
  const b = document.querySelector('#stage').getBoundingClientRect(), r = __t.room();
  const nums = [...document.querySelectorAll('#nums .num')].filter(n => !n.classList.contains('gone')).map(n => { const q = n.getBoundingClientRect(); const m = /rotate\(([-\d.]+)deg\)/.exec(n.style.transform || ''); return { key: n.dataset.num, cls: n.className, t: n.textContent, box: [q.left - b.left, q.top - b.top, q.right - b.left, q.bottom - b.top], rot: m ? +m[1] : 0, w: n.offsetWidth, h: n.offsetHeight }; });
  return { W: b.width, H: b.height, sel: __t.sel && __t.sel.t, style: __t.S.style, nums, pads: __t.pads.map(k => ({ t: k.t, id: k.id, m: k.m, x: k.x, y: k.y, box: k.box, free: !!k.free, tie: !!k.tie })), lines: __t.lines.map(e => ({ key: e.key, text: e.text, cls: e.cls, field: e.field, side: e.side })), ink: { align: __t.fpcInk.align.length, chain: __t.fpcInk.chain.length, par: __t.fpcInk.par.length }, cam: { ox: __t.cam.ox, oy: __t.cam.oy, s: __t.cam.s }, room: JSON.parse(JSON.stringify(r)), angs: r.p.map((p, i) => +__t.P.angle(r, i).toFixed(2)), area: __t.P.area ? __t.P.area(r) : null, drag: __t.drag && __t.drag.k, mode: __t.mode, th: r.th };
});
const ov = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
/* a turned number is a turned box: two numbers, or a number and a handle, clash only where the turned boxes really cross by more than 2.5 px */
const obb = n => { const a = (n.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), cx = (n.box[0] + n.box[2]) / 2, cy = (n.box[1] + n.box[3]) / 2, hw = (n.w || n.box[2] - n.box[0]) / 2, hh = (n.h || n.box[3] - n.box[1]) / 2, P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]); P.ax = [[c, s], [-s, c]]; return P; };
const rect = b => { const P = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; P.ax = [[1, 0], [0, 1]]; return P; };
const depth = (A, B) => { let m = 1e9; for (const ax of [...A.ax, ...B.ax]) { const pa = A.map(p => p[0] * ax[0] + p[1] * ax[1]), pb = B.map(p => p[0] * ax[0] + p[1] * ax[1]), o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)); if (o < m) m = o; } return m; };
const shoelace = p => Math.abs(p.reduce((s, q, i) => { const o = p[(i + 1) % p.length]; return s + q.x * o.y - o.x * q.y; }, 0) / 2);
(async () => {
  const browser = await chromium.launch(); let bad = 0; const line = (ok, t) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const tidy = (v, where) => {   // K: on the canvas, off the handles, not on each other
    const off = v.nums.filter(n => n.box[0] < -1 || n.box[1] < -1 || n.box[2] > v.W + 1 || n.box[3] > v.H + 1), onPad = v.nums.filter(n => v.pads.some(k => depth(obb(n), rect(k.box)) > 2.5)), over = [];
    for (let i = 0; i < v.nums.length; i++) for (let j = i + 1; j < v.nums.length; j++) if (depth(obb(v.nums[i]), obb(v.nums[j])) > 2.5) over.push(v.nums[i].t + '/' + v.nums[j].t + ' ' + JSON.stringify([v.nums[i].box.map(Math.round), v.nums[i].cls, v.nums[j].box.map(Math.round), v.nums[j].cls]));
    line(!off.length, `${where}: no number leaves the canvas (${off.map(n => n.t).join(', ') || 'none'})`); line(!onPad.length, `${where}: no number covers a handle (${onPad.map(n => n.t + ' ' + JSON.stringify(n.box.map(Math.round)) + ' pads ' + JSON.stringify(v.pads.map(k => k.box.map(Math.round)))).join(', ') || 'none'})`); line(!over.length, `${where}: numbers clear of each other (${over.join(', ') || 'none'})`);
  };
  for (const size of [[414, 810], [360, 780]]) {
    const tag = size.join('x'), h = await open('room-lab-e', size, { browser, calm: true, style: 'fpc' }); await load(h, S0, { set: false }); await h.wait(120);
    let v = await look(h); line(v.style === 'fpc', `${tag}: the lab opens in the Floor Plan Creator style`);
    /* A */
    line(v.pads.length === 0, `${tag} A: nothing picked, no handles (${v.pads.length})`);
    const chain = sd => v.lines.filter(e => e.side === sd);
    for (const sd of ['T', 'B', 'L', 'R']) { const c = chain(sd); line(c.length === 3 && c[0].field && c[0].field.k === 'th' && c[1].field && c[1].field.k === 'len' && c[2].field && c[2].field.k === 'th', `${tag} A: ${sd} side chained line reads thickness | inside length | thickness (${c.map(e => e.text).join(' | ')})`); }
    line(v.lines.some(e => e.key === 'area'), `${tag} A: the area stands in the room`); line(v.ink.chain === 4, `${tag} A: four chained lines drawn (${v.ink.chain})`); tidy(v, `${tag} A`);
    /* B */
    const c1 = await at(h, 1); await h.tapAt(...c1); await h.wait(120); v = await look(h);
    const b0 = await h.ev(() => document.querySelector('#stage').getBoundingClientRect().toJSON()), near = (k, p) => Math.hypot(k.x + b0.x - p[0], k.y + b0.y - p[1]);
    line(v.sel === 'c' && v.pads.length === 1 && v.pads[0].m === null && near(v.pads[0], c1) < 2, `${tag} B: a tapped corner gets one 4-way handle on the inside corner (${v.sel}, ${v.pads.length} handles)`); tidy(v, `${tag} B`);
    /* C */
    await h.tapAt(...await on(h, 1, null, -2)); await h.wait(120); v = await look(h); const w1 = v.room.w[1].id;
    const ends = v.pads.filter(k => k.m === null), mids = v.pads.filter(k => typeof k.m === 'number');
    line(v.sel === 'w' && ends.length === 2 && mids.length === 1, `${tag} C: a tapped wall gets 4-way handles on both ends and one 2-way handle (${ends.length} + ${mids.length})`);
    line(mids.length === 1 && Math.abs(Math.cos(mids[0].m)) > .99, `${tag} C: the right wall's middle handle moves across the wall, left and right`);
    line(v.nums.some(n => n.key === 'len:' + w1 && /wlen/.test(n.cls)), `${tag} C: the picked wall's length is shown large`); tidy(v, `${tag} C`);
    /* C2 (JM): the picked wall tapped again opens its length to type (U-29 kept); 13 ft typed */
    await h.tapAt(...await on(h, 1, null, -2)); await h.wait(150); const tk = await h.ev(() => __t.typing && __t.typing.key); if (tk === 'len:' + w1) { await keys(h, '13ftOK'); await h.wait(200); }
    v = await look(h); const L1 = Math.hypot(v.room.p[2].x - v.room.p[1].x, v.room.p[2].y - v.room.p[1].y); line(tk === 'len:' + w1 && Math.abs(L1 - 156) < .01, `${tag} C2: the picked wall tapped again types its length (${tk}, now ${L1.toFixed(2)} in)`);
    await h.ev(() => { __t.act('undo'); __t.sel = null; }); await h.wait(100);
    /* D */
    const midOf = () => h.ev(() => { const r = __t.room(), b = document.querySelector('#stage').getBoundingClientRect(), x = r.p.reduce((s, q) => s + q.x, 0) / r.p.length, y = r.p.reduce((s, q) => s + q.y, 0) / r.p.length; return [__t.X(x) + b.x + 10, __t.Y(y) + b.y + 12]; });
    let mid = await midOf(); await h.tapAt(...mid); await h.wait(120); v = await look(h);
    const rot = v.pads.find(k => k.t === 'rot'), cs = v.pads.filter(k => k.t === 'c'), ws = v.pads.filter(k => k.t === 'w');
    line(v.sel === 'r' && cs.length === 4 && ws.length === 4 && !!rot && rot.tie, `${tag} D: the room's middle tapped: ${cs.length} corner, ${ws.length} wall and ${rot ? 1 : 0} turning handles`);
    line(cs.every(k => k.m === null && k.free) && ws.every(k => typeof k.m === 'number'), `${tag} D: corner handles go any way, wall handles go across`); tidy(v, `${tag} D`);
    /* D2 (JM): a drag on a handle that the phone cancels changes nothing */
    { const keepP = JSON.stringify(v.room.p), kc = cs[0]; await h.T('touchStart', [[kc.x + b0.x, kc.y + b0.y]]); await h.wait(30); for (let i = 1; i <= 6; i++) { await h.T('touchMove', [[kc.x + b0.x + 5 * i, kc.y + b0.y + 4 * i]]); await h.wait(18); } await h.T('touchCancel', []); await h.wait(150); const vc = await look(h); line(JSON.stringify(vc.room.p) === keepP && !vc.drag, `${tag} D2: a cancelled drag leaves the room as it was`); }
    /* E: drag the corner 1 handle of the picked room */
    const before = v, area0 = shoelace(v.room.p), k1 = cs.find(k => k.id === v.room.p[1].id), from = [k1.x + b0.x, k1.y + b0.y], to = [from[0] + 34, from[1] + 46];
    await h.T('touchStart', [from]); await h.wait(40); for (let i = 1; i <= 14; i++) { await h.T('touchMove', [[from[0] + (to[0] - from[0]) * i / 14, from[1] + (to[1] - from[1]) * i / 14]]); await h.wait(18); }
    v = await look(h); const mv = v;
    line(v.drag === 'corner' && v.ink.align === 2, `${tag} E: while a corner moves, dashed lines run along both of its walls (${v.ink.align})`);
    line(v.lines.some(e => /^ang:/.test(e.key) && e.text !== '90°'), `${tag} E: the angles that are not square show while it moves`);
    line(Math.abs(shoelace(v.room.p) - area0) > 1, `${tag} E: the area changes while it moves`);
    tidy(v, `${tag} E (moving)`);
    await h.T('touchEnd', []); await h.wait(150); v = await look(h);
    const p1 = v.room.p[1], q1 = before.room.p[1];
    line(Math.abs(p1.x - q1.x) > 3 && Math.abs(p1.y - q1.y) > 3, `${tag} E: the corner went both ways (${(p1.x - q1.x).toFixed(1)}, ${(p1.y - q1.y).toFixed(1)} in)`);
    line(v.angs.some(a => Math.abs(a - 90) > .5), `${tag} E: the room is no longer square (${v.angs.join(', ')})`);
    line(['T', 'B', 'L', 'R'].some(sd => v.lines.filter(e => e.side === sd).length > 3), `${tag} E: a chained line splits where the moved corner stands`);
    line(v.ink.par >= 1, `${tag} E: a slanted wall shows its own length on a line beside it (${v.ink.par})`);
    line(v.sel === 'r', `${tag} E: the room stays picked after the drag (${v.sel})`); tidy(v, `${tag} E (after)`);
    await h.ev(() => __t.act('undo')); await h.wait(600);
    /* F */
    mid = await midOf(); await h.tapAt(...mid); await h.wait(100); v = await look(h); const fsel = v.sel, fpads = v.pads.length, wr = v.pads.find(k => k.t === 'w' && k.id === v.room.w[1].id), len0 = v.room.p[1].x - v.room.p[0].x;
    if (wr) { await h.drag([[wr.x + b0.x, wr.y + b0.y], [wr.x + b0.x + 30, wr.y + b0.y + 6]], { step: 5 }); await h.wait(150); }
    v = await look(h); line(!!wr && v.room.p[1].x - v.room.p[0].x > len0 + 5 && v.angs.every(a => Math.abs(a - 90) < .01), `${tag} F: the middle handle slides the wall out and the room stays square (${len0.toFixed(1)} to ${(v.room.p[1].x - v.room.p[0].x).toFixed(1)} in; picked ${fsel}, handle ${JSON.stringify(wr && [Math.round(wr.x), Math.round(wr.y)])}, tap ${JSON.stringify(mid.map(Math.round))}, stage ${JSON.stringify([Math.round(b0.x), Math.round(b0.y)])}, pads ${fpads})`);
    await h.ev(() => __t.act('undo')); await h.wait(600);
    /* G */
    mid = await midOf(); await h.tapAt(...mid); await h.wait(100); v = await look(h); const rp = v.pads.find(k => k.t === 'rot');
    if (rp) { const C = [rp.x + b0.x, rp.y + b0.y], cx = (await h.ev(() => { const r = __t.room(), b = document.querySelector('#stage').getBoundingClientRect(), x = r.p.reduce((s, q) => s + q.x, 0) / 4, y = r.p.reduce((s, q) => s + q.y, 0) / 4; return [__t.X(x) + b.x, __t.Y(y) + b.y]; })), R = Math.hypot(C[0] - cx[0], C[1] - cx[1]), a0 = Math.atan2(C[1] - cx[1], C[0] - cx[0]), pts = []; for (let i = 0; i <= 12; i++) { const a = a0 - i / 12 * (31 * Math.PI / 180); pts.push([cx[0] + Math.cos(a) * R, cx[1] + Math.sin(a) * R]); } await h.drag(pts, { step: 6 }); await h.wait(150); }
    v = await look(h); const ang = Math.atan2(v.room.p[1].y - v.room.p[0].y, v.room.p[1].x - v.room.p[0].x) * 180 / Math.PI, m15 = ((ang % 15) + 15) % 15;
    line(!!rp && Math.abs(ang) > 5 && (m15 < .05 || m15 > 14.95), `${tag} G: the turning handle turns the room and catches at 15 degrees (${ang.toFixed(2)}°)`);
    await h.ev(() => __t.act('undo')); await h.wait(100);
    /* H: an empty spot, away from every number and the room */
    const spot = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(), A = __t.free(), N = [...document.querySelectorAll('#nums .num')].map(n => n.getBoundingClientRect()), far = (x, y) => N.every(q => x < q.left - b.left - 30 || x > q.right - b.left + 30 || y < q.top - b.top - 30 || y > q.bottom - b.top + 30); for (const [x, y] of [[A.x0 + 24, A.y0 + 16], [A.x1 - 90, A.y0 + 16], [A.x0 + 24, A.y1 - 30], [A.x1 - 90, A.y1 - 30], [A.x0 + 24, (A.y0 + A.y1) / 2]]) if (far(x, y) && far(x + 60, y + 20)) return [x, y]; return [A.x0 + 24, A.y0 + 16]; });
    await h.tapAt(b0.x + spot[0], b0.y + spot[1]); await h.wait(100); const pre = await look(h);
    let dragK = null; await h.T('touchStart', [[b0.x + spot[0], b0.y + spot[1]]]); await h.wait(30); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[b0.x + spot[0] + 6 * i, b0.y + spot[1] + 2 * i]]); await h.wait(18); if (i === 5) dragK = await h.ev(() => __t.drag && __t.drag.k); } await h.T('touchEnd', []); await h.wait(120); v = await look(h);
    line(pre.sel === null && Math.abs(v.cam.ox - pre.cam.ox - 60) < 8 && JSON.stringify(v.room.p) === JSON.stringify(pre.room.p), `${tag} H: a drag on empty canvas moves the view by ${(v.cam.ox - pre.cam.ox).toFixed(0)} px and nothing else (picked before: ${pre.sel}, drag ${JSON.stringify(dragK)}, room same: ${JSON.stringify(v.room.p) === JSON.stringify(pre.room.p)})`);
    await h.ev(() => __t.act('fit')); await h.wait(300);
    /* I */
    /* U-52: a number on the plan no longer opens typing; a picked wall's box has Thickness */
    await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); }); await h.wait(120); const chip = await h.ev(() => [...document.querySelectorAll('#edit .chip')].findIndex(b => b.textContent === 'Thickness'));
    if (chip >= 0) { await h.tap(`#edit [data-act="efield:${chip}"]`); await h.wait(60); await h.tap('#edit [data-act="ebox:in"]'); await h.wait(80); }
    let ty = await h.ev(() => __t.typing && __t.typing.f.k); if (ty === 'th') { await keys(h, '6OK'); await h.wait(150); } await h.ev(() => { __t.sel = null; __t.refresh(); }); await h.wait(120);
    v = await look(h); line(ty === 'th' && v.th === 6 && v.lines.filter(e => e.field && e.field.k === 'th').length === 8, `${tag} I: the thickness is typed in the picked wall's box (${ty}, ${v.th} in) and all eight thickness numbers follow`);
    /* J */
    await h.ev(() => __t.act('large')); await h.wait(800); const m0 = await h.ev(() => ({ phi: __t.hold3.phi, dx: __t.hold3.dx, dy: __t.hold3.dy, z: __t.hold3.zoom, mode: __t.mode }));
    await h.drag([[b0.x + 200, b0.y + 300], [b0.x + 260, b0.y + 300]], { step: 6 }); await h.wait(200); const m1 = await h.ev(() => ({ phi: __t.hold3.phi }));
    await h.T('touchStart', [[b0.x + 150, b0.y + 300], [b0.x + 250, b0.y + 300]]); await h.wait(40); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[b0.x + 150 + 5 * i, b0.y + 300 + 4 * i], [b0.x + 250 + 5 * i, b0.y + 300 + 4 * i]]); await h.wait(18); } await h.T('touchEnd', []); await h.wait(150);
    const m2 = await h.ev(() => ({ dx: __t.hold3.dx, dy: __t.hold3.dy }));
    await h.T('touchStart', [[b0.x + 150, b0.y + 300], [b0.x + 250, b0.y + 300]]); await h.wait(40); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[b0.x + 150 - 4 * i, b0.y + 300], [b0.x + 250 + 4 * i, b0.y + 300]]); await h.wait(18); } await h.T('touchEnd', []); await h.wait(150);
    const m3 = await h.ev(() => ({ z: __t.hold3.zoom }));
    line(m0.mode === 'model' && Math.abs(m1.phi - m0.phi) > .1, `${tag} J: in 3D one finger turns the room`);
    line(Math.hypot(m2.dx - m0.dx, m2.dy - m0.dy) > 3, `${tag} J: in 3D two fingers move the view (${(m2.dx - m0.dx).toFixed(1)}, ${(m2.dy - m0.dy).toFixed(1)} in)`);
    line(m3.z > m0.z * 1.2, `${tag} J: in 3D two fingers apart zoom in (${m0.z.toFixed(2)} to ${m3.z.toFixed(2)})`);
    await h.ev(() => __t.act('plan')); await h.wait(700); v = await look(h); line(v.mode === 'plan' && v.style === 'fpc', `${tag} J: back to the plan in the same style`);
    /* M: what the owner relies on still works in this style: Add point (Split before U-62), Slant, whole-foot snap, 90° snap */
    await load(h, S0, { set: false }); await h.wait(200);
    { await h.tapAt(...await on(h, 0, null, -2)); await h.wait(150); const has = await h.ev(() => !!document.querySelector('[data-act="ptadd"]')), n0 = (await look(h)).room.w.length; if (has) { await h.tap('[data-act="ptadd"]'); await h.wait(200); } const n1 = (await look(h)).room.w.length; line(has && n1 > n0, `${tag} M: Add point on a picked wall (${n0} to ${n1} walls)`); await h.ev(() => { __t.act('undo'); __t.sel = null; }); await h.wait(300); }
    { await h.tapAt(...await at(h, 1)); await h.wait(150); const has = await h.ev(() => !!document.querySelector('[data-act="cut"]')), n0 = (await look(h)).room.w.length; if (has) { await h.tap('[data-act="cut"]'); await h.wait(200); } const n1 = (await look(h)).room.w.length; line(has && n1 > n0, `${tag} M: Slant on a picked corner (${n0} to ${n1} walls)`); await h.ev(() => { __t.act('undo'); __t.sel = null; }); await h.wait(300); }
    { await h.tapAt(...await on(h, 1, null, -2)); await h.wait(150); let vv = await look(h); const pm = vv.pads.find(k => typeof k.m === 'number'); const ks = await h.ev(() => __t.cam.s), dx = (228 - 180 + 1) * ks; if (pm) await h.drag([[pm.x + b0.x, pm.y + b0.y], [pm.x + b0.x + dx * .55, pm.y + b0.y], [pm.x + b0.x + dx, pm.y + b0.y]], { step: 3, hold: 60 });   /* U-49: a finger that stops just past 19′ is caught by it (1½″ until U-61 made every catch lighter; now 1″, about 1.4 px) */ await h.wait(200); vv = await look(h); const L0 = vv.room.p[1].x - vv.room.p[0].x; line(!!pm && L0 !== 180 && Math.abs(L0 / 12 - Math.round(L0 / 12)) < 1e-6, `${tag} M: a wall slid by its handle to 1″ past a foot lands on the foot (${L0} in)`); await h.ev(() => { __t.act('undo'); __t.sel = null; }); await h.wait(300); }
    { await h.tapAt(...await at(h, 1)); await h.wait(150); let vv = await look(h); const pc = vv.pads[0]; if (pc) { const A = [pc.x + b0.x, pc.y + b0.y], B = [A[0] + 64, A[1] - 40]; await h.drag([A, B], { step: 3 }); await h.wait(200); const mid1 = await look(h), bent = Math.abs(mid1.angs[1] - 90) > 2, q = mid1.pads[0]; const C = [q.x + b0.x, q.y + b0.y]; await h.drag([C, [C[0] - 40, C[1] + 25], [C[0] - 63, C[1] + 39]], { step: 2, hold: 60 });   /* back to about 1½ px from square (U-61: the catch is 4 px now) */ await h.wait(200); vv = await look(h); line(bent && Math.abs(vv.angs[1] - 90) < .01, `${tag} M: a corner handle pulled back near square catches 90° (bent ${mid1.angs[1]}°, back to ${vv.angs[1]}°)`); } else line(false, `${tag} M: corner handle for the 90° check`); await h.ev(() => { __t.act('undo'); __t.act('undo'); __t.sel = null; }); await h.wait(300); }
    /* L */
    await h.ev(() => { __t.act('style:paper'); __t.act('x'); }); await h.wait(200); v = await look(h);
    line(v.style === 'paper' && v.pads.length > 0 && v.pads.every(k => k.t === 'c'), `${tag} L: Earlier style brings back the corner dots (${v.pads.length})`);
    await h.ev(() => { __t.act('style:fpc'); __t.act('x'); }); await h.wait(200); v = await look(h); line(v.style === 'fpc' && v.pads.length === 0, `${tag} L: and Floor Plan Creator style puts them away again`);
    line(!h.errors.length, `${tag}: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`);
    await h.ctx.close();
  }
  /* first visit in the Floor Plan Creator style: the sizes still to type carry their ? on the chained lines */
  { const h = await open('room-lab-e', [414, 810], { browser, calm: true, style: 'fpc' }); await h.ev(() => localStorage.clear()); await h.p.reload(); await h.wait(500); const v = await look(h);
    line(v.style === 'fpc' && v.nums.some(n => /ask/.test(n.cls)) && !v.nums.some(n => /\?/.test(n.t)), `first visit: Floor Plan Creator style, sizes still to type carry no ? (U-66, owner: "5. Remove") (${v.nums.filter(n => /ask/.test(n.cls)).length})`); tidy(v, 'first visit'); line(!h.errors.length, `first visit: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close(); }
  /* A and E on other rooms: L, U, T and a slanted one */
  for (const [name, code] of [['L', 'P.shape("l")'], ['U', 'P.shape("u")'], ['T', 'P.shape("t")']]) {
    const h = await open('room-lab-e', [414, 810], { browser, calm: true, style: 'fpc' }); await load(h, code, { set: false }); await h.wait(120); const v = await look(h);
    const sides = ['T', 'B', 'L', 'R'].map(sd => v.lines.filter(e => e.side === sd).length);
    line(v.pads.length === 0 && sides.every(n => n >= 3), `${name} room: no handles at rest; every side has a chained line (${sides.join('/')})`);
    tidy(v, `${name} room at rest`); line(!h.errors.length, `${name} room: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
  }
  /* Blueprint (owner, 2026-12-27, with a picture of layout 1: "I want you to use this layout"): one navy ink, numbers sit on the line, short pieces faint,
     dots at the breaks, arcs on angles, thin ring handles. On the owner's busy slanted room and on random rooms: nothing off the canvas, nothing on a handle,
     no number on another, and nothing dropped (every wall's length, every angle that isn't square, the thickness, the area). */
  {
    const info = async (h, v, where) => {
      const x = await h.ev(() => { const r = __t.room(), W = __t.P.walls(r), A = r.p.map((p, i) => __t.P.angle(r, i)); return { walls: W.filter(w => w.len > .05).map(w => w.id), odd: r.p.map((p, i) => [p.id, A[i]]).filter(([, d]) => Math.abs(d - 90) > .05 && Math.abs(d - 270) > .05 && Math.abs(d - 180) > .05).map(([id]) => id), dots: __t.fpcInk.dot.length, arcs: __t.fpcInk.arc.length, color: (() => { const d = document.createElement('i'); d.style.color = 'var(--chain)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })() }; });
      const keys = new Set(v.lines.map(e => e.key)), miss = [...x.walls.filter(id => !keys.has('len:' + id)).map(id => 'wall ' + id), ...x.odd.filter(id => !keys.has('ang:' + id)).map(id => 'angle ' + id)];
      if (!v.lines.some(e => e.field && e.field.k === 'th')) miss.push('thickness'); if (!keys.has('area') && !v.drag) miss.push('area');
      const lone = await h.ev(() => __t.sel && __t.sel.t === 'w' ? __t.sel.id : null);   /* U-52 (owner: "all measurements except the editable number will hide"): a picked wall shows its number alone */
      if (lone) line(v.lines.filter(e => !/^note:/.test(e.key)).length === 1 && keys.has('len:' + lone) && x.dots === 2 && !x.arcs, `${where}: only the picked wall's number shows, on its own line (${[...keys].join(', ')})`);
      else line(!miss.length, `${where}: nothing dropped (${miss.join(', ') || 'all walls, angles, thickness and area shown'})`);
      if (!lone) line(x.dots >= 8 && x.arcs >= x.odd.length, `${where}: dots at the breaks and arcs on the angles (${x.dots} dots, ${x.arcs} arcs for ${x.odd.length} angles)`);
      return x;
    };
    const busy = 'P.make([[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]])';
    for (const size of [[414, 810], [360, 780]]) {
      const tag = 'Blueprint ' + size.join('x'), h = await open('room-lab-e', size, { browser, calm: true, style: 'fpc' });
      for (const th of [4.5, 14.5]) {
        await load(h, busy, { set: false }); await h.ev(t => { const r = __t.room(); r.th = t; __t.put(r); }, th); await h.wait(150);
        let v = await look(h), w = `${tag} busy slanted room, walls ${th}″`; const top = v.lines.filter(e => e.side === 'T').length;
        line(top >= 4, `${w}: the top line carries ${top} numbers (owner's busy case)`); tidy(v, w + ' at rest'); const x = await info(h, v, w + ' at rest');
        if (th === 4.5) line(/rgb\(42, 77, 143\)|rgb\(143, 176, 238\)/.test(x.color), `${w}: lines and numbers in Blueprint navy (${x.color})`);
        const ids = await h.ev(() => { const r = __t.room(); return { w: r.w.map(k => k.id), c: r.p.map(k => k.id) }; });
        for (const [t, list] of [['w', ids.w], ['c', ids.c], ['r', ['room']]]) for (const id of list) { await h.ev(([t, id]) => { __t.sel = { t, id }; __t.refresh(); }, [t, id]); await h.wait(60); v = await look(h); const ww = `${w}, ${t === 'w' ? 'wall' : t === 'c' ? 'corner' : 'room'} picked`; tidy(v, ww); await info(h, v, ww); }
        await h.ev(() => { __t.sel = null; __t.refresh(); });
      }
      line(!h.errors.length, `${tag}: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
    }
    /* random rooms: four to six corners pushed about, each checked at rest, with a wall picked and with the room picked */
    const h = await open('room-lab-e', [390, 780], { browser, calm: true, style: 'fpc' }); let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; let tried = 0, rooms = 0;
    while (rooms < 30 && tried < 400) {
      tried++; const n = 4 + Math.floor(rnd() * 3), R0 = 70 + rnd() * 40, pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + (rnd() - .5) * .5, rr = R0 * (.75 + rnd() * .4); pts.push([Math.round((90 + Math.cos(a) * rr) * 2) / 2, Math.round((80 + Math.sin(a) * rr) * 2) / 2]); }
      const ok = await h.ev(p => { const r = __t.P.make(p); return !__t.P.check(r) && r.p.every((q, i) => { const d = __t.P.angle(r, i); return d > 35 && d < 300; }) && __t.P.walls(r).every(w => w.len > 30); }, pts); if (!ok) continue; rooms++;
      await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.wait(80); const W = await h.ev(() => __t.room().w.map(k => k.id));
      for (const [t, id] of [[null, null], ['w', W[rooms % W.length]], ['r', 'room']]) { await h.ev(([t, id]) => { __t.sel = t ? { t, id } : null; __t.refresh(); }, [t, id]); await h.wait(50); const v = await look(h), ww = `random room ${rooms} (${pts.length} corners)${t ? ', ' + (t === 'w' ? 'wall' : 'room') + ' picked' : ''}`; tidy(v, ww); await info(h, v, ww); }
    }
    line(rooms >= 30, `Blueprint: ${rooms} random rooms checked`); line(!h.errors.length, `random rooms: no script errors${h.errors.length ? ' (' + h.errors[0] + ')' : ''}`); await h.ctx.close();
  }
  await browser.close(); console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
})();

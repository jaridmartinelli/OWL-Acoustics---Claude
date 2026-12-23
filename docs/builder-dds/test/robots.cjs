// Four robots, one per design. Each builds the room of the notes with real touches, the way the design wants it, inside the test page.
// robots[page](h, goal, opt) leaves the room finished, but does not press Done.
const C = require('../src/core.js'); const near = (a, b, t = .3) => Math.abs(a - b) <= t;
const dirs = r => C.walls(r).map(w => Math.round(w.ux) + ',' + Math.round(w.uy)), side = w => w.ux > .5 ? 'top' : w.ux < -.5 ? 'bottom' : w.uy > .5 ? 'right' : 'left';
// which wall of the notes is wall i of the room so far? -1: the shapes are not the same yet
function match(room, goal) { const a = dirs(room), b = dirs(goal), n = a.length; if (n !== b.length) return null; for (let s = 0; s < n; s++) if (a.every((d, i) => d === b[(i + s) % n])) return a.map((_, i) => (i + s) % n); return null; }
const len = (room, goal, id) => { const m = match(room, goal), i = room.w.findIndex(w => w.id === id); if (!m) throw Error('the shape is not the one in the notes'); return C.walls(goal)[m[i]].len; };
const lists = goal => goal.o.map(o => { const w = C.wall(goal, o.wall), g = C.gaps(goal, w, o); return { kind: o.kind, on: side(w), width: o.width, left: g.left, right: g.right }; });
const room = h => h.inside(() => __t.S.room), metric = h => h.inside(() => __t.S.metric);
// what a person types: feet and inches, or metres with a point
const typedFt = v => { const p = C.parts(v); return [p.ft, p.inch, p.q]; }, typedM = v => (Math.round(v * 2.54) / 100).toFixed(2).split('');
const step = async (n, f) => { for (let k = 0; k < n; k++) if (await f(k) === false) return k; throw Error('no end after ' + n + ' steps'); };

/* A: draw the shape in one stroke (a plain room starts from the box), then type the sizes that are asked for */
async function draw(h, goal, o = {}) {
  const keys = async v => { const m = await metric(h), k = m ? typedM(v) : (([f, i, q]) => [...(f || !i ? String(f) : ''), ...(i || q ? (f ? String(i) : ['0', ...String(i)]) : ''), ...(q ? ['q' + q] : [])])(typedFt(v)); for (const c of k) { await h.in(`[data-key="${c}"]`); if (process.env.SHOW) console.log('key', c, JSON.stringify(await h.inside(() => __t.pad && [__t.pad.ft, __t.pad.in, __t.pad.on, __t.pad.bad]))); } };
  if (!(await room(h))) {
    if (goal.v.length === 4 && !o.stroke) { await h.in('#boxed'); await h.wait(420); }
    else { const b = C.box(goal), [w, hh] = await h.inside(() => [innerWidth, innerHeight]), x0 = w > 700 ? 90 : 62, y0 = hh > 520 ? 150 : 84, s = Math.min((w - x0 - 74) / (b.x1 - b.x0), (hh - y0 - (hh > 520 ? 190 : 100)) / (b.y1 - b.y0)), p = C.outline(goal).map(v => [x0 + (v.x - b.x0) * s, y0 + (v.y - b.y0) * s]); await h.dragIn([...p, [p[0][0] + 2, p[0][1] + 3]], { ms: 3, wobble: o.wobble ?? 1.5, mid: o.mid }); await h.wait(460); }
  }
  if (!o.noSizes) {
    if (await h.inside(() => __t.C.todo(__t.S.room).length > 0 && !__t.pad)) { await h.in('.pill.guess'); await h.wait(320); }
    await step(12, async () => { const pad = await h.inside(() => __t.pad && { id: __t.pad.id, o: __t.pad.o }); if (!pad || pad.o) return false; await keys(len(await room(h), goal, pad.id)); await h.in('[data-key="set"]'); await h.wait(330); });
  }
  if (o.sizesOnly) return;
  for (const q of lists(goal)) {
    await h.in(`[data-tool="${q.kind}"]`); await h.wait(330); const at = await h.inside(([k, on]) => { const r = __t.S.room, o = r.o[r.o.length - 1], ws = __t.C.walls(r), w = __t.C.wall(r, o.wall), far = ws.filter(w => ({ top: w.ux > .5, bottom: w.ux < -.5, right: w.uy > .5, left: w.uy < -.5 })[on]).sort((a, b) => b.len - a.len)[0], P = (w, u, d) => { const p = __t.C.along(w, u); return [(p.x) * __t.cam.s + __t.cam.x + w.nx * d, p.y * __t.cam.s + __t.cam.y + w.ny * d]; }; return { same: w.id === far.id, a: P(w, o.pos + o.width / 2, 6), b: P(far, far.len / 2, 8) }; }, [q.kind, q.on]);
    if (!at.same) { await h.dragIn([at.a, [(at.a[0] + at.b[0]) / 2 + 14, (at.a[1] + at.b[1]) / 2], at.b], { ms: 2 }); await h.wait(330); } if (o.noSizes) { await h.in('[data-do="ok"]'); await h.wait(250); continue; }
    await h.in('.pill.gapnum'); await h.wait(320); const f = await h.inside(() => __t.pad && __t.pad.f); if (f !== 'left' && f !== 'right') throw Error('gap number: ' + f); await keys(q[f]); if (process.env.SHOW) { console.log(f, q[f], JSON.stringify(await h.inside(() => __t.pad)), JSON.stringify(await h.inside(() => { const r = __t.S.room, o = r.o[r.o.length - 1]; return [o, __t.C.gaps(r, __t.C.wall(r, o.wall), o)]; }))); await h.shot(process.env.SHOW); } await h.in('[data-key="set"]'); await h.wait(320); if (process.env.SHOW) console.log(JSON.stringify(await h.inside(() => { const r = __t.S.room, o = r.o[r.o.length - 1]; return [o, __t.C.gaps(r, __t.C.wall(r, o.wall), o), __t.pad]; })));
    if (await h.frame.locator('[data-do="ok"]').isVisible()) { await h.in('[data-do="ok"]'); await h.wait(250); }
  }
}

/* B: wall by wall, sizes typed */
async function face(h, goal, o = {}) {
  const m = await metric(h), enter = async v => { if (!(await h.inside(() => !!__t.pad))) { await h.in('.num.on'); await h.wait(220); } const [f, i, q] = typedFt(v); for (const c of m ? typedM(v) : [...String(f), 'ft', ...(i || q ? String(i) : ''), ...(q ? ['in', ...Array(q).fill('q')] : [])]) await h.in(`[data-key="${c}"]`); await h.in('[data-key="ok"]'); await h.wait(230); };
  const open = lists(goal), need = { top: C.walls(goal).filter(w => side(w) === 'top').length };
  for (const on of ['top', 'right', 'bottom', 'left']) {
    if (on === 'top' && need.top > 1 && (await room(h)).v.length === 4) {
      const g = C.walls(goal).filter(w => side(w) === 'top'), L = g.length === 2, out = L && true, atRight = L && g[1].a.y > g[0].a.y; await h.in('[data-do="notflat"]'); await h.wait(220); await h.in(`[data-do="${out ? 'out' : 'back'}"]`); await h.wait(260);
      if (L) { const q = await h.inside(() => { const s = __t.pic.secs.find(k => k.w.id === __t.sel.id); return [s.x0, s.x1, (s.y0 + s.y1) / 2, innerWidth]; }), x = atRight ? q[1] : q[0], to = atRight ? q[3] - 6 : 6; await h.dragIn([[x, q[2]], [(x + to) / 2, q[2]], [to, q[2]]], { ms: 2 }); await h.wait(300); if ((await room(h)).v.length !== 6) throw Error('no L-shape'); }
    }
    await step(14, async () => {
      const n = await h.inside(() => { const l = __t.asked(__t.here(__t.S.room)).filter(n => n.st === 'guess'), on = l.find(n => __t.act && n.k === __t.act.k && n.id === __t.act.id) || l[0]; return on ? { k: on.k, id: on.id, lit: !!(__t.act && on.k === __t.act.k && on.id === __t.act.id) } : null; });
      if (!n) return false; if (!n.lit && !(await h.inside(() => !!document.querySelector('.num.on')))) return false; await h.in('.num.on'); await h.wait(220); const p = await h.inside(() => __t.pad && { k: __t.pad.n.k, id: __t.pad.n.id }); if (!p) throw Error('no keypad'); const r = await room(h);
      const op = r.o.find(k => k.id === p.id); if (op) { const g = open.find(k => k.kind === op.kind); await enter(p.k === 'left' || p.k === 'a' ? g.left : p.k === 'right' || p.k === 'b' ? g.right : g.width); } else await enter(len(r, goal, p.id));
    });
    for (const q of open.filter(q => q.on === on)) {                    // the door or window comes last, then its place: its left gap
      if (!(await room(h)).o.some(k => k.kind === q.kind)) { await h.in(`[data-tool="${q.kind}"]`); await h.wait(260); }
      const r = await room(h), k = r.o.find(k => k.kind === q.kind), g = C.gaps(r, C.wall(r, k.wall), k); if (near(g.left, q.left) && near(k.width, q.width)) continue;
      const lit = await h.inside(id => __t.sel && __t.sel.id === id, k.id); if (!lit) { const p = await h.inside(id => { const r = __t.S.room, o = r.o.find(o => o.id === id), s = __t.pic.secs.find(s => s.w.id === o.wall); return [s.x0 + (o.pos + o.width / 2) * s.k, s.y1 - 50 * s.k]; }, k.id), b = await h.origin(); await h.tapAt(p[0] + b[0], p[1] + b[1]); await h.wait(240); }
      await h.in('.num.on'); await h.wait(220); const p = await h.inside(() => __t.pad && __t.pad.n.k); await enter(/left|^a$/.test(p) ? q.left : /right|^b$/.test(p) ? q.right : q.width);
    }
    if (on !== 'left' && !o.stay) { await h.in('[data-do="next"]'); await h.wait(500); }
  }
}

/* C: lay the walls one after the other with the arrows, sizes typed */
async function thumb(h, goal, o = {}) {
  const m = await metric(h), enter = async v => { if (!(await h.inside(() => !!__t.pad))) { await h.in('#nums .on'); await h.wait(80); } const [f, i, q] = typedFt(v); for (const c of m ? typedM(v) : [...String(f), 'ft', ...(i || q ? String(i) : ''), ...(q ? ['in', ...Array(q).fill('q')] : [])]) await h.in(`[data-key="${c}"]`); await h.in('[data-key="ok"]'); await h.wait(90); };
  const D = { '1,0': 0, '0,1': 1, '-1,0': 2, '0,-1': 3 }, push = async d => { await h.in(`.ar[data-dir="${d}"]`); await h.wait(60); };
  if (!(await room(h))) {
    const ws = C.walls(goal), d = dirs(goal), n = ws.length, all = n === 4 ? 2 : n - 2; for (let i = 0; i < all; i++) { await push(D[d[i]]); await enter(ws[i].len); } await h.wait(80); const t = await h.inside(() => document.querySelector('#mid').innerText.trim()); if (t !== 'Close') throw Error('the middle button says ' + t); await h.in('#mid'); await h.wait(360);
  }
  if (o.sizesOnly) return;
  for (const q of lists(goal)) {
    const far = await h.inside(on => { const w = __t.C.walls(__t.S.room).filter(w => ({ top: w.ux > .5, bottom: w.ux < -.5, right: w.uy > .5, left: w.uy < -.5 })[on]).sort((a, b) => b.len - a.len)[0]; return w.id; }, q.on), dir = { right: 0, bottom: 1, left: 2, top: 3 }[q.on];
    await step(6, async () => { if (await h.inside(id => __t.foc.id === id, far)) return false; await push(dir); }); await h.in(`[data-d="${q.kind}"]`); await h.wait(90); const p = await h.inside(() => { const n = __t.numbers().find(n => n.on); return n && n.k; }); await enter(p === 'a' || p === 'left' ? q.left : p === 'b' || p === 'right' ? q.right : q.width); await h.in('#mid'); await h.wait(90);
  }
}

/* D: pull the floor in, roll the drums for each question; pieces come from the hallway */
async function door(h, goal, o = {}) {
  const st = () => h.inside(() => { const q = __t.q, r = __t.S.room; return { n: r ? r.v.length : 0, q: q && { t: q.t, k: q.k, id: q.id, v: q.v }, ask: __t.ask && __t.ask.list.length }; }), ok = async () => { await h.in('#main'); await h.wait(60); }, m = await metric(h);
  const roll = async (i, v) => { for (let g = 0; g < 16; g++) { const [c, n, wrap] = await h.inside(i => { const d = __t.D[i]; return [d.wrap ? __t.C.mod(d.int, d.n) : d.int, d.n, d.wrap]; }, i); if (c === v) return; let k = v - c; if (wrap && Math.abs(k) > n / 2) k -= Math.sign(k) * n; const s = Math.max(-5, Math.min(5, k)), [x, y] = await h.mid('.drum', i, true); await h.T('touchStart', [[x, y]]); for (let q = 1; q <= 6; q++) await h.T('touchMove', [[x, y - s * 46 * q / 6]]); await h.wait(110); await h.T('touchEnd', []); await h.wait(230); } throw Error('drum ' + i + ' does not reach ' + v); };
  const set = async v => { const cm = Math.round(v * 2.54), want = m ? [Math.floor(cm / 100), Math.floor(cm / 10) % 10, cm % 10] : typedFt(v); await h.wait(240); for (let i = 0; i < 3; i++) await roll(i, want[i]); }, open = lists(goal);
  const on = (i, u, d = 0) => h.inside(([i, u, d]) => { const w = __t.C.walls(__t.S.room)[i], p = __t.C.along(w, u), a = document.querySelector('#app').getBoundingClientRect(); return [__t.X(p.x) + w.nx * d + a.x, __t.Y(p.y) + w.ny * d + a.y]; }, [i, u, d]);
  const carry = async (kind, to) => { const b = await h.origin(), a = await h.mid(`[data-thing="${kind}"]`, 0, true); await h.drag([a, [a[0], a[1] - 50], [to[0] + b[0], to[1] + b[1] + 46]], { step: 14 }); await h.wait(80); };
  const answer = async sized => step(16, async () => {
    const s = await st(); if (!s.q) return false; const r = await room(h), op = r.o.find(k => k.id === s.q.id); let v = null;
    if (op) { const g = open.find(k => k.kind === op.kind); v = s.q.k === 'width' ? g.width : s.q.k === 'a' ? g.left : g.right; const w = await h.inside(() => __t.question(__t.q)); if (s.q.k !== 'width' && /left/.test(w) !== (s.q.k === 'a') && /left|right/.test(w)) v = /left/.test(w) ? (w.includes('your door') ? g.right : g.left) : (w.includes('your door') ? g.left : g.right); }
    else if (sized) v = sized(r, s.q.id); if (v !== null) await set(v); await ok();
  });
  const g = C.box(goal), W = g.x1 - g.x0, H = g.y1 - g.y0, simple = goal.v.length === 4, whole = make4(goal, W, H);
  if (!(await room(h))) { const a = await h.inside(() => [__t.X(0), __t.Y(-18)]), d = await h.inside(() => Math.min(innerHeight * .5, __t.Y(-18) - 90)); await h.dragIn([a, [a[0], a[1] - d]], { step: 12, wobble: 0 }); await h.wait(120); }
  const boxLen = (r, id) => { const w = C.wall(r, id); return Math.abs(w.ux) > .5 ? whole.w : whole.h; };
  if ((await room(h)).v.length === 4) await answer(boxLen); if (o.sizesOnly) return;
  if (!simple && (await room(h)).v.length === 4) {
    await h.wait(700); const r = await room(h), ws = C.walls(r), top = ws.findIndex(w => w.ux > .5), g = C.walls(goal).filter(w => side(w) === 'top');
    if (g.length === 2) { const right = g[1].a.y > g[0].a.y; await carry('less', await on(top, right ? ws[top].len - 9 : 9, 12)); } else await carry('more', await on(top, g[0].len + g[1].len / 2, 0));
    await h.wait(120); await answer((r, id) => len(r, goal, id));
  }
  for (const q of open) { if ((await room(h)).o.some(k => k.kind === q.kind)) continue; await h.wait(700); const i = C.walls(await room(h)).findIndex(w => side(w) === q.on); await carry(q.kind, await on(i, q.left + q.width / 2, 4)); await h.wait(100); await answer((r, id) => len(r, goal, id)); }
  await h.wait(700);
}
const make4 = (goal, w, h) => { const ws = C.walls(goal); return ws.length === 8 ? { w, h: ws.find(k => side(k) === 'left').len } : { w, h }; };      // a nook is not part of the plain room
module.exports = { draw, face, thumb, door, lists, match, C };

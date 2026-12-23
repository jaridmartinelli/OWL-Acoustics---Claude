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
  const keys = async v => { const m = await metric(h), k = m ? typedM(v) : (([f, i, q]) => [...(f || !i ? String(f) : '0'), ...(i && (f === 1 || f === 2) ? ['swap'] : []), ...(i ? String(i) : ''), ...(q ? ['q' + q] : [])])(typedFt(v)); for (const c of k) await h.in(`[data-key="${c}"]`); };
  if (!(await room(h))) {
    if (goal.v.length === 4 && !o.stroke) { await h.in('#boxed'); await h.wait(420); }
    else { const b = C.box(goal), [w, hh] = await h.inside(() => [innerWidth, innerHeight]), x0 = w > 700 ? 90 : 62, y0 = hh > 520 ? 150 : 84, s = Math.min((w - x0 - 74) / (b.x1 - b.x0), (hh - y0 - (hh > 520 ? 190 : 100)) / (b.y1 - b.y0)), big = (k, q0, a) => { const l = [...new Set(C.outline(goal).map(v => Math.round(v[k] * 10) / 10))].sort((x, y) => x - y), at = new Map(); let z = 0; l.forEach((v, i) => { z = i ? Math.max(z + 46, (v - q0) * s) : 0; at.set(v, z); }); return v => a + at.get(Math.round(v * 10) / 10); }, X = big('x', b.x0, x0), Y = big('y', b.y0, y0), p = C.outline(goal).map(v => [X(v.x), Y(v.y)]);      // nobody draws to scale: a small step is drawn at least 46 px long
      await h.dragIn([...p, [p[0][0] + 2, p[0][1] + 3]], { ms: 3, wobble: o.wobble ?? 1.5, mid: o.mid }); await h.wait(460); }
  }
  if (!o.noSizes) {
    if (await h.inside(() => __t.C.todo(__t.S.room).length > 0 && !__t.pad)) { await h.in('.pill.guess'); await h.wait(320); }
    await step(12, async () => { const pad = await h.inside(() => __t.pad && { id: __t.pad.id, o: __t.pad.o }); if (!pad || pad.o) return false; await keys(len(await room(h), goal, pad.id)); await h.in('[data-key="set"]'); await h.wait(330); });
  }
  if (o.sizesOnly) return;
  for (const q of lists(goal)) {
    await h.in(`[data-tool="${q.kind}"]`); await h.wait(330); const at = await h.inside(([k, on]) => { const r = __t.S.room, o = r.o[r.o.length - 1], ws = __t.C.walls(r), w = __t.C.wall(r, o.wall), far = ws.filter(w => ({ top: w.ux > .5, bottom: w.ux < -.5, right: w.uy > .5, left: w.uy < -.5 })[on]).sort((a, b) => b.len - a.len)[0], P = (w, u, d) => { const p = __t.C.along(w, u); return [(p.x) * __t.cam.s + __t.cam.x + w.nx * d, p.y * __t.cam.s + __t.cam.y + w.ny * d]; }; return { same: w.id === far.id, a: P(w, o.pos + o.width / 2, 6), b: P(far, far.len / 2, 8) }; }, [q.kind, q.on]);
    if (!at.same) { await h.dragIn([at.a, [(at.a[0] + at.b[0]) / 2 + 14, (at.a[1] + at.b[1]) / 2], at.b], { ms: 2 }); await h.wait(330); } if (o.noSizes) { await h.in('[data-do="ok"]'); await h.wait(250); continue; }
    await h.in('.pill.gapnum'); await h.wait(320); const f = await h.inside(() => __t.pad && __t.pad.f); if (f !== 'left' && f !== 'right') throw Error('gap number: ' + f); await keys(q[f]); await h.in('[data-key="set"]'); await h.wait(320);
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
    const s = await st(); if (!s.q) return false; if (process.env.SHOW) console.log(JSON.stringify(s.q), await h.inside(() => document.querySelector('#ask').innerText), JSON.stringify(dirs(await room(h))), C.walls(await room(h)).map(w => w.id + ' ' + w.len).join(', ')); const r = await room(h), op = r.o.find(k => k.id === s.q.id); let v = null;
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
const make4 = (goal, w, h) => { const ws = C.walls(goal); return ws.length === 8 ? { w, h: Math.max(...ws.filter(k => side(k) === 'left').map(k => k.len)) } : { w, h }; };      // a nook is not part of the plain room

/* ---------- one way of setting a size at a time, as in the detail tests ---------- */
// A: pull the wall on this side until the wall across the pull has the wanted length
async function pull(h, on, want, o = {}) {
  const read = () => h.inside(([on]) => { const r = __t.live || __t.S.room, ws = __t.C.walls(r), k = { right: w => w.uy > .5, left: w => w.uy < -.5, bottom: w => w.ux < -.5, top: w => w.ux > .5 }, w = ws.filter(k[on]).sort((a, b) => b.len - a.len)[0], q = ws.filter(on === 'right' || on === 'left' ? k.top : k.right).sort((a, b) => b.len - a.len)[0], p = __t.C.along(w, w.len * .32); return { len: q.len, x: p.x * __t.cam.s + __t.cam.x, y: p.y * __t.cam.s + __t.cam.y, s: __t.cam.s, nx: -w.nx, ny: -w.ny }; }, [on]);
  await h.wait(360); if (await h.inside(() => !document.querySelector('#fit').hidden)) { await h.in('#fit'); await h.wait(360); }      // the plan glides back into the middle for 0.3 s after every change
  const b = await h.origin(); let s = await read(), x = s.x + b[0] + s.nx * 4, y = s.y + b[1] + s.ny * 4; if (o.tap) { await h.tapAt(x, y); await h.wait(260); s = await read(); x = s.x + b[0] + s.nx * 4; y = s.y + b[1] + s.ny * 4; }
  await h.T('touchStart', [[x, y]]); await h.wait(40); const go = Math.sign(want - s.len) || 1; x += s.nx * 14 * go; y += s.ny * 14 * go; await h.T('touchMove', [[x, y]]); let n = 0; const seen = [];
  while (n++ < 400) { const q = await read(), d = want - q.len; seen.push(+q.len.toFixed(1)); if (Math.abs(d) < (o.near || .15)) break; const k = Math.sign(d) * Math.min(7, Math.max(.7, Math.abs(d) * q.s * .5)); x += s.nx * k; y += s.ny * k; await h.T('touchMove', [[x, y]]); await h.wait(Math.abs(d) < 8 ? 34 : 6); }      // near the end wait for the frame, or it reads the size before last
  await h.wait(90); await h.T('touchEnd', []); await h.wait(160); if (n > 400) throw Error(`the wall does not reach ${want}: ${seen.slice(-12)}`); return n;
}
// A: drag a door or window along its wall until its middle or its left gap is right
async function shift(h, want, o = {}) {
  const read = () => h.inside(() => { const r = __t.live || __t.S.room, k = r.o[0], w = __t.C.wall(r, k.wall), p = __t.C.along(w, k.pos + k.width / 2); return { pos: k.pos, mid: k.pos + k.width / 2 - w.len / 2, x: p.x * __t.cam.s + __t.cam.x, y: p.y * __t.cam.s + __t.cam.y, s: __t.cam.s, ux: w.ux, uy: w.uy, hit: __t.guide && __t.guide.hit && __t.guide.hit.label }; });
  const b = await h.origin(); let s = await read(), x = s.x + b[0], y = s.y + b[1] + 5; await h.T('touchStart', [[x, y]]); await h.wait(40); const miss = q => want === 'middle' ? -q.mid : want - q.pos; const go = Math.sign(miss(s)) || 1; x += 14 * go; await h.T('touchMove', [[x, y]]); let n = 0, q; const seen = [];
  while (n++ < 400) { q = await read(); const d = miss(q); seen.push(+q.pos.toFixed(1)); if (Math.abs(d) < .2) break; const k = Math.sign(d) * Math.min(7, Math.max(.7, Math.abs(d) * q.s * .5)); x += k; await h.T('touchMove', [[x, y]]); await h.wait(Math.abs(d) < 8 ? 34 : 6); }
  await h.wait(90); await h.T('touchEnd', []); await h.wait(160); if (n > 400) throw Error(`the window does not reach ${want}: ${seen.slice(-12)}`); return q.hit || '';
}
// C: turn the wheel until the lit number is right
async function wheel(h, v) {
  const b = await h.origin(), c = await h.inside(() => { const r = document.querySelector('#wheel').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, R: r.width / 2 * .82 }; }), at = a => [b[0] + c.x + c.R * Math.cos(a), b[1] + c.y + c.R * Math.sin(a)]; let a = -2.3, n = 0;
  const read = () => h.inside(() => { const q = __t.numbers().find(n => n.on), f = __t.foc; return [__t.W.ask ?? q.v, f.t === 'open' && f.act === 'b' ? -1 : 1]; }); await h.T('touchStart', [at(a)]); let [x, sg] = await read();
  while (Math.abs(x - v) > .3 && n++ < 700) { const d = (v - x) * sg; a += Math.sign(d) * Math.min(.16, Math.max(.022, Math.abs(d) * .017)); await h.T('touchMove', [at(a)]); [x] = await read(); } await h.T('touchEnd', []); await h.wait(60); if (n > 700) throw Error('the wheel does not reach ' + v);
}
// B: slide the tape until the lit number is right
async function tape(h, v) {
  const b = await h.origin(), box = await h.inside(() => { const r = document.querySelector('#tape').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }), y = b[1] + box.y + box.height * .6, mid = b[0] + box.x + box.width / 2; let x = mid, n = 0; const read = () => h.inside(() => __t.tape.num ? (__t.tape.last ?? __t.tape.v) : __t.tape.kind.v);
  await h.T('touchStart', [[x, y]]); let now = await read(); while (Math.abs(now - v) > .3 && n++ < 500) { const d = now - v, st = Math.sign(d) * (Math.abs(d) > 6 ? 9 : 2); if (x + st < b[0] + box.x + 12 || x + st > b[0] + box.x + box.width - 12) { await h.wait(120); await h.T('touchMove', [[x, y]]); await h.T('touchEnd', []); await h.wait(60); x = mid; await h.T('touchStart', [[x, y]]); } x += st; await h.T('touchMove', [[x, y]]); now = await read(); }
  await h.wait(110); await h.T('touchMove', [[x, y]]); await h.T('touchEnd', []); await h.wait(120); if (n > 500) throw Error('the tape does not reach ' + v);
}
// D: roll the drums to v
async function drums(h, v) {
  const m = await metric(h), cm = Math.round(v * 2.54), want = m ? [Math.floor(cm / 100), Math.floor(cm / 10) % 10, cm % 10] : typedFt(v); await h.wait(240);
  for (let i = 0; i < 3; i++) for (let g = 0; ; g++) { const [c, n, wrap] = await h.inside(i => { const d = __t.D[i]; return [d.wrap ? __t.C.mod(d.int, d.n) : d.int, d.n, d.wrap]; }, i); if (c === want[i]) break; if (g > 16) throw Error('drum ' + i + ' does not reach ' + want[i]); let k = want[i] - c; if (wrap && Math.abs(k) > n / 2) k -= Math.sign(k) * n; const s = Math.max(-5, Math.min(5, k)), [x, y] = await h.mid('.drum', i, true); await h.T('touchStart', [[x, y]]); for (let q = 1; q <= 6; q++) await h.T('touchMove', [[x, y - s * 46 * q / 6]]); await h.wait(110); await h.T('touchEnd', []); await h.wait(230); }
}
const type = { async draw(h, v) { for (const c of await metric(h) ? typedM(v) : (([f, i, q]) => [...String(f), ...(i && (f === 1 || f === 2) ? ['swap'] : []), ...(i ? String(i) : ''), ...(q ? ['q' + q] : [])])(typedFt(v))) await h.in(`[data-key="${c}"]`); await h.in('[data-key="set"]'); await h.wait(330); }, async face(h, v) { const [f, i] = typedFt(v); for (const c of await metric(h) ? [...typedM(v), 'ok'] : [...String(f), 'ft', ...(i ? String(i) : ''), 'ok']) await h.in(`[data-key="${c}"]`); await h.wait(240); } }; type.thumb = type.face;
module.exports = { draw, face, thumb, door, pull, shift, wheel, tape, drums, type, lists, match, side, C };

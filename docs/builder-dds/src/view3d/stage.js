/* A room on a stage, to try: used by the comparison and looks pages, not by the builder. It uses the builder's own room rules (poly.js), ceiling core and
   piano rules, so a wall moves here exactly as it does on the plan. */
const Stage3 = (() => {
  const P = Poly, PI = Piano, rad = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = t => t * t * (3 - 2 * t), WHOLE = 1, FT = v => P.fmt(v, 'ft');
  const probe = document.createElement('i'); probe.style.cssText = 'position:absolute;width:0;height:0;visibility:hidden'; document.addEventListener('DOMContentLoaded', () => document.body.append(probe)); if (document.body) document.body.append(probe);
  const inkOf = names => { const o = {}; for (const n of names) { probe.style.color = `var(--${n})`; const m = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number); o[n] = [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : m[3]]; } return o; };
  const css = (c, a = 1) => `rgb(${c.slice(0, 3).map(v => Math.round(v * 255)).join(' ')}/${a})`, mix = (a, b, t) => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t), mul = (a, k) => [0, 1, 2].map(i => Math.min(1, a[i] * k));
  const INKS = ['bg', 'ink', 'ink2', 'dock', 'hot', 'hotInk', 'cFloor', 'cWall', 'cCeil', 'cDoor', 'win', 'winEdge', 'chainInk', 'dim', 'edge'];

  // solid walls: what this page draws until a look is picked on the next page
  const plainLook = { ghost: .1, ghostLine: .75, ao: .32,
    face: (f, g, I) => { const w = I.cWall; switch (f.k) { case 'wall': return { c: w }; case 'out': return { c: mul(w, .93), m: 0 }; case 'cap': return { c: mix(w, [1, 1, 1], .35) }; case 'reveal': return { c: mul(w, .86) }; case 'floor': return { c: I.cFloor }; case 'rim': return { c: mul(I.cFloor, .82), m: 0 }; case 'slab': return { c: mul(I.cFloor, .7), m: 0 }; case 'ceil': return { c: mix(w, [1, 1, 1], .3), m: 3 }; case 'step': return { c: mix(w, [1, 1, 1], .15), m: 3 }; case 'door': return { c: I.cDoor }; case 'glass': return { c: I.win, a: .8 }; case 'hole': return null; case 'keys': return { c: [.96, .95, .92], m: 0 }; case 'piano': case 'pianoTop': return { c: f.k === 'piano' ? [.2, .19, .19] : [.27, .26, .26] }; default: return { c: [.23, .25, .28] }; } },
    line: (e, g, I) => { const d = mul(I.cWall, I.dark ? .55 : .62); switch (e.k) { case 'top': case 'corner': return { c: d, w: 1.3 }; case 'topOut': case 'cornerOut': return { c: d, w: 1.1, a: .8 }; case 'open': return { c: I.winEdge, w: 1.4 }; case 'bar': return { c: I.winEdge, w: 1.3 }; case 'panel': return { c: mul(I.cDoor, .7), w: 1.1 }; case 'knob': return { c: [1, .91, .69], w: 3.5 }; case 'thing': return { c: [.52, .5, .5], w: 1 }; case 'base': return { c: d, w: 1, a: .5 }; case 'ceil': return { c: d, w: 1, a: .6 }; default: return null; } } };

  function make(host, opt) {
    const S = { room: opt.room, sel: null, mode: opt.mode || 'orbit', look: opt.look || plainLook, choice: opt.choice, edit: false, fold: 0, items: false, ceil: false }, start = P.clone(opt.room);
    host.classList.add('stage'); host.innerHTML = '<canvas class="gl"></canvas><canvas class="over"></canvas><div class="box" hidden></div>'; const [cg, co] = host.querySelectorAll('canvas'), box = host.querySelector('.box'), g2 = co.getContext('2d'), D = Draw3.make(cg);
    const E = Eye3.eye(300, 300), O = { at: [0, 0, 36], phi: opt.phi === undefined ? .55 : opt.phi, tilt: opt.tilt || 58 * rad, dist: 400, fov: 32 * rad }; let I = {}, M = null, base = null, raf = 0, dpr = 1, near = [], hand = [], tween = null, walk = { x: 0, y: 0, a: 0, p: -4 * rad, go: null }, held = {}, lastT = 0, moving = null;
    const ceilState = r => opt.ceil ? opt.ceil(r) : null;
    function mesh() { const st = ceilState(S.room); let B = null; if (st) { try { B = CT.build(st); } catch { B = null; } } base = Mesh3.build(S.room, { walls: P.walls, built: B, PI, items: S.items && opt.items ? opt.items(S.room) : [], low: !!S.look.low }); M = S.fold > 0 ? Mesh3.unfold(base, S.fold, hinge()) : base; if (D) D.set(M, (f, g) => S.look.face(f, g, I), (e, g) => S.look.line(e, g, I)); while (near.length < M.W.length) near.push(1); near.length = M.W.length; }
    // the longest wall whose top is level carries the ceiling when the room is laid open
    const hinge = () => { let b = 0, v = -1; for (const w of base.W) { const t = base.ceil.tops.filter(t => t.w === w.i), flat = t.length < 2 && t.every(t => Math.abs(t.z1 - t.z0) < .1), k = w.len + (flat ? 1e4 : 0) + (w.i === 0 ? .1 : 0); if (k > v) { v = k; b = w.i; } } return b; };
    function inks() { I = inkOf(INKS); I.dark = I.bg[0] < .4; if (M) mesh(); need(); }
    const need = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const middle = () => { const b = P.box(S.room); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.min(40, M.topMost * .4)]; };
    const cornersOf = () => S.fold > 0 ? M.groups.flatMap(g => g.kind === 'wall' || g.kind === 'ceil' && S.ceil ? g.faces.flatMap(f => f.p) : []) : S.room.p.flatMap(q => [[q.x, q.y, -5], [q.x, q.y, M.topMost]]);
    function fit() { O.at = middle(); if (S.fold > .5) { const c = cornersOf(), m = i => (Math.min(...c.map(p => p[i])) + Math.max(...c.map(p => p[i]))) / 2; O.at = [m(0), m(1), 0]; } O.dist = Eye3.fit(E, O, cornersOf(), S.fold > 0 && !opt.quiet ? [18 + 42 * S.fold, 12, 40, 40] : opt.pad || [18, 18, 66, 30]); }
    function size() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; dpr = Math.min(2.5, devicePixelRatio || 1); for (const c of [cg, co]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } E.w = w; E.h = h; if (S.mode === 'orbit') fit(); need(); }
    const seesIn = w => (E.eye[0] - w.a.x) * w.nx + (E.eye[1] - w.a.y) * w.ny;

    /* ---- where the eye is ---- */
    function place() {
      if (tween) { const t = clamp((performance.now() - tween.t0) / tween.ms, 0, 1), k = soft(t), a = tween.a, b = tween.b; let da = b.a - a.a; da = Math.atan2(Math.sin(da), Math.cos(da)); const h = a.a + da * k; E.set({ eye: [0, 1, 2].map(i => a.eye[i] + (b.eye[i] - a.eye[i]) * k), head: [Math.cos(h), Math.sin(h)], pitch: a.pitch + (b.pitch - a.pitch) * k, fov: a.fov + (b.fov - a.fov) * k }); if (t >= 1) { const f = tween.done; tween = null; f && f(); } else need(); return; }
      E.near = S.mode === 'orbit' && !tween ? Math.max(2, O.dist * .12) : 2; if (S.mode === 'orbit') Eye3.orbit(E, O); else if (S.mode === 'walk') E.set({ eye: [walk.x, walk.y, opt.eyeHeight || 64], head: [Math.cos(walk.a), Math.sin(walk.a)], pitch: walk.p, fov: 74 * rad }); else if (S.mode === 'flat') E.set(faceEye());
    }
    const snapEye = () => ({ eye: E.eye.slice(), a: Math.atan2(E.head[1], E.head[0]), pitch: E.pitch, fov: E.fov });
    function faceEye() { const w = M.W.find(k => k.id === S.flat), h = M.topMost, fov = 24 * rad, t = Math.tan(fov / 2), need = Math.max((h + 52) / 2 / t, (w.len + 34) / 2 / t / (E.w / E.h)); const m = P.along(w, w.len / 2, 0); return { eye: [m.x + w.nx * need, m.y + w.ny * need, h / 2 - 4], head: [-w.nx, -w.ny], pitch: 0, fov }; }
    function fly(mode, ms = 650, done) { const a = snapEye(); tween = null; S.mode = mode; place(); const b = snapEye(); tween = { a, b, t0: performance.now(), ms: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : ms, done }; need(); }

    /* ---- picking ---- */
    const live = g => g.kind === 'ceil' ? S.mode === 'walk' : g.wall === undefined || g.kind !== 'wall' ? true : near[g.wall] > .5;
    const at = (x, y, ok) => { const r = E.ray(x, y); return Mesh3.pick(M, r.o, r.d, (g, f) => live(g) && f.k !== 'out' && f.k !== 'rim' && (!ok || ok(g, f))); };
    function hit(x, y) { const h = at(x, y); if (!h) return null; if (h.ref.t === 'o' || h.ref.t === 'pi') return h; for (let k = 0; k < 8; k++) { const q = at(x + Math.cos(k * 45 * rad) * 13, y + Math.sin(k * 45 * rad) * 13); if (q && (q.ref.t === 'o' || q.ref.t === 'pi')) return q; } return h; }
    const isSel = r => S.sel && r && S.sel.t === r.t && S.sel.id === r.id, can = r => r && (r.t === 'w' || r.t === 'o' || r.t === 'pi');
    const along = (o, d, p, n) => { const w = Mesh3.sub(o, p), b = Mesh3.dot(d, n), e = 1 - b * b; return e < .02 ? null : (Mesh3.dot(w, n) - b * Mesh3.dot(w, d)) / e; };   // how far along the line p + n the finger's line of sight passes closest

    /* ---- changing the room: the same rules as on the plan ---- */
    function startEdit(ref, x, y, at0) {
      const r0 = P.clone(S.room), ray = () => E.ray(x, y);
      if (ref.t === 'w') { const w = M.W.find(k => k.id === ref.id), g = P.grip(r0, w.i), n = [w.nx, w.ny, 0], p = at0 || [...Object.values(P.along(w, w.len / 2)), M.topMost], q = ray(), t0 = along(q.o, q.d, p, n), nb = M.W[(w.i + 1) % M.W.length], base = nb.len, sg = nb.nx * 0 + (nb.ux * n[0] + nb.uy * n[1]) > 0 ? -1 : 1;
        return { ref, move(X, Y) { const q = E.ray(X, Y), t = along(q.o, q.d, p, n); if (t === null || t0 === null) return; let L = Math.max(24, base + (t - t0) * sg); const k = E.at(p).k, foot = Math.round(L / 12) * 12; L = Math.abs(foot - L) * k < 3 ? foot : Math.round(L / WHOLE) * WHOLE; const z = P.slide(r0, g, (L - base) * sg); if (z && z.room) set(keepPianos(z.room)); } }; }
      if (ref.t === 'o') { const o = r0.o.find(k => k.id === ref.id), w = M.W.find(k => k.id === o.wall), pl = [w.a.x, w.a.y, 0], n = [w.nx, w.ny, 0], on = (X, Y) => { const q = E.ray(X, Y), m = Mesh3.dot(q.d, n); if (Math.abs(m) < .02) return null; const t = Mesh3.dot(Mesh3.sub(pl, q.o), n) / m; if (t < 0) return null; return (q.o[0] + q.d[0] * t - w.a.x) * w.ux + (q.o[1] + q.d[1] * t - w.a.y) * w.uy; }, d0 = on(x, y);
        return { ref, move(X, Y) { const d = on(X, Y); if (d === null || d0 === null) return; let v = clamp(o.pos + d - d0, 0, w.len - o.width); const mid = (w.len - o.width) / 2; const k = E.at([w.a.x, w.a.y, 40]).k; v = Math.abs(v - mid) * k < 4 ? mid : Math.round(v / WHOLE) * WHOLE; const z = P.setOpening(r0, o.id, { pos: v }); if (z && z.room) set(z.room); } }; }
      if (ref.t === 'pi') { const p = r0.pi.find(k => k.id === ref.id), z = at0 ? at0[2] : p.h, on = (X, Y) => { const q = E.ray(X, Y); if (q.d[2] > -.03) return null; const t = (z - q.o[2]) / q.d[2]; return [q.o[0] + q.d[0] * t, q.o[1] + q.d[1] * t]; }, a = on(x, y);
        return { ref, move(X, Y) { const b = on(X, Y); if (!a || !b) return; const q = PI.push({ p: S.room.p }, { ...p, x: Math.round(p.x + b[0] - a[0]), y: Math.round(p.y + b[1] - a[1]) }); if (q && PI.inside(S.room.p, PI.outline(q))) set({ ...S.room, pi: S.room.pi.map(k => k.id === q.id ? q : k) }); } }; }
      if (ref.t === 'h') { const w = M.W.find(k => k.id === ref.id), d = w.len * .78, m = P.along(w, d), p = [m.x, m.y, M.topMost], n = [0, 0, 1], q = ray(), t0 = along(q.o, q.d, p, n), h0 = r0.h.v; return { ref, move(X, Y) { const q = E.ray(X, Y), t = along(q.o, q.d, p, n); if (t === null || t0 === null) return; const h = clamp(Math.round(h0 + t - t0), 86, 144), z = P.setHeight(r0, h); if (z && z.room) set({ ...z.room, pi: r0.pi }); } }; }
      return null;
    }
    const keepPianos = r => ({ ...r, pi: (r.pi || []).map(p => { const q = PI.push({ p: r.p }, p); return q || p; }) });
    function set(r) { S.room = r; mesh(); boxed(); opt.onchange && opt.onchange(S); need(); }
    function select(ref) { S.sel = can(ref) ? { t: ref.t, id: ref.id } : null; boxed(); need(); opt.onselect && opt.onselect(S); }
    function boxed() {
      const s = S.sel; if (!s) { box.hidden = true; return; } const r = S.room; let t = '', rows = [];
      if (s.t === 'w') { const w = M.W.find(k => k.id === s.id); t = 'Wall'; rows = [['Length', FT(w.len)], ['Height', FT(r.h.v)]]; } else if (s.t === 'o') { const o = r.o.find(k => k.id === s.id), w = M.W.find(k => k.id === o.wall); t = o.kind === 'window' ? 'Window' : 'Door'; rows = [['Width', FT(o.width)], ['Left', FT(o.pos)], ['Right', FT(w.len - o.pos - o.width)]]; } else { const p = r.pi.find(k => k.id === s.id); t = p.name; rows = [['Width', FT(p.w)], ['Length', FT(p.d)]]; }
      box.hidden = false; box.innerHTML = `<b>${t}</b>` + rows.map(([a, b]) => `<span><i>${a}</i>${b}</span>`).join('');
    }

    /* ---- numbers and handles, drawn over the picture ---- */
    function pill(x, y, text, on) { g2.font = '600 13px Figtree, system-ui, sans-serif'; const w = g2.measureText(text).width + 14, h = 22; x = clamp(x, w / 2 + 4, E.w - w / 2 - 4); y = clamp(y, h / 2 + 4, E.h - h / 2 - 4); g2.beginPath(); g2.roundRect(x - w / 2, y - h / 2, w, h, 7); g2.fillStyle = css(on ? I.hot : I.dock, on ? 1 : .94); g2.fill(); if (!on) { g2.strokeStyle = css(I.edge); g2.lineWidth = 1; g2.stroke(); } g2.fillStyle = css(on ? I.hotInk : I.ink); g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(text, x, y + .5); }
    function knob(p, dir, key) { const a = E.at(p), b = E.at([p[0] + dir[0] * 12, p[1] + dir[1] * 12, p[2] + dir[2] * 12]); let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (l < 2) { dx = 0; dy = 1; } g2.save(); g2.translate(a.x, a.y); g2.beginPath(); g2.arc(0, 0, 16, 0, 7); g2.fillStyle = css(I.dock); g2.fill(); g2.lineWidth = 2.4; g2.strokeStyle = css(I.hot); g2.stroke(); g2.lineCap = 'round'; g2.lineJoin = 'round'; g2.beginPath(); for (const s of [1, -1]) { const x = dx * 9 * s, y = dy * 9 * s; g2.moveTo(dx * 2 * s, dy * 2 * s); g2.lineTo(x, y); g2.moveTo(x - dx * 4 * s - dy * 4, y - dy * 4 * s + dx * 4); g2.lineTo(x, y); g2.lineTo(x - dx * 4 * s + dy * 4, y - dy * 4 * s - dx * 4); } g2.stroke(); g2.restore(); hand.push({ ...key, x: a.x, y: a.y }); }
    function over() {
      g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, E.w, E.h); hand = []; if (tween || opt.quiet || S.fold > 0 && S.fold < 1) return; const s = S.sel, busy = moving && moving.ref;
      if (S.mode === 'orbit') {
        const pad = (w, z, out) => { const m = P.along(w, w.len / 2), a = E.at(M.U ? M.U.wall(w.i, [m.x, m.y, z]) : [m.x, m.y, z]), c = E.at([...middle().slice(0, 2), z]); const dx = a.x - c.x, dy = a.y - c.y, l = Math.hypot(dx, dy) || 1; return [a.x + dx / l * out, a.y + dy / l * out]; };
        const w0 = s && s.t === 'w' ? M.W.find(k => k.id === s.id) : null;
        for (const w of M.W) { const show = !s || busy && busy.t === 'w' && w0 && w0.id !== w.id && (w.i === (w0.i + 1) % M.W.length) || w0 && w0.id === w.id && !busy; if (!show) continue; if (M.U && S.ceil && w.i === hinge()) continue; const up = near[w.i] > .5, [x, y] = M.U ? pad(w, M.topMost, 16) : pad(w, up ? M.topMost : 0, up ? 18 : 20); pill(x, y, FT(w.len), !!s); }
        if (busy && busy.t === 'h') { const w = M.W.find(k => k.id === busy.id), m = P.along(w, w.len * .78), a = E.at([m.x, m.y, M.topMost]); pill(a.x, a.y - 34, FT(S.room.h.v), true); }
        if (s && opt.handles !== false) {
          if (w0) { const m = P.along(w0, w0.len / 2, near[w0.i] > .5 ? 0 : 0), mz = near[w0.i] > .5 ? M.topMost * .5 : M.topMost, h = P.along(w0, w0.len * .78); knob([m.x, m.y, mz], [w0.nx, w0.ny, 0], { t: 'w', id: w0.id, p: [m.x, m.y, mz] }); if (opt.heights !== false) knob([h.x, h.y, M.topMost], [0, 0, 1], { t: 'h', id: w0.id }); }
          else if (s.t === 'o') { const o = S.room.o.find(k => k.id === s.id), w = M.W.find(k => k.id === o.wall), m = P.along(w, o.pos + o.width / 2); knob([m.x, m.y, (o.up || 0) + o.tall / 2], [w.ux, w.uy, 0], { t: 'o', id: o.id }); if (busy) { const l = P.along(w, o.pos / 2), r = P.along(w, (o.pos + o.width + w.len) / 2), a = E.at([l.x, l.y, (o.up || 0) + o.tall / 2]), b = E.at([r.x, r.y, (o.up || 0) + o.tall / 2]); if (o.pos > 6) pill(a.x, a.y, FT(o.pos), true); if (w.len - o.pos - o.width > 6) pill(b.x, b.y, FT(w.len - o.pos - o.width), true); } }
        }
      } else if (S.mode === 'flat') {
        const w = M.W.find(k => k.id === S.flat), q = (d, z) => { const p = P.along(w, d); return E.at([p.x, p.y, z]); }, a = q(0, 0), b = q(w.len, 0), t = q(0, M.topMost); const dim = (x0, y0, x1, y1, text, on) => { g2.strokeStyle = css(I.chainInk); g2.lineWidth = 1.2; g2.beginPath(); g2.moveTo(x0, y0); g2.lineTo(x1, y1); const v = Math.abs(x1 - x0) < 2; for (const [x, y] of [[x0, y0], [x1, y1]]) { g2.moveTo(x - (v ? 4 : 0), y - (v ? 0 : 4)); g2.lineTo(x + (v ? 4 : 0), y + (v ? 0 : 4)); } g2.stroke(); pill((x0 + x1) / 2, (y0 + y1) / 2, text, on); };
        dim(a.x, a.y + 20, b.x, b.y + 20, FT(w.len)); dim(a.x - 0, t.y, a.x, a.y, FT(S.room.h.v)); for (const o of S.room.o.filter(k => k.wall === w.id)) { const z = (o.up || 0) + o.tall + 7, l = q(o.pos, z), r = q(o.pos + o.width, z), c = q(0, z), e = q(w.len, z), on = isSel({ t: 'o', id: o.id }); dim(l.x, l.y, r.x, r.y, FT(o.width), on); if (on) { if (o.pos > 8) dim(c.x, c.y, l.x, l.y, FT(o.pos)); if (w.len - o.pos - o.width > 8) dim(r.x, r.y, e.x, e.y, FT(w.len - o.pos - o.width)); } }
      } else if (S.mode === 'walk') {
        if (walk.mark) { const m = walk.mark, r = 13, ring = k => { g2.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 2 * Math.PI, p = E.at([m[0] + Math.cos(a) * r * k, m[1] + Math.sin(a) * r * k, .5]); i ? g2.lineTo(p.x, p.y) : g2.moveTo(p.x, p.y); } }; if (E.at([m[0], m[1], 0]).d > 20) { ring(1); g2.fillStyle = css(I.hot, .28); g2.fill(); g2.lineWidth = 3; g2.strokeStyle = css(I.hot); g2.stroke(); ring(.35); g2.fillStyle = css(I.hot); g2.fill(); } }
        const b = P.box(S.room), k = 74 / Math.max(b.x1 - b.x0, b.y1 - b.y0), ox = E.w - (b.x1 - b.x0) * k - 16, oy = 16, X = x => ox + (x - b.x0) * k, Y = y => oy + (y - b.y0) * k; g2.beginPath(); g2.roundRect(ox - 8, oy - 8, (b.x1 - b.x0) * k + 16, (b.y1 - b.y0) * k + 16, 9); g2.fillStyle = css(I.dock, .92); g2.fill(); g2.strokeStyle = css(I.edge); g2.lineWidth = 1; g2.stroke(); g2.beginPath(); S.room.p.forEach((p, i) => i ? g2.lineTo(X(p.x), Y(p.y)) : g2.moveTo(X(p.x), Y(p.y))); g2.closePath(); g2.lineWidth = 2; g2.strokeStyle = css(I.ink); g2.stroke(); for (const o of S.room.o) { const w = M.W.find(q => q.id === o.wall), a = P.along(w, o.pos), c = P.along(w, o.pos + o.width); g2.beginPath(); g2.moveTo(X(a.x), Y(a.y)); g2.lineTo(X(c.x), Y(c.y)); g2.lineWidth = 4; g2.strokeStyle = css(o.kind === 'window' ? I.winEdge : I.cDoor); g2.stroke(); } for (const p of S.room.pi || []) { g2.beginPath(); PI.outline(p).forEach((q, i) => i ? g2.lineTo(X(q.x), Y(q.y)) : g2.moveTo(X(q.x), Y(q.y))); g2.closePath(); g2.fillStyle = css(I.ink2, .55); g2.fill(); } const x = X(walk.x), y = Y(walk.y), h = 28 * rad; g2.beginPath(); g2.moveTo(x, y); g2.arc(x, y, 20, walk.a - h, walk.a + h); g2.closePath(); g2.fillStyle = css(I.hot, .35); g2.fill(); g2.beginPath(); g2.arc(x, y, 4.5, 0, 7); g2.fillStyle = css(I.hot); g2.fill();
      }
    }

    /* ---- walking ---- */
    const GAP = 14;
    function nearIn(x, y) {
      for (let i = 0; i < 3; i++) { for (const w of M.W) { const d = (x - w.a.x) * w.nx + (y - w.a.y) * w.ny, s = (x - w.a.x) * w.ux + (y - w.a.y) * w.uy; if (d < GAP && s > -GAP && s < w.len + GAP) { x += w.nx * (GAP - d); y += w.ny * (GAP - d); } } if (i < 2) [x, y] = outOf(x, y); }
      return [x, y];
    }
    // a piano is in the way: you stand beside it, never in it
    function outOf(x, y) { for (const p of S.room.pi || []) { const O = PI.outline(p), c = PI.closest(O, x, y), into = PI.inPoly(O, x, y); if (!into && c.d >= 11) continue; const l = Math.hypot(c.x - x, c.y - y) || 1, k = into ? 1 : -1, ux = (c.x - x) / l * k, uy = (c.y - y) / l * k; x = c.x + ux * 11; y = c.y + uy * 11; } return [x, y]; }
    function step(dt) {
      if (S.mode !== 'walk') return; let on = false; const v = 62 * dt, t = 1.5 * dt;
      if (held.l || held.r) { walk.a += (held.r ? 1 : -1) * t; on = true; } if (held.f || held.b) { const s = held.f ? 1 : -1; [walk.x, walk.y] = nearIn(walk.x + Math.cos(walk.a) * v * s, walk.y + Math.sin(walk.a) * v * s); on = true; }
      if (walk.go) { const g = walk.go, k = clamp((performance.now() - g.t0) / g.ms, 0, 1), e = soft(k); [walk.x, walk.y] = nearIn(g.a[0] + (g.b[0] - g.a[0]) * e, g.a[1] + (g.b[1] - g.a[1]) * e); if (k >= 1) { walk.go = null; walk.mark = null; } on = true; }
      if (on) need();
    }
    function goTo(x, y) { const [X, Y] = nearIn(x, y), l = Math.hypot(X - walk.x, Y - walk.y); walk.go = { a: [walk.x, walk.y], b: [X, Y], t0: performance.now(), ms: clamp(l * 9, 350, 1500) }; walk.mark = [X, Y]; need(); }
    const floorAt = (x, y) => { const h = at(x, y, g => g.kind !== 'ceil'); if (!h) return null; if (h.ref.t === 'floor') return h.at; if (h.ref.t === 'w' || h.ref.t === 'o') { const w = M.W[h.ref.i]; return [h.at[0] + w.nx * 40, h.at[1] + w.ny * 40, 0]; }   /* a tapped wall: stop an arm's length and a half short of it, so you still see it */ return h.ref.t === 'pi' ? null : null; };

    /* ---- one picture ---- */
    function frame(t) {
      raf = 0; const dt = lastT ? Math.min(.05, (t - lastT) / 1000) : .016; lastT = t; step(dt); place(); let settle = false;
      M.W.forEach((w, i) => { const to = S.mode === 'walk' && !tween ? 1 : S.mode === 'flat' && w.id === S.flat ? 1 : seesIn(w) > 0 ? 1 : 0, d = to - near[i]; near[i] = Math.abs(d) < .02 ? to : near[i] + d * (S.still ? 1 : .22); if (near[i] !== to) settle = true; });
      if (D) { const L = S.look; D.draw(E, { dpr, back: L.back ? L.back(I) : null, ao: L.ao === undefined ? .3 : L.ao, lit: L.lit, sun: L.sun, grid: L.grid ? L.grid(I) : null, group: g => { const hot = I.hot; if (S.mode !== 'orbit' || tween) { if (g.kind === 'ceil') return S.mode === 'walk' && !tween ? {} : { a: 0, la: 0 }; }
        if (g.kind === 'low') return near[g.wall] > .5 ? { a: 0, la: 0 } : {};
        if (S.mode === 'orbit' && L.group) { const o = L.group(g, { near: g.wall === undefined ? 1 : near[g.wall], S, I, on: isSel(g.ref) }); if (o) return o; }
        if (g.kind === 'ceil') return S.mode === 'orbit' && S.ceil && !M.U ? { a: .12, la: .9, late: 1 } : S.mode === 'walk' ? {} : { a: 0, la: 0 };
        if (g.kind === 'wall') { const k = near[g.wall], on = isSel(g.ref), gh = S.mode === 'flat' ? 0 : on ? .34 : L.ghost; return { a: k > .99 ? 1 : gh + (1 - gh) * k, la: k > .99 ? 1 : (S.mode === 'flat' ? 0 : L.ghostLine) + (1 - (S.mode === 'flat' ? 0 : L.ghostLine)) * k, tint: on ? [...hot.slice(0, 3), .42] : null }; } if (g.kind === 'thing') return { tint: isSel(g.ref) ? [...hot.slice(0, 3), .5] : null, a: S.mode === 'flat' ? 0 : 1, la: S.mode === 'flat' ? 0 : 1 }; return {}; } }); }
      over(); if (S.sel && S.sel.t === 'o' && !tween) outlineO(); lastT = settle || raf || tween ? t : 0; if (settle) need();
    }
    function outlineO() { const o = S.room.o.find(k => k.id === S.sel.id); if (!o) return; const w = M.W.find(k => k.id === o.wall), q = (d, z) => { const p = P.along(w, d); return E.at([p.x, p.y, z]); }, u = o.up || 0, c = [q(o.pos, u), q(o.pos + o.width, u), q(o.pos + o.width, u + o.tall), q(o.pos, u + o.tall)]; g2.globalCompositeOperation = 'destination-over'; g2.beginPath(); c.forEach((p, i) => i ? g2.lineTo(p.x, p.y) : g2.moveTo(p.x, p.y)); g2.closePath(); g2.lineWidth = 3.5; g2.strokeStyle = css(I.hot); g2.stroke(); g2.globalCompositeOperation = 'source-over'; }

    /* ---- fingers ---- */
    const F = new Map(); let G = null; const XY = e => { const r = co.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    co.addEventListener('pointerdown', e => {
      if (tween) return; co.setPointerCapture(e.pointerId); const [x, y] = XY(e); F.set(e.pointerId, [x, y]); host.classList.add('used');
      if (F.size === 2) { if (moving) { moving = null; } const [a, b] = [...F.values()]; G = { k: 'two', d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], o: { ...O, at: O.at.slice() } }; need(); return; }
      if (F.size > 2) return; G = { k: 'one', x, y, x0: x, y0: y, far: false, phi: O.phi, tilt: O.tilt, a: walk.a, p: walk.p };
      if (S.mode === 'walk') { if (S.choice === 'B') { const f = floorAt(x, y); if (f && !walk.go) { walk.mark = [f[0], f[1]]; need(); } } return; }
      const k = hand.map(h => ({ h, d: Math.hypot(h.x - x, h.y - y) })).sort((a, b) => a.d - b.d)[0], h = hit(x, y); G.hit = h;
      if (k && k.d < 28) { G.edit = { ref: k.h, at: k.h.p }; } else if (h && can(h.ref)) { if (S.mode === 'flat') { if (h.ref.t === 'o') G.edit = { ref: h.ref, at: h.at, pick: true }; } else if (opt.rule() === 'A') { if (isSel(h.ref)) G.edit = { ref: h.ref, at: h.at }; } else if (opt.rule() === 'B' || opt.rule() === 'C' && S.edit) G.edit = { ref: h.ref, at: h.at, pick: true }; }
    });
    co.addEventListener('pointermove', e => {
      if (!F.has(e.pointerId)) return; const [x, y] = XY(e); F.set(e.pointerId, [x, y]); if (!G) return;
      if (G.k === 'two' && F.size === 2) { if (S.mode !== 'orbit') return; const [a, b] = [...F.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; O.dist = clamp(G.o.dist * G.d / Math.max(20, d), 90, 2400); const k = O.dist / (E.h / 2 * E.f()), dx = (m[0] - G.m[0]) * k, dy = (m[1] - G.m[1]) * k, c = Math.cos(O.phi), s = Math.sin(O.phi); O.at = [G.o.at[0] - dx * c - dy * s, G.o.at[1] + dx * s - dy * c, G.o.at[2]]; need(); return; }
      if (G.k !== 'one') return; if (!G.far && Math.hypot(x - G.x0, y - G.y0) < 7) return;
      if (!G.far) { G.far = true; walk.mark = walk.go ? walk.mark : null; if (G.edit) { if (G.edit.pick) select(G.edit.ref); moving = startEdit(G.edit.ref, G.x0, G.y0, G.edit.at); if (moving) opt.onmove && opt.onmove(S, moving.ref); } else if (S.mode === 'orbit') opt.onturn && opt.onturn(S); else if (S.mode === 'walk') opt.onlook && opt.onlook(S); }
      if (moving) { moving.move(x, y); return; } const dx = x - G.x0, dy = y - G.y0;
      if (S.mode === 'orbit') { O.phi = G.phi - dx / E.w * 3.6; O.tilt = clamp(G.tilt - dy / E.h * 2.4, .06, 86 * rad); need(); } else if (S.mode === 'walk') { walk.a = G.a - dx / E.w * 1.25; walk.p = clamp(G.p + dy / E.h * 1.3, -1.1, 1.1); need(); }
    });
    const up = e => {
      if (!F.has(e.pointerId)) return; const [x, y] = F.get(e.pointerId); F.delete(e.pointerId); if (!G) return;
      if (G.k === 'two') { if (F.size === 1) { const [a] = F.values(); G = { k: 'one', x0: a[0], y0: a[1], far: true, phi: O.phi, tilt: O.tilt, a: walk.a, p: walk.p }; } else G = null; return; }
      const g = G; G = null; if (moving) { const r = moving.ref; moving = null; boxed(); need(); opt.ondone && opt.ondone(S, r); return; } if (g.far || e.type === 'pointercancel') { walk.mark = walk.go ? walk.mark : null; need(); return; }
      if (S.mode === 'walk') { if (S.choice === 'B') { const f = floorAt(x, y); if (f) goTo(f[0], f[1]); else walk.mark = null; } need(); return; }
      if (g.edit && !g.edit.pick) { if (g.hit && isSel(g.hit.ref)) return; }
      const h = g.hit, ref = h && can(h.ref) ? h.ref : null; if (opt.tap && opt.tap(S, ref, api) === true) return; if (opt.rule() === 'C' && !S.edit && S.mode === 'orbit') { opt.onoff && opt.onoff(S); return; } select(ref);
    };
    co.addEventListener('pointerup', up); co.addEventListener('pointercancel', up); co.addEventListener('wheel', e => { if (S.mode !== 'orbit' || !host.classList.contains('used')) return; e.preventDefault(); O.dist = clamp(O.dist * Math.exp(e.deltaY * .0012), 90, 2400); need(); }, { passive: false });
    const api = { S, D, E, O, walk, need, fit() { O.phi = opt.phi === undefined ? .55 : opt.phi; O.tilt = opt.tilt || 58 * rad; fit(); need(); }, select, set, refit() { fit(); need(); }, reset() { S.sel = null; S.edit = false; S.flat = null; tween = null; S.mode = opt.mode || 'orbit'; S.room = P.clone(start); mesh(); boxed(); if (S.mode === 'orbit') api.fit(); if (opt.walkFrom) Object.assign(walk, opt.walkFrom, { go: null, mark: null }); need(); }, flat(id) { S.flat = id; S.sel = null; boxed(); fly('flat', 750); }, back(ms) { const id = S.flat; S.flat = null; void id; S.sel = null; boxed(); fly('orbit', ms || 650); }, hold(k, on) { held[k] = on; walk.go = null; walk.mark = null; need(); }, look(l) { S.look = l; mesh(); need(); }, frame: () => { cancelAnimationFrame(raf); frame(performance.now()); }, inks, size, goTo, mesh: () => M, near: () => near, hit, still(v) { S.still = v; } };
    if (opt.walkFrom) Object.assign(walk, opt.walkFrom); inks(); mesh(); size(); new ResizeObserver(size).observe(host); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', inks); const mo = new MutationObserver(inks); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-look', 'class'] }); return api;
  }
  return { make, plainLook, mix, mul, css, inkOf };
})();

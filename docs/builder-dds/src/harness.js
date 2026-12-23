/* ---------- only in the test copies ----------
   build.mjs puts this in front of a design's own code for the test page (dist/tests). It starts the design the way a test asks,
   counts touches and times, and says when the room is done. The four designs themselves never contain it. */
const localStorage = { getItem: () => null, setItem: () => TEST.saved() };          // nothing is kept here: the test page keeps the results
const TEST = (() => {
  const hub = parent !== window ? parent : null, send = (owl, more) => { if (hub) hub.postMessage({ owl, ...more }, '*'); };
  const log = [], ink = [], beats = [], steps = [], offs = [], lifts = [], down = new Map(); let cfg = {}, page = null, stroke = null, before = '', dots = 0;
  let t0 = 0, first = 0, end = 0, held = 0, away = 0, taps = 0, drags = 0, lost = 0, two = 0, undos = 0, early = 0, asked = 0, asking = false, back = 0, beat = 0;
  const clock = () => Math.round((end || held || performance.now()) - t0 - away);    // stands still while the test is paused
  const write = (what, on) => { if (t0 && log.length < 300) log.push([clock(), what, on === undefined ? '' : String(on)]); };
  const nameOf = el => { const b = el && el.closest && el.closest('button,[role],[aria-label]'); return b ? (b.getAttribute('aria-label') || b.textContent || b.id || '').replace(/\s+/g, ' ').trim().slice(0, 40) : ''; };

  /* a click without a touch on this page is the browser's late click on a sheet of the test page that has just closed above it */
  let up = null; addEventListener('pointerup', e => { up = { x: e.clientX, y: e.clientY, t: performance.now() }; }, true);
  addEventListener('click', e => { if (hub && e.isTrusted && e.detail && !(up && performance.now() - up.t < 1000 && Math.hypot(e.clientX - up.x, e.clientY - up.y) < 24)) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  /* touches and frames */
  const frame = t => { if (beat) beats.push(t - beat); beat = t; if (down.size && beats.length < 6000) requestAnimationFrame(frame); };
  addEventListener('pointerdown', e => {
    if (!t0 || end || held) return; if (!first) { first = clock() || 1; send('first', { ms: first }); }
    down.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0, on: nameOf(e.target) }); if (down.size === 2) two++; if (down.size === 1) { beat = 0; requestAnimationFrame(frame); }
    if (cfg.ink && ink.length < 24) ink.push(stroke = [[Math.round(e.clientX), Math.round(e.clientY), clock()]]);
  }, true);
  addEventListener('pointermove', e => {
    const d = down.get(e.pointerId); if (!d) return; d.far = Math.max(d.far, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    if (stroke && stroke.length < 400 && dots < 2500) { const p = stroke[stroke.length - 1]; if (Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 3) dots++, stroke.push([Math.round(e.clientX), Math.round(e.clientY), clock()]); }
  }, true);
  const lift = ok => e => { const d = down.get(e.pointerId); if (!d) return; down.delete(e.pointerId); stroke = null; if (!ok) { lost++; write('cut off', d.on); } else if (d.far > 12) { drags++; write('drag', d.on); } else { taps++; write('tap', d.on); } setTimeout(look, 90); };
  addEventListener('pointerup', lift(true), true); addEventListener('pointercancel', lift(false), true);
  /* does a size still change while the finger is being lifted? the size 120 ms before the lift, and at the lift */
  let shown = []; const size = () => typeof live !== 'undefined' && live && live.w ? C.walls(live).map(w => Math.round(w.len * 10) / 10).concat(live.o.map(o => Math.round(o.pos * 10) / 10)) : null;
  addEventListener('pointermove', () => { if (!t0 || end || held || down.size !== 1) return; queueMicrotask(() => { const v = size(); if (v) shown.push([performance.now(), v]); if (shown.length > 90) shown.splice(0, 40); }); });
  addEventListener('pointerup', () => { const now = performance.now(), last = shown[shown.length - 1], was = shown.filter(s => now - s[0] > 120).pop(); if (last && was && lifts.length < 60) { const d = Math.max(0, ...last[1].map((v, i) => Math.abs(v - was[1][i]))); lifts.push([+d.toFixed(1), Math.round(now - last[0])]); } shown = []; }, true);
  function look() { const on = !!ask; if (on && !asking) { asked++; write('question'); } asking = on; }

  /* has the room reached what this step asks for? */
  const miss = (room, g) => {                                                         // how far off, in inches. null: not there at all
    if (g.closed) return 0; let off = 0; for (const id in g.walls || {}) { const w = C.wall(room, id); if (!w) return null; off = Math.max(off, Math.abs(w.len - g.walls[id])); }
    if (g.open) { const o = room.o.find(k => k.id === g.open.id), w = o && C.wall(room, o.wall); if (!w || w.id !== g.open.wall) return null; off = Math.max(off, Math.abs((g.open.middle ? o.pos + o.width / 2 : o.pos) - (g.open.middle ? w.len / 2 : g.open.left)) - .1); } return off;
  };
  const spread = () => { const s = beats.slice().sort((a, b) => a - b), at = q => s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(1) : 0; return { n: s.length, middle: at(.5), slow: at(.95), worst: at(1) }; };
  function finish() {
    if (!end) end = performance.now(); document.body.inert = true;
    send('done', { room: S.room, left: S.room ? C.todo(S.room).length : -1, stats: { first, total: clock(), taps, drags, lost, two, undos, early, asked, steps, offs, lifts, frames: spread(), log, ink } });
  }
  function begin(c) { cfg = c; page.start(c.room ? page.state(c.room) : {}); Object.assign(S, { metric: !!c.metric, magnets: true, pull: c.pull || 1 }); page.show(); back = next.length; before = JSON.stringify(S.room); t0 = performance.now(); }
  addEventListener('message', e => {
    if (!hub || e.source !== hub || !e.data) return; const m = e.data;
    if (m.owl === 'start' && !t0) begin(m.cfg || {}); else if (m.owl === 'pause' && !held && !end) { held = performance.now(); document.body.inert = true; }
    else if (m.owl === 'resume' && held) { away += performance.now() - held; held = 0; document.body.inert = false; } else if (m.owl === 'stop') finish();
  });

  return {
    get cfg() { return cfg; }, wall: null,                                           // wall: the one you tapped, in the variant where a wall has to be tapped first
    boot(p) { page = p; if (hub) send('ready'); else begin({}); },
    saved() {                                                                         // the design keeps its state: look at what changed
      if (!t0 || end) return; if (next.length > back) { undos++; write('undo'); } back = next.length; const room = S.room, s = JSON.stringify(room); if (s === before) return; before = s;
      const left = room ? C.todo(room).length : -1; write('room', left); send('change', { room, left }); const g = cfg.goals && cfg.goals[steps.length];
      const off = g && room ? miss(room, g) : null; if (off !== null) write('off', off.toFixed(1));
      if (off !== null && off <= (g.tol || .2)) { steps.push(clock()); offs.push(+off.toFixed(1)); write('goal'); send('step', { step: steps.length }); if (steps.length === cfg.goals.length) { end = performance.now(); setTimeout(finish, 420); } }
    },
    done() {                                                                          // Done was pressed. With guesses left the design shows its own warning, as in the app
      if (!hub) return false; const left = C.todo(S.room).length; write('done', left); if (left && !cfg.loose) { early++; return false; } finish(); return true;
    },
    buzz(n) { const v = cfg.buzz === undefined ? n : cfg.buzz; if (v && !(cfg.late && typeof drawing !== 'undefined' && drawing)) navigator.vibrate && navigator.vibrate(v); },
    apart: h => !!cfg.tapFirst && h.t === 'wall' && TEST.wall !== h.id,               // this wall has not been tapped yet, so it does not move
    rawInk(c, X, Y) {                                                                 // the line exactly as the finger drew it
      const P = l => l.map(p => `${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('L'); return `${c.old ? `<path class="pen" d="M${P(c.old)}"/>` : ''}<path class="pen" style="stroke-linecap:round;stroke-linejoin:round" d="M${P(c.raw)}"/>`;
    }
  };
})();

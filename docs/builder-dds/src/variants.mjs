// What build.mjs changes in the test copies of the four designs. Each entry is [text in the design, text in the test copy]
// and must be found exactly once, so a change in a design that touches one of these places stops the build.
// The designs themselves (src/draw.html, face.html, thumb.html, doorway.html) stay as they are.

const buzz = ['navigator.vibrate && navigator.vibrate(n)', 'TEST.buzz(n)'];
const hideSettings = ['</style>', '#more{visibility:hidden}\n</style>'];                // units and magnets are chosen on the test page

export const COPIES = {
  draw: [
    buzz, hideSettings,
    ['const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(pack);\nhot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});',
      'TEST.boot({ start, state: room => ({ room, past: [], shaped: 1 }), show: () => { home(); refresh(); if (S.room) fit(true); } });'],
    ["save(); sheet = 'done'; paintSheet(); };", "save(); if (TEST.done()) return; sheet = 'done'; paintSheet(); };"],

    // number test: only the keypad, or only pulling
    ['function openPad(p) {\n', "function openPad(p) {\n  if (TEST.cfg.noKeys) { tell(p.o ? 'In this test, drag it.' : 'In this test, pull the wall.'); return; }\n"],
    ['function beginDrag(h, sx, sy) {\n', "function beginDrag(h, sx, sy) {\n  if (TEST.cfg.noPull && h.t === 'wall') { tell('In this test, tap the number.'); return null; }\n"],

    // pen test: the same recognition, but the straight lines only show after the finger lifts
    ['c.sx = sx; c.sy = sy;\n  c.trail.push(q);', 'c.sx = sx; c.sy = sy;\n  if (TEST.cfg.late && !c.re) { c.raw.push(F); if (c.ready) return; }\n  c.trail.push(q);'],
    ['chain.sx = sx; chain.sy = sy; drawing = true; return true;', 'if (TEST.cfg.late && !chain.re) { chain.old = chain.pts.length > 1 || chain.end.x !== chain.pts[0].x || chain.end.y !== chain.pts[0].y ? [...chain.pts, chain.end].map(p => ({ ...p })) : null; chain.raw = [F]; }\n  chain.sx = sx; chain.sy = sy; drawing = true; return true;'],
    ['function finishRoom(p) {\n', 'function finishRoom(p) {\n  if (TEST.cfg.late && drawing) { chain.ready = p; return; }\n'],
    ['const c = chain; drawing = false; if (!c) return;', 'const c = chain; drawing = false; if (!c) return; if (c.ready) return finishRoom(c.ready);'],
    ["const c = chain, e = c.end, st = c.pts[0]; let h = '';", "if (TEST.cfg.late && drawing && !chain.re) return TEST.rawInk(chain, X, Y);\n  const c = chain, e = c.end, st = c.pts[0]; let h = '';"],
    ['if (drawing && chain) { const p = lastOf(chain)', 'if (drawing && chain && !TEST.cfg.late) { const p = lastOf(chain)'],
    ['} else if (chain && !chain.re) chain.pts.forEach(', '} else if (chain && !chain.re && !(TEST.cfg.late && drawing)) chain.pts.forEach('],

    // moving test: a wall has to be tapped before it can be pulled
    ["{ t: 'wall', id: el.dataset.w }) : hitTest(x, y)", "{ t: 'wall', id: el.dataset.w, num: 1 }) : hitTest(x, y)"],
    ["if (press.h.t === 'none' || press.h.t === 'num') {", "if (press.h.t === 'none' || press.h.t === 'num' || TEST.apart(press.h)) {"],
    ["else if (h.t === 'wall') openPad({ id: h.id, f: 'len' });", "else if (h.t === 'wall' && TEST.cfg.tapFirst && !h.num) { TEST.wall = h.id; sel = null; refresh(); tell('Now pull this wall.'); } else if (h.t === 'wall') openPad({ id: h.id, f: 'len' });"],
    ['else { sel = null; pad = null; ask = null; refresh(); }', 'else { TEST.wall = null; sel = null; pad = null; ask = null; refresh(); }'],
    ["const hot = pad && !pad.o ? [pad.id] : drag && drag.type === 'wall' ? drag.ids : [];", "const hot = pad && !pad.o ? [pad.id] : drag && drag.type === 'wall' ? drag.ids : TEST.wall ? [TEST.wall] : [];"]
  ],
  face: [
    buzz, hideSettings,
    ['const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(pack); hot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});',
      'TEST.boot({ start, state: room => ({ room, at: room.w[0].id, seen: [] }), show: () => { setTape(); refresh(); } });'],
    ['if (!S.t1) S.t1 = Date.now(); save(); grow(true); }', 'if (!S.t1) S.t1 = Date.now(); save(); if (TEST.done()) return; grow(true); }'],
    ['function openPad(n) { pad = {', "function openPad(n) { if (TEST.cfg.noKeys) { tell('In this test, slide the tape.'); return; } pad = {"]
  ],
  thumb: [
    buzz, hideSettings,
    ['const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(pack); hot && hot.ready ? hot.ready(start) : start(hot && hot.data || {});',
      "TEST.boot({ start, state: room => { const n = C.todo(room), w = C.walls(room)[0]; return { room, legs: [], turned: 1, foc: n.length ? { t: 'len', id: n[0] } : { t: 'walk', id: w.id, u: w.len / 2 } }; }, show: refresh });"],
    ["save(); refresh(); sheet = 'done'; paintSheet(); }", "save(); refresh(); if (TEST.done()) return; sheet = 'done'; paintSheet(); }"],
    ['function openPad(n) { pad = {', "function openPad(n) { if (TEST.cfg.noKeys) { tell('In this test, turn the wheel.'); return; } pad = {"]
  ],
  doorway: [
    buzz, hideSettings,
    ['const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(pack); hot && hot.ready ? hot.ready(begin) : begin(hot && hot.data || {});',
      'TEST.boot({ start: begin, state: room => ({ room, home: room.o[0].id }), show: () => { measure(); if (S.room && C.todo(S.room).length) onward(); } });'],
    ["function finish() { if (!S.t1) S.t1 = Date.now(); save(); sheet = 'done'; paintSheet(); }", "function finish() { if (!S.t1) S.t1 = Date.now(); save(); if (TEST.done()) return; sheet = 'done'; paintSheet(); }"]
  ]
};

// Every action of Room Lab E, and how a phone user reaches it in the default layout (tap to edit, U-29).
// Owner, 2026-12-26: "why can't I split the wall anymore?" (U-62, 2026-12-30: Split and Make one wall gave way to Add point and Delete point) and "What happened to the full test I asked for". Split had gone from a
// picked wall in tap to edit (U-29, Dec 25) and nothing failed, because the journeys ran in the older layout with buttons.
// This check fails when:
//  1. an action of act() is not in INVENTORY below (a new action has to be listed, with its route on a phone);
//  2. a control the layout with buttons shows in some state is missing from the default layout in that state, and the
//     inventory gives no other route for it that this check can prove works (or an owner's decision that removed it);
//  3. any route listed here does not work in the default layout.
// Real touch events on the built page (dist/room-lab-e.html), 414 x 810, like the owner's phone.
const fs = require('fs'), path = require('path');
const { open, chromium, load, SQ, at, on, carry, pieceTap, tapNum, lenOf, st, done } = require('./lab-kit.cjs');

/* action → how a phone user reaches it in tap to edit. 'tile' = a visible button in that state; anything else is a gesture the check
   below proves, or an owner decision. Keep this list in step with act() in src/lab.html: the check fails on any action left out. */
const INVENTORY = {
  undo: 'tile: undo row', redo: 'tile: undo row', tab: 'tile: the groups (Shape, Add, View, Snap, More)',
  done: 'tap an empty spot (U-29) [proved]', walk: 'removed by the owner (U-29: "including the other options for editing when I can just tap what I want to edit")',
  type: 'tap the number, or the picked thing again (U-29) [proved]', fix: 'tap the number on the plan [proved]',
  mag: 'tile: Snap group', thumb: 'tile: Settings', relearn: 'tile: Settings',
  see: 'tile: View group in 3D', pen: 'tile: Shape > Draw it', close: 'tile: Close the room, while drawing', penback: 'undo while drawing',
  main: 'removed by the owner (U-29: "[Type the wall left] button is unnecessary")', alt: 'removed with the next-step button (U-29)',
  keep: 'tile: Keep it as it was, after a clash', sink: 'tile: picked raised or sunken floor', del: 'tile: Delete on anything picked',
  ptadd: 'tile: Add point on a picked wall; the point goes where the wall was tapped (a ring shows it); the tile can be dragged onto a wall; also drag Shape > Point (U-62) [proved]', cut: 'tile: Slant on a picked corner (U-42); also drag Shape > Slant [proved]',
  square: 'tile: Make square on a picked corner that is not square', alone: 'tile: Move alone on a picked square corner',
  flip: 'tile: Turn on a picked door', ptdel: 'tile: Delete point, alone, on a picked point; Delete key does the same (U-62, test/points.cjs) [proved]',
  face: 'tap a wall in the large 3D view (U-28)', copy: 'tile: Copy on a picked door or window', paste: 'tile: Add > Paste after Copy',
  small: 'tile: small 3D above the plan', large: 'tap the small 3D, or View', wall: 'tile: View > a wall', plan: 'tile: Back to the plan', leave: 'tile: Back',
  turn: 'tile: turn buttons while facing a wall', down: 'swipe down on the buttons (U-36)', up: 'swipe up / the handle', fit: 'tile: fit the room',
  settings: 'tile: More > Settings', share: 'tile: More > Share', export: 'tile: More > Export', floors: 'tile: More > Floors', help: 'tile: ?', x: 'tile: close a sheet',
  unit: 'tile: Settings > units', look: 'tile: Settings', hand: 'tile: Settings', ui: 'tile: Settings > Layout (test)', gest: 'tile: Settings', loupe: 'tile: Settings',
  ukey: 'tile: Settings', panel: 'tile: Settings', pieces: 'tile: the pieces panel handle', away: 'tile: Settings', side: 'tile: Settings', again: 'tile: Settings > Start over',
  floor: 'tile: Floors sheet', newfloor: 'tile: Floors sheet', dropfloor: 'tile: Floors sheet', same: 'tile: Floors sheet', copytext: 'tile: Share sheet; Copy the address in the consulting popup (U-66)',
  'piece:door': 'drag or tap Add > Door [proved]', 'piece:window': 'drag or tap Add > Window [proved]', 'piece:level': 'drag or tap Add > Raised floor [proved]',
  'piece:slant': 'drag Shape > Slant onto a corner [proved]', 'piece:nook': 'drag or tap Shape > Nook [proved]', 'piece:corner': 'drag or tap Shape > Point (U-62; was Corner) [proved]',
  'piece:square': 'tile: Shape > Square', 'piece:l': 'tile: Shape > L shape', 'piece:u': 'tile: Shape > U shape', 'piece:t': 'tile: Shape > T shape',
  'drag:wall': 'pull a wall by the wall itself [proved]', 'drag:corner': 'pull a corner dot [proved]', 'drag:opening': 'slide a door or window along its wall [proved]',
  pquarter: 'tile: ¼ turn on a picked piano (U-59)', psize: 'tile: a size in the box at the top left of a picked grand or upright (U-59)', pdel: 'Delete on a picked piano (U-59; the tile is del)', pedit: 'tile: Edit in the box at the top left of a picked piano (U-59)', pfind: 'tile: Find my exact piano, in Edit (U-59)', pback: 'tile: Back to the sizes, in Find (U-59)', pok: 'tile: OK in a piano\'s Edit (U-59)', pgot: 'tile: a result in Find (U-59)', pmaker: 'tile: a maker in Find, after a serial number (U-59)',
  'piece:pi': 'drag or tap Add > Pianos > a piano (U-59) [proved]', 'drag:piano': 'slide a picked piano (U-59) [proved]', 'turn:bar': 'the bar under the room: tap an arrow, hold an arrow, slide anywhere on it (U-59) [proved]',
  'note:pad': 'U-64, 4 Mix: a shown note is a notepad on its wall; words from 2.4 times the zoom; tap opens it (Change, Delete); drag anywhere; stacks with a count; tap away keeps the words; in Share words and Export drawing (test/notes/*.cjs) [proved]',
  ceiling: 'tile: View > Ceiling shape opens the ceiling editor over the plan: 14 types, 4 add-ons, Plan goes back (U-67, test/ceiling-lab.cjs, test/ceiling/touch.cjs)',
  'consult:mail': 'consulting popup: Email us to owlacoustics@gmail.com, the address as text you can select, Copy the address, no call button (U-66, test/consult.cjs)', 'marks:none': 'no number carries a ? and no hint talks about one (U-66, test/no-marks.cjs)', 'hint:slide': 'Blueprint hints say drag it, never slide anywhere (U-66, test/slide-words.cjs)',
  'kinds:search': 'a search box under the list drop-down looks through Doors, Windows and Pianos at once (U-65, test/item12.cjs)',
  'piece:aw': 'drag or tap Add > Walls > Slant in the right list; dragged onto a corner or tapped, it cuts a corner (U-70, audit row 43, test/f-rows.cjs) [proved]', 'down:pick': 'with the buttons hidden, a tap picks a piece and shows its handles; they drag; the buttons stay hidden until Show buttons (U-70, audit row 33, test/f-rows.cjs)',
  'look:bp': 'the Blueprint look holds while drawing a room, in the which-size question (sizes in the warning colour) and facing a wall (thin ring handles, no ovals) (U-70, audit rows 58 and 31, test/f-rows.cjs)', 'level:one': 'a picked raised or sunken floor shows only the size the box is on (U-70, audit row 41, test/f-rows.cjs)', grid: 'tile: View > Grid turns the grid on or off, in the plan and in 3D; on by default, kept after a reload (owner, Dec 30; U-71, test/grid.cjs)', 'contrast:all': 'every text on 21 screens, light and dark, 360 and 414 wide, meets WCAG 2.1 AA (audit row 97, test/contrast-all.cjs)',
  'box:clear': 'no number on the plan sits under the size box at the top left, whatever is picked; a picked piano moves the room clear of it, above the turning bar (Dec 30, test/box-clear.cjs)', 'thumb:clear': 'while something moves, the numbers that change keep out from under the thumb, in Blueprint too (audit row 23, test/finger-lab.cjs)',
  'splitmark': 'Blueprint: a point in a straight wall shows as a short line across the wall with nothing picked (U-60); tap it, or press and drag it (U-58, test/split-mark.cjs)', 'pinch': 'two fingers zoom and move the plan; the only way to zoom (U-47, test/blueprint-match.cjs)', 'efield': 'a chip in the box at the top left picks which size of the picked thing to type (U-52, test/edit-box.cjs)', 'ebox': 'the feet box, the inches box (or the one box for angles and metric) at the top left opens the keys (U-52, test/edit-box.cjs)', 'showm': 'Show Measurement in the box: off hides that wall\'s number until it is picked (U-52, test/edit-box.cjs)', 'note': 'the note button in the box opens the wall\'s note (U-52, test/edit-box.cjs)', 'noteshow': 'Show on plan in the note: on stands it beside its wall, off keeps it to yourself (U-52, test/edit-box.cjs)', 'noteoff': 'Cancel in the note (U-52, test/edit-box.cjs)', 'notesave': 'Save in the note, one undo step (U-52, test/edit-box.cjs)', 'video': 'Save video in the 3D view\'s View group records a 14 s clip: circling, from above, from inside (test/video-clip.cjs)', 'cliphalt': 'Cancel while the video records (test/video-clip.cjs)', 'clipsave': 'Save video on the published page: the page\'s downloads capability asks the viewer, then saves room-3d.mp4 (test/video-clip.cjs runs the plain download link; the capability is only on the published page)', 'clipshare': 'Share video, where the phone can share files (test/video-clip.cjs)', 'oshow': 'Show Measurement for a picked door or window: on keeps its gap | width | gap line showing when it is not picked (U-53, test/doors-windows.cjs)', 'onote': 'the note button for a picked door or window (U-53, test/doors-windows.cjs)', 'omenu': 'Edit in the box opens the picked door or window\'s full menu (U-53, test/doors-windows.cjs)', 'mset': 'a choice row in the door/window menu: Style, Handle, Sill inside, Opening color in 3D, Tag (U-53, test/doors-windows.cjs)', 'mtick': 'an on/off row in the door/window menu: Closed in 3D, Sill outside, Arch, Blocks Visibility region, Show Measurement (U-53, test/doors-windows.cjs)', 'msplit': 'Leaf split in the menu of a door or double door (U-53, test/doors-windows.cjs)', 'msize': 'a size row in the menu (top, bottom, height, sill depth) opens the feet and inches keys and comes back to the menu (U-53, test/doors-windows.cjs)', 'mcancel': 'Cancel in the menu drops every change made there (U-53, test/doors-windows.cjs)', 'mok': 'OK in the menu keeps the changes as one undo step (U-53, test/doors-windows.cjs)', 'give': 'when typed sizes clash, the box lists the walls that can give; a tap picks one (U-52)', 'split-drag': 'drag the Split tile of a picked wall onto a wall to split it there; tap still splits in the middle (U-51, test/owner-dec28.cjs)', 'halfway-mark': 'a tiny mark at the middle of every wall, into the room (U-51, test/owner-dec28.cjs)', 'drop-keeps-zoom': 'a piece or room let go keeps the zoom and slides into view (U-50, test/one-finger-zoom.cjs)', 'fmt:inches': 'every size of a foot or more says its inches, 15′ 0″ (U-49, test/inches.cjs)', 'snap:square': 'a pulled corner catches 90°, 270° and 180° at itself and both neighbours; the turning handle squares a wall to the screen (U-48, test/square-snap.cjs)', 'edge-slide': 'held at the screen edge the view slides at the same zoom and the wall keeps growing (U-47, replaces U-40, test/blueprint-match.cjs)',
  'dot:corner': 'one 28 px dot on every corner that can move, 48 px or more to the touch; press and slide it (U-44, test/edits-lab.cjs)', 'snap:90': 'a corner catches 90° and shows a square mark (U-43, test/edits-lab.cjs)', 'carry:preview': 'a carried piece marks its drop spot and draws what it adds (U-43, test/edits-lab.cjs)',
  style: 'tile: Settings > Measurements and handles (U-45)', rot90: 'tile: Turn 90° on a picked room (U-45, Floor Plan Creator style)',
  'fpc:chains': 'always on in the Floor Plan Creator style: chained lines outside every side, thickness | inside length | thickness (U-45, test/fpc-lab.cjs)', 'fpc:handles': 'tap a corner, a wall or the room middle: its handles appear; nothing picked, none (U-45, test/fpc-lab.cjs)', 'fpc:turn': 'pull the round handle below a picked room; catches every 15° (U-45, test/fpc-lab.cjs)', 'fpc:pan': 'drag on empty canvas moves the view (U-45, test/fpc-lab.cjs)', 'fpc:3dpan': 'two fingers move the 3D view (U-45, test/fpc-lab.cjs)', 'fpc:thickness': 'tap a thickness number on a chained line and type it (U-45, test/fpc-lab.cjs)', 'fpc:blueprint': 'the look of the Floor Plan Creator style: navy lines, numbers on the line, short pieces faint, dots at breaks, angle arcs, ring handles, AREA label in a clear spot, thickness in the room when no line carries it (U-46, test/fpc-lab.cjs)', 'fpc:thickness-room': 'tap "walls 4½″" in a room with no thickness piece on its lines and type it (U-46, test/fpc-lab.cjs)'
};
/* controls the layout with buttons has that tap to edit replaces with a route above; anything else missing fails */
const REPLACED = { type: 1, done: 1, walk: 1, main: 1, alt: 1 };

const acts = () => { const s = fs.readFileSync(path.join(__dirname, '../src/lab.html'), 'utf8'), i = s.indexOf('function act(name)'), j = s.indexOf('\nfunction ', i + 10); return [...new Set([...s.slice(i, j).matchAll(/case '([a-z]+)'/g)].map(m => m[1]))]; };
const norm = a => a.split(':')[0];

/* the states a phone user meets; each sets up a fresh page */
const L = 'P.shape("l")';
const STATES = [
  ['nothing picked, Shape', SQ, async h => {}],
  ['Add group', SQ, async h => h.ev(() => __t.act('tab:add'))],
  ['a piano picked (U-59)', SQ, async h => h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); document.querySelector('[data-piece="pi:parlor"]').click(); })],
  ['View group', SQ, async h => h.ev(() => __t.act('tab:view'))],
  ['Snap group', SQ, async h => h.ev(() => __t.act('tab:snap'))],
  ['More group', SQ, async h => h.ev(() => __t.act('tab:more'))],
  ['a wall picked (L room)', L, async h => h.ev(() => { __t.sel = { t: 'w', id: __t.P.walls(__t.room())[0].id }; __t.refresh(); })],
  ['a square corner picked', L, async h => h.ev(() => { __t.sel = { t: 'c', id: __t.room().p[0].id }; __t.refresh(); })],
  ['a slanted corner picked', SQ, async h => h.ev(() => { __t.sel = { t: 'c', id: __t.room().p[0].id }; __t.act('cut'); const r = __t.room(), p = r.p.find((p, i) => Math.abs(__t.P.angle(r, i) % 180 - 90) > 1 && Math.abs(__t.P.angle(r, i) - 180) > 1); __t.sel = { t: 'c', id: p.id }; __t.refresh(); })],
  ['a point picked (after Add point)', SQ, async h => h.ev(() => { __t.sel = { t: 'w', id: __t.P.walls(__t.room())[0].id }; __t.refresh(); __t.act('ptadd'); })],
  ['a door picked', SQ, async h => h.ev(() => { const r = __t.room(), g = __t.P.addOpening(r, 'door', __t.P.walls(r)[0].id, 60, {}); __t.F().room = g.room; __t.sel = { t: 'o', id: g.room.o[g.room.o.length - 1].id }; __t.refresh(); })],
  ['a window picked', SQ, async h => h.ev(() => { const r = __t.room(), g = __t.P.addOpening(r, 'window', __t.P.walls(r)[1].id, 50, {}); __t.F().room = g.room; __t.sel = { t: 'o', id: g.room.o[g.room.o.length - 1].id }; __t.refresh(); })],
  ['a wall being typed', SQ, async h => h.ev(() => { __t.sel = { t: 'w', id: __t.P.walls(__t.room())[0].id }; __t.act('type'); })],
  ['large 3D', SQ, async h => h.ev(() => __t.act('large'))],
  ['facing a wall', SQ, async h => h.ev(() => { __t.act('large'); __t.sel = { t: 'w', id: __t.P.walls(__t.room())[0].id }; __t.act('face'); })],
  ['drawing by finger', SQ, async h => h.ev(() => __t.act('pen'))],
  ['Settings sheet', SQ, async h => h.ev(() => __t.act('settings'))],
  ['Floors sheet', SQ, async h => h.ev(() => __t.act('floors'))],
  ['Share sheet', SQ, async h => h.ev(() => __t.act('share'))],
  ['Export sheet', SQ, async h => h.ev(() => __t.act('export'))],
];
const controls = h => h.ev(() => [...new Set([...document.querySelectorAll('[data-act],[data-piece]')].filter(b => { const r = b.getBoundingClientRect(); if (!r.width || !r.height || b.closest('[hidden]')) return false; const c = getComputedStyle(b); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity === 0) return false; return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }).map(b => b.dataset.act ? b.dataset.act.split(':')[0] : 'piece:' + b.dataset.piece))]);

async function stateRun(browser, ui, [name, code, set]) {
  const h = await open('room-lab-e', [414, 810], { browser, calm: true });
  try { await load(h, code); await h.ev(u => { __t.S.ui = u; __t.refresh(); }, ui); await h.wait(150); await set(h); await h.wait(400); return { c: await controls(h), err: h.errors[0] }; }
  catch (e) { return { c: [], err: String(e.message).slice(0, 160) }; } finally { await h.ctx.close().catch(() => {}); }
}

/* routes in tap to edit that are not a tile: each is done here with real touches */
const PROOFS = [
  ['tap the picked wall again types its size', async h => { await load(h, SQ, { set: false }); const p = await on(h, 0, 40); await h.tapAt(...p); await h.wait(60); await h.tapAt(...p); await h.wait(80); const s = await st(h); return s.typing === 'len' || 'typing: ' + s.typing; }],
  ['tap a wall number types it', async h => { await load(h, SQ, { set: false }); await tapNum(h, await lenOf(h, 0)); const s = await st(h); return s.typing === 'len' || 'typing: ' + s.typing; }],
  ['tap an empty spot ends a pick', async h => { await load(h, SQ, { set: false }); await h.tapAt(...await on(h, 0, 40)); await h.wait(60); const m = await on(h, 0, 90, 72); await h.tapAt(...m); await h.wait(80); const s = await st(h); return !s.sel || 'still picked: ' + s.sel; }],
  ['a typed size holds the wall by itself', async h => { await load(h, SQ, { set: false }); await tapNum(h, await lenOf(h, 0)); await h.ev(() => { for (const k of ['1', '6', 'ft', 'OK']) document.querySelector(`[data-key="${k}"]`).click(); }); await h.wait(120); const s = await h.ev(() => !!__t.room().w[0].set); return s || 'the typed wall is not held'; }],
  ['Add point on a picked wall', async h => { await load(h, SQ, { set: false }); const n = (await st(h)).len.length; await h.tapAt(...await on(h, 0, 40)); await h.wait(60); await h.tap('[data-act="ptadd"]'); const s = await st(h); return s.len.length === n + 1 || 'walls: ' + s.len.length; }],
  ['Delete point on a picked point', async h => { await load(h, SQ, { set: false }); const n = (await st(h)).len.length; await h.tapAt(...await on(h, 0, 40)); await h.wait(60); await h.tap('[data-act="ptadd"]'); await h.wait(500); await h.tap('[data-act="ptdel"]'); const s = await st(h); return s.len.length === n || 'walls: ' + s.len.length; }],
  ['Slant on a picked corner', async h => { await load(h, SQ, { set: false }); const n = (await st(h)).len.length; await h.tapAt(...await at(h, 1)); await h.wait(60); await h.tap('[data-act="cut"]'); const s = await st(h); return s.len.length === n + 1 || 'walls: ' + s.len.length; }],
  ['pull a wall by the wall itself', async h => { await load(h, SQ, { set: false }); const a = (await st(h)).len[0], p = await on(h, 1, 40), q = await on(h, 1, 40, -40); await h.drag([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], q], { wobble: 0 }); await h.wait(100); const b = (await st(h)).len[0]; return a !== b || 'the wall beside it is still ' + a; }],   /* pulled outward, so the walls at its ends grow */
  ['pull a corner dot', async h => { await load(h, SQ, { set: false }); const a = JSON.stringify((await st(h)).room.p[1]), p = await at(h, 1); await h.drag([p, [p[0] + 30, p[1] - 30]], { wobble: 0 }); const b = JSON.stringify((await st(h)).room.p[1]); return a !== b || 'the corner did not move'; }],
  ['slide a door along its wall', async h => { await load(h, SQ, { o: [['door', 0, 50]] }); const a = (await st(h)).room.o[0].pos, p = await on(h, 0, 50 + 18); await h.drag([p, [p[0] + 30, p[1]], [p[0] + 60, p[1]]], { wobble: 0 }); const b = (await st(h)).room.o[0].pos; return a !== b || 'the door did not move'; }],
  ...['door', 'window', 'level', 'nook'].map(k => [`tap Add/Shape > ${k}`, async h => { await load(h, SQ, { set: false }); const a = JSON.stringify((await st(h)).room); await pieceTap(h, k); await h.wait(120); const b = JSON.stringify((await st(h)).room); return a !== b || 'nothing added'; }]),
  ...['door', 'window', 'corner'].map(k => [`drag ${k} onto a wall`, async h => { await load(h, SQ, { set: false }); const a = JSON.stringify((await st(h)).room); await carry(h, k, await on(h, 2, 60)); await h.wait(150); const b = JSON.stringify((await st(h)).room); return a !== b || 'nothing added'; }]),
  ['tap Add > Walls > Slant', async h => { await load(h, SQ, { set: false }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'aw'; __t.refresh(); }); await h.tap('[data-piece="slant"]'); await h.wait(150); const n = await h.ev(() => __t.room().p.length); return n === 5 || 'corners: ' + n; }],
  ['drag Slant in from the Walls list', async h => { await load(h, SQ, { set: false }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'aw'; __t.refresh(); }); const a = await h.mid('#kinds [data-piece="slant"]'), c = await at(h, 1); await h.drag([a, [a[0] - 40, a[1]], [c[0] - 30, c[1] + 30]], { step: 14 }); await h.wait(150); const n = await h.ev(() => __t.room().p.length); return n === 5 || 'corners: ' + n; }],
  ['tap Add > Pianos > Parlor', async h => { await load(h, SQ, { set: false }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); }); await h.tap('[data-piece="pi:parlor"]'); await h.wait(150); const n = await h.ev(() => (__t.room().pi || []).length); return n === 1 || 'pianos: ' + n; }],
  ['drag a piano in from the Pianos list', async h => { await load(h, SQ, { set: false }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); }); const a = await h.mid('[data-piece="pi:console"]'), c = await on(h, 2, 90, 60); await h.drag([a, [a[0] - 40, a[1]], c], { step: 14 }); await h.wait(150); const n = await h.ev(() => (__t.room().pi || []).length); return n === 1 || 'pianos: ' + n; }],
  ['slide a piano', async h => { await load(h, SQ, { set: false }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); document.querySelector('[data-piece="pi:baby"]').click(); }); await h.wait(150); const a = await h.ev(() => { const p = __t.room().pi[0], c = __t.PI.middle(p), s = document.querySelector('#stage').getBoundingClientRect(); return [p.x, __t.X(c.x) + s.x, __t.Y(c.y) + s.y]; }); await h.drag([[a[1], a[2]], [a[1] - 15, a[2]], [a[1] - 30, a[2]]], { wobble: 0 }); await h.wait(150); const b = await h.ev(() => __t.room().pi[0].x); return b < a[0] - 5 || 'x ' + a[0] + ' → ' + b; }],
  ['turn a piano with the bar (tap, hold, slide)', async h => { await load(h, SQ, { set: false }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('tab:add'); __t.S.cat = 'pi'; __t.refresh(); document.querySelector('[data-piece="pi:baby"]').click(); }); await h.wait(150); const a = () => h.ev(() => Math.round(__t.room().pi[0].a)); const a0 = await a(); await h.tap('#pbar [data-spin="1"]'); await h.wait(150); const a1 = await a(); const r = await h.mid('#pbar [data-spin="1"]'); await h.T('touchStart', [r]); await h.wait(900); await h.T('touchEnd', []); await h.wait(150); const a2 = await a(); const m = await h.mid('#pstrip'); await h.drag([m, [m[0] - 30, m[1]], [m[0] - 60, m[1]]], { step: 6, wobble: 0 }); await h.wait(150); const a3 = await a(); return a1 !== a0 && a2 !== a1 && a3 !== a2 || [a0, a1, a2, a3].join(' → '); }],
  ['drag Slant onto a corner', async h => { await load(h, SQ, { set: false }); const a = (await st(h)).len.length, c = await at(h, 1); await carry(h, 'slant', [c[0] - 12, c[1] + 12]); await h.wait(150); const b = (await st(h)).len.length; return b === a + 1 || 'walls: ' + b; }],
];

(async () => {
  const browser = await chromium.launch(); let bad = 0; const line = (ok, t) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  /* 1. every action is in the inventory */
  const all = acts(), left = all.filter(a => !INVENTORY[a]); line(!left.length, `every action of the builder is in the inventory (${all.length} actions)${left.length ? ': missing ' + left.join(', ') : ''}`);
  /* 2. nothing the layout with buttons can reach is lost in tap to edit */
  for (const s of STATES) {
    const [b, t] = await Promise.all([stateRun(browser, 'buttons', s), stateRun(browser, 'tap', s)]);
    if (b.err || t.err) { line(false, `${s[0]}: could not set up (${b.err || t.err})`); continue; }
    const lost = b.c.filter(a => !t.c.includes(a) && !REPLACED[norm(a)]), gone = b.c.filter(a => !t.c.includes(a) && REPLACED[norm(a)]);
    line(!lost.length, `${s[0]}: tap to edit shows ${t.c.length} controls${lost.length ? '; MISSING from tap to edit: ' + lost.join(', ') : ''}${gone.length ? '; replaced by a gesture: ' + [...new Set(gone.map(norm))].join(', ') : ''}`);
  }
  /* 3. the routes that are not tiles work */
  for (const [name, fn] of PROOFS) {
    const h = await open('room-lab-e', [414, 810], { browser, calm: true }); let r; try { r = await fn(h); } catch (e) { r = String(e.message).slice(0, 160); } if (h.errors.length) r = 'script error: ' + h.errors[0]; await h.ctx.close().catch(() => {});
    line(r === true, `tap to edit: ${name}${r === true ? '' : ' — ' + r}`);
  }
  await browser.close();
  console.log(`\n== inventory: ${Object.keys(INVENTORY).length} entries; ${bad ? bad + ' failed' : 'every action reachable in the default layout'}`);
  if (bad) process.exit(1);
})();

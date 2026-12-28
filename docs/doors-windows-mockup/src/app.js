{
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], D = DW, { esc, fmt, type, title } = D;
const IC = { undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', edit: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', del: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', open: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.700-1.500', turn: 'M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', note: 'M5 4h14v10.500L13.500 20H5zM13.500 20v-5.500H19M8.500 8.500h7M8.500 12h4', x: 'M6 6l12 12M18 6 6 18', back: 'M8.500 6H20v12H8.500L3 12zM11.500 9.500l5 5M16.500 9.500l-5 5', clear: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', sq: 'M4 5h16v14H4z', slant: 'M4 5h9l7 6v8H4z' };
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`, tick = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
const pen = document.createElement('canvas').getContext('2d'), known = new Map(), measure = (t, px, wt) => { const k = px + '|' + wt + '|' + t; if (!known.has(k)) { pen.font = `${wt} ${px}px Figtree,"OWL Signs",sans-serif`; known.set(k, pen.measureText(t).width); } return known.get(k); };
const NOTE = 40, low = o => title(o).toLowerCase(), stage = $('#stage'), chart = $('#chart'), list = $('#list'), box = $('#box'), keys = $('#keys'), veil = $('#veil'), hintEl = $('#hint');

const start = () => ({ square: [D.make('window', { w: 0, pos: 24 }), D.make('door', { w: 1, pos: 62 })], odd: [D.make('window', { w: 2, pos: 30 })] });
const S = { tab: 'try', room: 'square', sets: start(), sel: null, others: 'stay', names: true, menu: 'fpc', last: {}, undo: [], redo: [], one: 'door' };
let cam = null, home = null, size = { w: 0, h: 0 }, g = null, T = null, M = null, noting = null, note = null, noteT = 0, shown = null;   // g: the finger's job, T: typing, M: the open menu, note: a message for the hint line
const W = () => D.walls(S.room), ops = () => S.sets[S.room], picked = () => ops().find(o => o.id === S.sel) || null;

/* ---------- changes, undo ---------- */
const pack = () => JSON.stringify([S.room, S.sets]);
function change(next, sel) { S.undo.push(pack()); if (S.undo.length > 100) S.undo.shift(); S.redo = []; S.sets = { ...S.sets, [S.room]: next }; if (sel !== undefined) S.sel = sel; for (const o of next) if (o.id === S.sel) S.last[o.k] = { wd: o.wd, up: o.up, ht: o.ht }; }
const put = o => change(ops().map(q => q.id === o.id ? o : q));
function walk(from, to, word) { if (!from.length) return tell('Nothing to ' + word + '.'); to.push(pack()); const [room, sets] = JSON.parse(from.pop()); S.room = room; S.sets = sets; if (!picked()) S.sel = null; noting = null; tell(''); }
function tell(t, warn) { note = t ? { t, warn } : null; clearTimeout(noteT); if (t) noteT = setTimeout(() => { note = null; hint(); }, warn ? 7000 : 4500); }

/* ---------- the picture ---------- */
const free = () => ({ x0: 0, y0: S.tab === 'try' ? 156 : 0, x1: size.w - list.offsetWidth, y1: size.h - 54 });
function refit() { home = D.fit(W(), free(), 50); cam = { ...home }; }
function draw() {
  if (!size.w || !cam) return; const f = free(), held = g && g.held ? g.held : null, all = g && g.ops ? g.ops : ops();
  shown = D.draw({ W: W(), ops: all, cam, w: size.w, h: size.h, free: { x0: 2, y0: 2, x1: f.x1 - 2, y1: size.h - 2 }, sel: S.sel, held, others: S.others, names: S.names, measure, block: box.hidden ? null : { x0: 0, y0: 0, x1: box.offsetLeft + box.offsetWidth, y1: box.offsetTop + box.offsetHeight } });
  chart.innerHTML = shown.svg; $('#fit').hidden = !(Math.abs(cam.s - home.s) > .02 || Math.hypot(cam.ox - home.ox + (home.px - cam.px) * home.s, cam.oy - home.oy + (home.py - cam.py) * home.s) > 6);
}
function tightText(o) { const r = D.room4(W(), g && g.ops ? g.ops : ops(), o); return r ? `${title(o)} needs ${fmt(r.need)} of wall ${r.both ? 'on both sides' : 'to slide along'}. There is ${fmt(r.have)}.` : ''; }
function hint() {
  let t, warn = false; const o = g && g.held && g.held.id && (g.ops || []).find(q => q.id === g.held.id), p = picked();
  if (g && g.t === 'new' && !g.held) t = g.none ? 'No wall has room for it.' : 'Let go here to cancel.';
  else if (o) { const s = g.held.hit; warn = !s && !!tightText(o); t = s ? s.say : warn ? tightText(o) : g.held.mode === 'grip' ? 'Drag across the wall or to the other end to turn it.' : g.held.mode === 'end' ? fmt(o.wd) + ' wide' : g.less ? `Made ${fmt(o.wd)} wide to fit.` : 'Let go to place it.'; }
  else if (note) { t = note.t; warn = note.warn; }
  else if (p) { const q = tightText(p); warn = !!q; t = q || (p.lockP && p.lockS ? 'Position and size are locked.' : p.lockP ? 'Position is locked.' : p.lockS ? 'Drag it to move it. Size is locked.' : type(p.k).grip ? 'Drag it to move it. Arrows resize. The round one turns it.' : 'Drag it to move it. Arrows resize.'); }
  else t = 'Drag a door or window left into the room.';
  hintEl.textContent = t; hintEl.classList.toggle('warn', warn);
}
const tile = (act, i, t, more = '') => `<button class="tile" data-act="${act}" ${more}>${ic(i)}${t}</button>`;
function dock() {
  $('[data-act=undo]').setAttribute('aria-disabled', !S.undo.length); $('[data-act=redo]').setAttribute('aria-disabled', !S.redo.length); const o = picked();
  $('#row2').innerHTML = o ? tile('turn', 'turn', 'Turn', `aria-disabled="${!type(o.k).turns || o.lockP}"`) + tile('copy', 'copy', 'Copy') + tile('lockP', o.lockP ? 'lock' : 'open', 'Position', `aria-pressed="${o.lockP}"`) + tile('lockS', o.lockS ? 'lock' : 'open', 'Size', `aria-pressed="${o.lockS}"`) + tile('del', 'del', 'Delete').replace('"tile"', '"tile red"')
    : tile('room:square', 'sq', 'Square room', `aria-pressed="${S.room === 'square'}"`) + tile('room:odd', 'slant', 'Slanted room', `aria-pressed="${S.room === 'odd'}"`) + tile('clear', 'clear', 'Clear', `aria-disabled="${!ops().length}"`);
}
/* a size as two boxes, feet and inches, that never change each other */
function pair(f, v, src, small) {
  const live = T && T.f === f && T.src === src, p = D.parts(v), ft = live ? T.ft : String(p.ft), inch = live ? T.in + D.FR[T.fr] : String(D.inText(p)), b = (part, t, unit, word) => `<button class="eb${live && T.part === part ? ' on' + (T.fresh ? ' sel' : '') : ''}" data-num="${f}" data-part="${part}" data-src="${src}" aria-label="${NAMES[f]}, ${word}: ${t || 'empty'}. Tap to type"><b>${t}</b><i>${unit}</i></button>`;
  return b('ft', ft, 'ft', 'feet') + b('in', inch, 'in', 'inches');
}
const NAMES = { wd: 'Width', ht: 'Height', top: 'Top', up: 'Bottom', sillD: 'Sill depth', split: 'Leaf split' };
const check = (act, on, t) => `<button class="cb" data-act="${act}" role="checkbox" aria-checked="${!!on}"><u>${tick}</u>${t}</button>`;
function panel() {
  const o = picked(); box.hidden = !o || !!(g && g.held); if (box.hidden) return;
  if (noting) { if ($('#noteText')) return; box.innerHTML = `<div class="eh"><b>Note on the ${low(o)}</b></div><textarea id="noteText" maxlength="${NOTE}" aria-label="Note, up to ${NOTE} letters" placeholder="Write a note">${esc(noting.text)}</textarea><div class="eo"><span class="count" id="noteCount">${noting.text.length}/${NOTE}</span>${check('noteOn', noting.on, 'Show on chart')}</div><div class="eo"><button class="pill" data-act="noteNo">Cancel</button><button class="pill go" data-act="noteYes">Save</button></div>`; return; }
  box.innerHTML = `<div class="eh"><b>${title(o)}<small>width × height</small></b><button class="pill" data-act="menu">${ic('edit')}Edit</button></div><div class="sizes">${pair('wd', o.wd, 'box')}<span>×</span>${pair('ht', o.ht, 'box')}</div><div class="eo">${check('show', o.show, 'Show Measurement')}<button class="nb" data-act="note" aria-pressed="${!!o.note}" aria-label="${o.note ? 'Note: ' + esc(o.note) : 'Add a note'}">${ic('note')}</button></div>`;
}
function render() { panel(); draw(); dock(); hint(); pad(); $('#bin').hidden = !(g && g.t === 'new' && g.on); $('#bin').classList.toggle('over', !!(g && g.t === 'new' && g.on && !g.held && !g.none)); $$('[data-others]').forEach(b => b.setAttribute('aria-pressed', b.dataset.others === S.others)); $('#names').setAttribute('aria-checked', S.names); }

/* ---------- fingers on the room ---------- */
const spot = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, fingers = new Map(), buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch {} };
const along = (p, o) => { const w = W()[o.w], q = D.back(cam, p.x, p.y); return { d: (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy, z: (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny }; }, middle = p => { const o = picked(), a = along(p, o); return Math.abs(a.d - o.pos - o.wd / 2) * cam.s < 17; };   // the middle of a narrow piece is for moving it, not for its handles
function under(p) {   // the picked piece's handles first, then the pieces, the nearest one within a finger's reach
  if (shown && S.sel) { let best = null; for (const q of shown.pads) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d <= D.TOUCH && (!best || d < best.d)) best = { d, pad: q }; } if (best) return !(best.pad.t === 'end' && middle(p)) ? best : { o: picked(), ...along(p, picked()), pad: null }; if (D.onSymbol(W(), picked(), cam, p)) return { o: picked(), ...along(p, picked()), soft: 1 }; }
  let hit = null; for (const o of ops()) { const w = W()[o.w], q = D.back(cam, p.x, p.y), d = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy, z = (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny, side = Math.max(0, o.pos - d, d - o.pos - o.wd) * cam.s, deep = Math.max(0, z, -D.T - z) * cam.s, far = Math.max(side, deep) - (o.id === S.sel ? 4 : 0); if (far <= 20 && (!hit || far < hit.far)) hit = { far, o, d, z }; }
  return hit;
}
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('#box,#list,#mocks') || e.button > 0) return; if (noting) saveNote(); if (T) { if (!finish()) return; }
  const p = spot(e); fingers.set(e.pointerId, p); try { stage.setPointerCapture(e.pointerId); } catch {}
  if (fingers.size === 2) { const [a, b] = [...fingers.values()]; g = { t: 'pinch', cam: { ...cam }, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; return render(); }
  if (fingers.size > 2) return; const h = under(p); g = { t: 'press', id: e.pointerId, p, h, cam: { ...cam } };
});
function begin() {   // the finger has moved far enough: what is it doing?
  const { h, p } = g, o = picked();
  if (h && h.pad && o) { const lock = h.pad.t === 'end' ? o.lockS : o.lockP; if (lock) { tell(h.pad.t === 'end' ? 'Size is locked. Tap Size to unlock it.' : 'Position is locked. Tap Position to unlock it.', 1); g = { ...g, t: 'stuck' }; return render(); } const w = W()[o.w], q = D.back(cam, p.x, p.y), d = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy; g = { ...g, t: h.pad.t, was: o, ops: ops(), off: h.pad.t === 'end' ? (h.pad.i ? o.pos + o.wd : o.pos) - d : 0, held: { mode: h.pad.t, id: o.id, end: h.pad.i } }; return; }
  if (h && h.o && h.o.id === S.sel) { if (h.o.lockP) { tell('Position is locked. Tap Position to unlock it.', 1); g = { ...g, t: 'stuck' }; return render(); } g = { ...g, t: 'move', was: h.o, ops: ops(), grab: D.clamp((h.d - h.o.pos) / h.o.wd, 0, 1), held: { mode: 'move', id: h.o.id } }; return; }
  g = { ...g, t: 'pan' };
}
stage.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return; const p = spot(e); fingers.set(e.pointerId, p); if (!g) return;
  if (g.t === 'pinch') { const [a, b] = [...fingers.values()]; if (!b) return; const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, s = D.clamp(g.cam.s * Math.hypot(a.x - b.x, a.y - b.y) / g.d, .4, 9), q = D.back(g.cam, g.m.x, g.m.y); cam = { s, px: q.x, py: q.y, ox: m.x, oy: m.y }; return draw(); }
  if (e.pointerId !== g.id) return; if (g.t === 'press') { if (Math.hypot(p.x - g.p.x, p.y - g.p.y) < 7) return; begin(); }
  if (g.t === 'pan') { cam = { ...g.cam, ox: g.cam.ox + p.x - g.p.x, oy: g.cam.oy + p.y - g.p.y }; return draw(); }
  if (g.t === 'move') carry(p, g.was, g.was.wd, g.grab); else if (g.t === 'end' || g.t === 'grip') handle(p); else return; render();
});
function carry(p, o, want, grab) {
  const r = D.slide(W(), ops(), o, D.back(cam, p.x, p.y), want, grab, cam.s, g.held && g.held.hit, o.lockS); g.none = !r; if (!r) { g.held = null; g.ops = null; return; }
  const all = ops(), was = g.held && g.held.hit; g.o = r.o; g.less = r.less; g.ops = all.some(q => q.id === o.id) ? all.map(q => q.id === o.id ? r.o : q) : [...all, r.o]; g.held = { mode: g.t, id: o.id, hit: r.hit }; if (r.hit && (!was || was.key !== r.hit.key)) buzz();
}
function handle(p) {
  const w = W()[g.was.w], q = D.back(cam, p.x, p.y), d = (q.x - w.a.x) * w.ux + (q.y - w.a.y) * w.uy, z = (q.x - w.a.x) * w.nx + (q.y - w.a.y) * w.ny, was = g.held.hit, r = g.t === 'end' ? D.pull(W(), ops(), g.was, g.held.end, d + g.off, cam.s, was) : { o: D.turnTo(g.o || g.was, d, z), hit: null };
  if (r.hit && (!was || was.key !== r.hit.key)) buzz(); g.o = r.o; g.ops = ops().map(k => k.id === r.o.id ? r.o : k); g.held = { ...g.held, hit: r.hit, x: p.x, y: p.y };
}
function lift(e, off) {
  if (!fingers.has(e.pointerId)) return; fingers.delete(e.pointerId); if (!g) return;
  if (g.t === 'pinch') { g = fingers.size ? { t: 'stuck' } : null; return render(); } if (g.t === 'stuck' && fingers.size) return; if (g.id !== undefined && e.pointerId !== g.id) return;
  const k = g; g = null; if (off) return render();
  if (k.t === 'press') { const h = k.h; if (h && h.o && !h.soft) S.sel = h.o.id; else if (!(h && h.pad)) S.sel = null; tell(''); return render(); }
  if (k.o && JSON.stringify(k.o) !== JSON.stringify(k.was)) { change(ops().map(q => q.id === k.o.id ? k.o : q), k.o.id); const t = tightText(k.o); tell(t || (k.less ? `Made ${fmt(k.o.wd)} wide to fit.` : ''), !!t || k.less); }
  render();
}
stage.addEventListener('pointerup', e => lift(e)); stage.addEventListener('pointercancel', e => lift(e, 1));
stage.addEventListener('wheel', e => { if (e.target.closest('#list,#box')) return; e.preventDefault(); const p = spot(e), q = D.back(cam, p.x, p.y); cam = { s: D.clamp(cam.s * Math.exp(-e.deltaY / 500), .4, 9), px: q.x, py: q.y, ox: p.x, oy: p.y }; draw(); }, { passive: false });
stage.addEventListener('contextmenu', e => e.preventDefault());

/* a quick tap on a button that lies on the room, right after a drag there, can miss its click: take it from the finger itself */
for (const q of ['#mocks', '#box']) { let at = null; const e0 = $(q); e0.addEventListener('touchstart', e => { const t = e.changedTouches[0]; at = { x: t.clientX, y: t.clientY }; }, { passive: true }); e0.addEventListener('touchend', e => { const t = e.changedTouches[0], b = e.target.closest('button'); if (!b || !at || Math.hypot(t.clientX - at.x, t.clientY - at.y) > 12) return; e.preventDefault(); b.click(); }); }

/* ---------- out of the list ---------- */
let press = null, skip = false; const ghost = $('#ghost');
list.innerHTML = D.TYPES.map(t => `<button data-k="${t.k}" aria-label="${t.full || t.name}: drag it into the room, or tap to add it">${D.icon(t.k)}<span>${t.name}</span></button>`).join('');
const fresh = k => D.make(k, S.last[k]);
function take() { if (!press || press.on) return; if (noting) saveNote(); if (T && !finish()) { press = null; return; } press.on = true; skip = true; $$('.lit', list).forEach(b => b.classList.remove('lit')); g = { t: 'new', on: 1, k: press.k, was: fresh(press.k), held: null, id: press.id }; fingers.clear(); ghost.innerHTML = D.icon(press.k); buzz(); drag(press.x, press.y); }
function drag(x, y) {
  const r = stage.getBoundingClientRect(), l = list.getBoundingClientRect(), p = { x: x - r.left, y: y - r.top }; if (x < l.left && y > r.top && y < r.bottom && x > r.left) carry(p, g.was, g.was.wd, .5); else { g.held = null; g.ops = null; g.none = false; }
  ghost.hidden = !!g.held; ghost.style.transform = `translate(${x}px,${y}px)`; render();
}
list.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b || e.button > 0 || press) return; skip = false; press = { id: e.pointerId, k: b.dataset.k, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; b.classList.add('lit'); press.wait = setTimeout(take, 260); try { b.setPointerCapture(e.pointerId); } catch {} });
list.addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return; press.x = e.clientX; press.y = e.clientY; if (press.on) return drag(press.x, press.y); const dx = press.x - press.x0, dy = press.y - press.y0;
  if (dx < -8 && Math.abs(dx) > Math.abs(dy) * .8 || e.pointerType === 'mouse' && Math.hypot(dx, dy) > 5) take(); else if (Math.abs(dy) > 9) { clearTimeout(press.wait); $$('.lit', list).forEach(b => b.classList.remove('lit')); }
});
const endPress = (e, off) => {
  if (!press || e.pointerId !== press.id) return; clearTimeout(press.wait); $$('.lit', list).forEach(b => b.classList.remove('lit')); const on = press.on; press = null; if (!on) return; ghost.hidden = true; const k = g; g = null;
  if (off || !k || !k.held) { tell(k && k.none ? 'No wall has room for it.' : 'Cancelled.'); return render(); } change([...ops(), k.o], k.o.id); const t = tightText(k.o); tell(t || (k.less ? `Made ${fmt(k.o.wd)} wide to fit.` : ''), !!t || k.less); render();
};
list.addEventListener('pointerup', e => endPress(e)); list.addEventListener('pointercancel', e => endPress(e, 1)); list.addEventListener('contextmenu', e => e.preventDefault());
list.addEventListener('touchmove', e => { if (press && press.on && e.cancelable) e.preventDefault(); }, { passive: false });
list.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b || skip) { skip = false; return; } if (noting) saveNote(); if (T && !finish()) return; if (add(fresh(b.dataset.k)) === null) tell('No wall has room for it.', 1); render(); });
function add(o, whole) {   // a tap, or Copy: the middle of the widest free piece of wall (the picked piece's own wall first)
  let best = null; for (const w of W()) for (const [a, b] of D.spans(W(), ops(), w.i)) { const c = b - a + (S.sel && picked() && picked().w === w.i && b - a >= o.wd ? 1e4 : 0); if (b - a >= (whole ? o.wd - .01 : D.MINW) && (!best || c > best.c)) best = { c, w: w.i, a, b }; } if (!best) return null;
  const wd = Math.min(o.wd, best.b - best.a), n = { ...o, w: best.w, wd, pos: (best.a + best.b - wd) / 2 }; change([...ops(), n], n.id); const t = tightText(n); tell(t || (wd < o.wd - .01 ? `Made ${fmt(wd)} wide to fit.` : ''), !!t || wd < o.wd - .01); return n;
}

/* ---------- number keys ---------- */
const valOf = (o, f) => f === 'top' ? o.up + o.ht : o[f], subject = src => src === 'menu' ? M.o : picked();
function type2(f, part, src) {   // open a box: its text is marked, so the first key replaces it; the other box keeps what it has
  if (T && (T.f !== f || T.src !== src) && !commit()) return; const o = subject(src); if (!o) return; if (src === 'box' && o.lockS) { tell('Size is locked. Tap Size to unlock it.', 1); return render(); }
  if (T && T.f === f && T.src === src) { T.part = part; T.fresh = true; } else { const p = D.parts(valOf(o, f)); T = { f, src, part, ft: String(p.ft), in: p.in || !p.fr ? String(p.in) : '', fr: p.fr, pc: String(o.split), fresh: true, dirty: false }; } show();
}
const typed = () => T.f === 'split' ? +T.pc || 0 : (+T.ft || 0) * 12 + (+T.in || 0) + T.fr / 8;
function key(k) {
  T.bad = ''; const w = T.f === 'split' ? 'pc' : T.part, max = w === 'in' ? 3 : 2;
  if (/^\d$/.test(k)) { if (T.fresh) { T[w] = ''; if (w === 'in') T.fr = 0; } if (w === 'in' && T.fr && !T.fresh) T.fr = 0; T[w] = (T[w] === '0' ? '' : T[w]) + k; if (T[w].length > max) T[w] = T[w].slice(0, max); }
  else if (k === 'back') { if (T.fresh) { T[w] = ''; if (w === 'in') T.fr = 0; } else if (w === 'in' && T.fr) T.fr = 0; else T[w] = T[w].slice(0, -1); }
  else if (k === 'clear') { T[w] = ''; if (w === 'in') T.fr = 0; }
  else if (k[0] === 'f') { T.part = 'in'; const n = +k.slice(1); T.fr = T.fr === n ? 0 : n; if (T.fr && T.in === '0') T.in = ''; if (!T.fr && !T.in) T.in = '0'; }
  T.fresh = false; T.dirty = true; show();
}
function commit() {   // put the typed size in place, or say why not
  if (!T || !T.dirty) return true; const o = subject(T.src), v = typed(); if (Math.abs(v - valOf(o, T.f)) < .001) { T.dirty = false; return true; } let r;
  if (T.f === 'wd') r = D.setWidth(W(), ops(), o, v); else if (T.f === 'split') r = v >= 10 && v <= 90 ? { o: { ...o, split: v } } : { err: 'Between 10 and 90.' }; else if (T.f === 'sillD') r = v <= 36 ? { o: { ...o, sillD: v } } : { err: 'At most 3′.' }; else r = D.setUp(o, T.f, v);
  if (r.err) { T.bad = r.err; show(); return false; } if (T.src === 'menu') M.o = r.o; else { put(r.o); tell(''); } T.dirty = false; return true;
}
const finish = () => { if (!commit()) return false; T = null; show(); return true; };
function next() { const { f, src, part } = T, fields = src === 'box' ? ['wd', 'ht'] : rowsOf(M.o, S.menu).filter(k => NAMES[k]); if (part === 'ft') return type2(f, 'in', src); if (!commit()) return; const n = fields[(fields.indexOf(f) + 1) % fields.length]; T = null; type2(n, n === 'split' ? 'pc' : 'ft', src); }
function show() { if (M) menu(); render(); }
function pad() {
  keys.hidden = !T; veil.classList.toggle('keyed', !!T); if (!T) { keys.innerHTML = ''; veil.style.removeProperty('--kb'); return; }
  const frac = T.f !== 'split', roll = frac && +T.in >= 12, k = (id, t, c = '', more = '') => `<button class="k ${c}" data-key="${id}" ${more}>${t}</button>`, o = subject(T.src);
  keys.innerHTML = `<div id="kh"><b>${NAMES[T.f]}</b>${T.bad ? `<span class="bad" role="alert">${T.bad}</span>` : `<span class="eq">${frac ? (roll ? '= ' : '') + fmt(typed()) : (T.pc || '0') + ' %'}</span>`}<button data-key="cancel" aria-label="Leave it as it was">${ic('x')}</button></div>` + (frac ? `<div id="kf">${[1, 2, 3, 4, 5, 6, 7].map(n => k('f' + n, D.FR[n], '', `aria-label="${n} eighths" aria-pressed="${T.fr === n}"`)).join('')}</div>` : '') +
    `<div id="kd">${k(1, 1)}${k(2, 2)}${k(3, 3)}${k('back', ic('back'), '', 'aria-label="Delete the last one"')}${k(4, 4)}${k(5, 5)}${k(6, 6)}${k('clear', 'Clear', 'w')}${k(7, 7)}${k(8, 8)}${k(9, 9)}${k('next', T.part === 'ft' ? 'Inches' : 'Next', 'w')}<span></span>${k(0, 0)}<span></span>${k('ok', 'OK', 'ok')}</div>`;
  const h = keys.offsetHeight; veil.style.setProperty('--kb', h + 'px'); const on = $('.eb.on', veil); if (on && M) { const r = on.closest('.row').getBoundingClientRect(), top = $('.body', veil).getBoundingClientRect().top, end = innerHeight - h - 8; if (r.bottom > end) $('.body', veil).scrollTop += r.bottom - end; else if (r.top < top) $('.body', veil).scrollTop -= top - r.top; }
}
keys.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-key]'); if (!b || !T) return; const k = b.dataset.key; if (k === 'ok') finish(); else if (k === 'next') next(); else if (k === 'cancel') { T = null; show(); } else key(k); });

/* ---------- a piece's menu ---------- */
const CHOICE = { style: ['Solid door', 'French door'], handle: ['None', 'Left', 'Right', 'Bottom', 'Top'], sillIn: ['When 1′ 4″ to 4′ 11″ above floor', 'Always', 'No'], color: ['Half interior, half exterior', 'Same as interior', 'Same as exterior'] }, SEG = { state: ['Closed', 'Open'], mat: ['Solid', 'Hollow', 'Glass'] };
const LABEL = { top: ['Vertical position (top)', 'Top, from the floor'], up: ['Vertical position (bottom)', 'Bottom, from the floor'], ht: ['Height', 'Height'], split: ['Leaf split', 'Leaf split'], style: ['Style'], closed3d: ['Closed in 3D'], handle: ['Handle'], sillIn: ['Sill inside'], sillD: ['Sill depth'], sillOut: ['Sill outside'], color: ['Opening color in 3D'], blocks: ['Blocks “Visibility region” object'], tag: ['Tag'], note: ['Note', 'Note'], show: ['Show Measurement', 'Show Measurement'], arch: ['Arch', 'Arch'], state: ['', 'For sound, count it as'], mat: ['', 'Made of'] };
const rowsOf = (o, v) => type(o.k)[v === 'fpc' ? 'menu' : 'short'];
function rows(o, v, still) {
  return rowsOf(o, v).map(f => {
    const name = LABEL[f][v === 'fpc' ? 0 : 1], id = (still ? 's-' : 'm-') + f; let c, small = '';
    if (['top', 'up', 'ht', 'sillD'].includes(f)) c = `<div class="nums">${pair(f, valOf(o, f), still ? 'still' : 'menu')}</div>`;
    else if (f === 'split') { const live = T && T.f === f && T.src === 'menu' && !still; c = `<div class="nums"><button class="eb${live ? ' on' + (T.fresh ? ' sel' : '') : ''}" data-num="split" data-part="pc" data-src="menu" aria-label="Leaf split, percent"><b>${live ? T.pc : o.split}</b><i>%</i></button></div>`; if (o.k === 'door') small = 'No effect on a single door'; else if (v !== 'fpc') small = 'Left leaf’s share'; }
    else if (CHOICE[f]) c = `<select id="${id}" data-pick="${f}">${CHOICE[f].map((t, i) => { const val = f === 'sillIn' || f === 'color' ? String(i) : t; return `<option value="${val}"${o[f] === val ? ' selected' : ''}>${t}</option>`; }).join('')}</select>`;
    else if (SEG[f]) c = `<div class="seg" role="group" aria-label="${name}">${SEG[f].map(t => `<button data-set="${f}" data-val="${t}" aria-pressed="${o[f] === t}">${t}</button>`).join('')}</div>`;
    else if (f === 'tag') c = `<input type="text" id="${id}" data-text="tag" maxlength="24" value="${esc(o.tag)}">`;
    else if (f === 'note') c = `<div class="stack"><input type="text" id="${id}" data-text="note" maxlength="${NOTE}" value="${esc(o.note)}"><div class="under"><button class="cb" data-flip="noteOn" role="checkbox" aria-checked="${o.noteOn}"><u>${tick}</u>Show on chart</button><span class="count">${o.note.length}/${NOTE}</span></div></div>`;
    else c = `<button class="cb" data-flip="${f}" role="checkbox" aria-checked="${!!o[f]}" aria-label="${esc(name)}"><u>${tick}</u></button>`;
    const err = !still && T && T.src === 'menu' && T.f === f && T.bad ? `<span class="err">${T.bad}</span>` : '';
    return `<div class="row${f === 'sillIn' || f === 'color' ? ' wide' : ''}"><label${CHOICE[f] || f === 'tag' || f === 'note' ? ` for="${id}"` : ''}>${name}${small ? `<small>${small}</small>` : ''}</label>${c}${err}</div>`;
  }).join('');
}
const variant = () => `<div class="seg" role="group" aria-label="Which menu"><button data-menu="fpc" aria-pressed="${S.menu === 'fpc'}">As in your shots</button><button data-menu="short" aria-pressed="${S.menu === 'short'}">Shorter</button></div>`;
function menu() {
  veil.hidden = !M; if (!M) { veil.innerHTML = ''; return; } const at = $('.body', veil) ? $('.body', veil).scrollTop : 0;
  veil.innerHTML = `<section class="sheet" role="dialog" aria-modal="true" aria-label="${title(M.o)} settings"><header><h2>${title(M.o)} settings</h2>${variant()}</header><div class="body">${rows(M.o, S.menu)}<div class="pad"></div></div><footer><button class="pill go" data-act="ok">OK</button><button class="pill" data-act="cancel">Cancel</button></footer></section>`; $('.pad', veil).style.height = T ? '300px' : '0'; $('.body', veil).scrollTop = at;
}
function shut(ok) { if (ok) { if (T && T.src === 'menu') { if (!commit()) return; T = null; } const o = { ...M.o, note: M.o.note.trim(), tag: M.o.tag.trim() }; if (JSON.stringify(o) !== JSON.stringify(picked())) put(o); } else T = null; M = null; menu(); render(); const b = $('[data-act=menu]'); if (b) b.focus({ preventScroll: true }); }
veil.addEventListener('click', e => { e.stopPropagation();
  if (e.target === veil) { if (T) { finish(); return; } return shut(0); } const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.num) return type2(d.num, d.part, 'menu'); if (d.act === 'cancel') return shut(0); if (d.act === 'ok') return shut(1); if (T && !finish()) return;
  if (d.menu) { S.menu = d.menu; menu(); render(); } else if (d.flip) { M.o = { ...M.o, [d.flip]: !M.o[d.flip] }; menu(); } else if (d.set) { M.o = { ...M.o, [d.set]: d.val }; menu(); }
});
veil.addEventListener('change', e => { const f = e.target.dataset.pick; if (f) M.o = { ...M.o, [f]: e.target.value }; });
veil.addEventListener('input', e => { const f = e.target.dataset.text; if (!f) return; M.o = { ...M.o, [f]: e.target.value }; const c = e.target.closest('.row').querySelector('.count'); if (c) c.textContent = e.target.value.length + '/' + NOTE; });
veil.addEventListener('focusin', e => { if (T && e.target.matches('input,select')) { if (!commit()) return; T = null; pad(); $('.pad', veil).style.height = '0'; draw(); $$('.eb.on', veil).forEach(b => b.classList.remove('on', 'sel')); } });

/* ---------- buttons ---------- */
function saveNote() { const o = picked(), t = noting.text.replace(/\s+/g, ' ').trim().slice(0, NOTE), on = noting.on; noting = null; if (o && (o.note !== t || o.noteOn !== on)) put({ ...o, note: t, noteOn: !!t && on }); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || veil.contains(b) || keys.contains(b) || list.contains(b)) return; const d = b.dataset, a = d.act, o = picked();
  if (d.tab) return tab(d.tab); if (d.menu) { S.menu = d.menu; return stills(); } if (d.one) { S.one = d.one; return stills(1); }
  if (d.num && d.src === 'box') { if (noting) saveNote(); return type2(d.num, d.part, 'box'); } if (T && !finish()) return; if (noting && !/^note/.test(a || '')) saveNote();
  if (d.others) { S.others = d.others; return render(); } if (b.id === 'names') { S.names = !S.names; return render(); } if (b.id === 'fit') { refit(); return render(); } if (!a) return;
  if (b.getAttribute('aria-disabled') === 'true') { if (a === 'undo' || a === 'redo') tell('Nothing to ' + a + '.'); else if (a === 'turn' && o) tell(o.lockP ? 'Position is locked. Tap Position to unlock it.' : `A ${low(o)} is the same both ways.`, o.lockP); return render(); }
  if (a === 'undo') walk(S.undo, S.redo, a); else if (a === 'redo') walk(S.redo, S.undo, a); else if (a.startsWith('room:')) { if (a.slice(5) !== S.room) { S.undo.push(pack()); S.redo = []; S.room = a.slice(5); S.sel = null; refit(); tell(''); } } else if (a === 'clear') { change([], null); tell('Cleared. Undo brings them back.'); }
  else if (o) {
    if (a === 'menu') { M = { o: { ...o } }; menu(); const h = $('.sheet', veil); h.tabIndex = -1; h.style.outline = 'none'; h.focus({ preventScroll: true }); } else if (a === 'turn') { const n = D.turnNext(o); put(n); const t = tightText(n); tell(t, !!t); } else if (a === 'del') { change(ops().filter(q => q.id !== o.id), null); tell(title(o) + ' deleted. Undo brings it back.'); }
    else if (a === 'copy') { const { id, ...rest } = o, n = D.make(o.k, { ...rest, lockP: false, lockS: false }); if (add(n, 1) === null) tell('No wall has room for a copy.', 1); } else if (a === 'lockP' || a === 'lockS') { put({ ...o, [a]: !o[a] }); tell(''); } else if (a === 'show') put({ ...o, show: !o.show });
    else if (a === 'note') { noting = { text: o.note, on: o.note ? o.noteOn : true }; box.innerHTML = ''; render(); const t = $('#noteText'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); return; } else if (a === 'noteOn') { noting.on = !noting.on; b.setAttribute('aria-checked', noting.on); return; } else if (a === 'noteNo') noting = null; else if (a === 'noteYes') saveNote();
  }
  render();
});
box.addEventListener('input', e => { if (e.target.id === 'noteText' && noting) { noting.text = e.target.value.slice(0, NOTE); $('#noteCount').textContent = noting.text.length + '/' + NOTE; } });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea,select')) { if (e.key === 'Escape' && noting) { noting = null; render(); } if (e.key === 'Enter' && noting) { e.preventDefault(); saveNote(); render(); } return; }
  if (T) { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('back'); else if (e.key === 'Tab') next(); else if (e.key === 'Enter') finish(); else if (e.key === 'Escape') { T = null; show(); } else return; return e.preventDefault(); }
  if (M) { if (e.key === 'Escape') shut(0); if (e.key === 'Tab') { const f = $$('button,input,select', veil), i = f.indexOf(document.activeElement), n = i < 0 ? (e.shiftKey ? f.length - 1 : 0) : i + (e.shiftKey ? -1 : 1); if (i < 0 || n < 0 || n >= f.length) { e.preventDefault(); f[(n + f.length) % f.length].focus(); } } return; }
  if (S.tab !== 'try') return; const z = e.ctrlKey || e.metaKey, o = picked(), k = e.key.toLowerCase(); if (z && k === 'z') { walk(e.shiftKey ? S.redo : S.undo, e.shiftKey ? S.undo : S.redo, e.shiftKey ? 'redo' : 'undo'); e.preventDefault(); return render(); }
  if (!o) return; if (e.key === 'Escape') { S.sel = null; render(); } else if (e.key === 'Delete' || e.key === 'Backspace') { change(ops().filter(q => q.id !== o.id), null); render(); } else if (/^Arrow/.test(e.key) && !o.lockP) { const w = W()[o.w], v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], c = Math.sign(v[0] * w.ux + v[1] * w.uy), [x, y] = D.spanOf(W(), ops(), o); if (c) { put({ ...o, pos: D.clamp(o.pos + c * (e.shiftKey ? 6 : .5), x, y - o.wd) }); e.preventDefault(); render(); } }
});

/* ---------- the pages of stills ---------- */
function tab(t) { if (noting) saveNote(); T = null; S.tab = t; $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t)); for (const k of ['try', 'types', 'diff']) $('#' + k).hidden = k !== t; if (t === 'types') stills(1); if (t === 'diff') diff(); render(); }
$('#pick').innerHTML = D.TYPES.map(t => `<button role="tab" data-one="${t.k}">${D.icon(t.k)}<span>${t.name}</span></button>`).join('');
const svg = (k, held, w) => { const r = D.still(k, held, w, measure, S.others, S.names); return `<svg class="chart" style="width:${w}px;height:${r.h}px;display:block;margin:0 auto" role="img" aria-label="${title({ k })} ${held ? 'held' : 'let go'}">${r.svg}</svg>`; };
function stills(top) {
  const page = $('#types'), was = page.scrollTop, t = type(S.one), wide = page.clientWidth; if (!wide) return; const col = wide >= 1020 ? 3 : wide >= 640 ? 2 : 1, w = Math.floor((Math.min(1180, wide) - 24 - 14 * (col - 1)) / col) - 2, i = D.TYPES.indexOf(t), sw = Math.min(w, 460);
  $$('#pick button').forEach(b => b.setAttribute('aria-selected', b.dataset.one === t.k)); const b = $('#pick [aria-selected=true]'); if (top) $('#pick').scrollLeft = b.offsetLeft - wide / 2 + b.offsetWidth / 2;
  $('#one').innerHTML = `<div class="name"><h2>${t.full || t.name}</h2>${t.src ? `<span class="tag">${t.src}</span>` : ''}${t.guess ? '<span class="tag guess">Menu is a guess</span>' : ''}<p class="fine">${t.about}</p></div><div class="three">
    <article class="card"><h3>1. Held <small>finger still down</small></h3><div class="shot">${svg(t.k, true, sw)}</div></article><article class="card"><h3>2. Let go <small>on the wall</small></h3><div class="shot">${svg(t.k, false, sw)}</div></article>
    <article class="card"><h3>${t.full || t.name} settings</h3>${variant()}<div class="rows" inert>${rows(D.make(t.k, { note: '' }), S.menu, 1)}</div></article></div><div class="top" style="display:flex;gap:8px;justify-content:space-between"><button class="pill" data-one="${D.TYPES[(i + 11) % 12].k}">‹ ${D.TYPES[(i + 11) % 12].name}</button><button class="pill" data-one="${D.TYPES[(i + 1) % 12].k}">${D.TYPES[(i + 1) % 12].name} ›</button></div>`;
  page.scrollTop = top ? 0 : was;
}
function diff() {
  const A = [['Piece', 'Plain colors', 'Blue, with an outline'], ['Its name', 'Beside it', 'In the box, top left'], ['Handles', 'None', 'Arrows at both ends, plus the round one'], ['Wall lines', 'Fade back', 'Back to normal'], ['Dashed line', 'Shows while its middle or an edge lines up', 'Gone'], ['Numbers on that wall', 'Gap, width, gap. They change as you move', 'Stay. The width turns into the badge'], ['Numbers outside', 'Stay', 'Stay, or hide with the switch'], ['Box, top left', 'Hidden', 'Name, sizes, Edit, Show Measurement, note'], ['Buttons', 'Unchanged', 'Turn, Copy, Position, Size, Delete'], ['Undo', 'Nothing yet', 'One step'], ['View', 'Never moves', 'Never moves']];
  $('#lists').innerHTML = `<h2>Held, then let go</h2><table><thead><tr><th></th><th>Held</th><th>Let go</th></tr></thead><tbody>${A.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>
    <h2>Handles</h2><p class="fine">They show when a piece is let go or tapped, never while it is carried. While you pull one, only that one shows. Every type has a two-way arrow at each end that changes the width.</p><table><thead><tr><th>Type</th><th>Round handle</th><th>Dragging it</th></tr></thead><tbody>${D.TYPES.map(t => `<tr><th>${t.full || t.name}</th><td>${t.grip || 'None'}</td><td>${!t.turns ? '' : t.k === 'pocket' ? 'Swaps the end it slides into' : t.turns === 4 ? 'Flips the side, swaps the end' : 'Flips the side'}</td></tr>`).join('')}</tbody></table>
    <h2>What it catches on</h2><table><tbody>${[['Middle of the wall', 'Dashed line'], ['An edge on the middle', 'Dashed line'], ['In line with a piece on another wall', 'Dashed line'], ['Same gap on both sides', 'The two numbers match'], ['A corner or the next piece', 'It sits flush']].map(r => `<tr><th style="width:55%">${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</tbody></table>`;
}

/* ---------- start ---------- */
$('[data-act=undo]').innerHTML = ic('undo'); $('[data-act=redo]').innerHTML = ic('redo'); $('#fit').innerHTML = ic('fit'); $('#names').innerHTML = `<u>${tick}</u>Names`;
new ResizeObserver(() => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || w === size.w && h === size.h) return; const turn = Math.abs(w - size.w) > 1 || !cam, typing = document.activeElement && document.activeElement.matches('input,textarea'); size = { w, h }; if (turn || !typing && Math.abs(h - (home ? home.h : h)) > 90) { refit(); home.h = h; } render(); }).observe(stage);
new ResizeObserver(() => { if (S.tab === 'types') stills(); }).observe($('#app'));
const state = () => ({ tab: S.tab, room: S.room, sets: S.sets, others: S.others, names: S.names, menu: S.menu, one: S.one }), wake = s => { if (!s || !s.sets) return; Object.assign(S, s); D.seen(Math.max(0, ...Object.values(S.sets).flat().map(o => +o.id.slice(1) || 0))); refit(); tab(S.tab); };
try { const hot = window.claude && window.claude.hot; if (hot) { hot.snapshot && hot.snapshot(state); if (hot.ready && hot.ready.then) hot.ready.then(wake); else if (hot.data) wake(hot.data); } } catch {}
document.fonts.ready.then(() => { known.clear(); Promise.all(['500 16px Figtree', '600 11px Figtree', '700 11px Figtree', '700 11px "OWL Signs"'].map(f => document.fonts.load(f, '1′'))).then(() => { known.clear(); render(); if (S.tab === 'types') stills(); }); });
window.mock = { S, D, get cam() { return cam; }, get shown() { return shown; }, get T() { return T; }, get M() { return M; }, get g() { return g; }, render, refit, tab, stills, reset() { S.sets = start(); S.undo = []; S.redo = []; S.sel = null; S.last = {}; S.room = 'square'; S.menu = 'fpc'; S.others = 'stay'; S.names = true; T = null; M = null; noting = null; tell(''); menu(); refit(); render(); } };
}

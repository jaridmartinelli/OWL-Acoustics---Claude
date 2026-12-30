/* ---------- U-67: ceiling types (owner, Dec 30 2026: "Need more ceiling types, add maybe 7 more starting with most common that we don't already have
   in usa homes"; build note /mnt/project-files/owl-builder/ceiling-types/BUILD_NOTE.md). View > Ceiling shape opens the mockup's editor (src/ceiling/) over the
   plan, on this room's own outline, doors and windows. A room keeps its ceiling in r.c; a room with none is Flat at r.h.v, so rooms saved before open
   unchanged. r.h.v stays the height of a Flat ceiling, or the highest point of any other, for the checks that read it. ---------- */
const CL = (() => {
  const host = $('#ceilHost'), cache = { key: '', B: null };
  let ui = null, on = false, last = null;
  const outline = r => r.p.map(p => [p.x, p.y]), win = o => o.kind === 'window';
  const holes = r => { const W = P.walls(r); return r.o.map(o => ({ k: win(o) ? 'window' : 'door', w: W.findIndex(w => w.id === o.wall), pos: o.pos, wd: o.width, up: o.up || 0, ht: o.tall, id: o.id })).filter(o => o.w >= 0); };
  const flatOf = r => ({ type: 'flat', dir: 90, sz: { flat: { h: r.h.v } }, set: r.h.set ? { 'flat.h': 1 } : {}, hide: {}, parts: [], n: 0 });
  const kept = r => r.c && CT.type(r.c.type) ? r.c : null;   /* a type this page does not know: drawn as flat, its data kept (build note) */
  const flatC = r => !kept(r) || r.c.type === 'flat';
  function stOf(r) {
    const c = kept(r); if (!c) return { ...flatOf(r), p: outline(r), o: holes(r) };
    const st = JSON.parse(JSON.stringify(c)); if (st.type === 'flat') { st.sz.flat = { h: r.h.v }; if (r.h.set) st.set['flat.h'] = 1; else delete st.set['flat.h']; }   /* Flat follows the height typed facing a wall */
    st.o = holes(r); const p = outline(r); if (!st.p || JSON.stringify(st.p) === JSON.stringify(p)) { st.p = p; return st; }
    try { return CT.toShape(st, p, st.o); } catch { return { ...flatOf(r), p, o: st.o }; }   /* the room changed shape: what no longer fits comes back in, as a guess */
  }
  const pack = st => { const { type, dir, sz, set, hide, parts, n, note } = JSON.parse(JSON.stringify(st)); return { type, dir, sz, set, hide: hide || {}, parts, n, ...(note ? { note } : {}), p: CT.poly(st) }; };   /* p: the outline it was set on, to refit it when the room changes */
  function built(r) { const st = stOf(r), key = JSON.stringify(st); if (cache.key !== key) { try { cache.B = CT.build(st); } catch { cache.B = null; } cache.key = key; } return cache.B; }
  const highest = B => B && B.topMost > 0 ? B.topMost : null;   /* not the lowest wall top: a door under the high side must not make the room fail its checks (a saved room that fails them is not opened) */
  function close() {
    if (!on) return; on = false; host.hidden = true; const r = room(), st = last; last = null;
    if (st) { const q = P.clone(r), B = CT.build(st), z = st.type === 'flat' ? st.sz.flat.h : highest(B);
      q.c = pack(st); if (z) q.h = { v: Math.round(z * 16) / 16, set: !CT.sizes(st, B, 0).some(e => e.guess && !e.calc) };
      for (const o of st.o) { const m = q.o.find(k => k.id === o.id); if (m) { m.pos = o.pos; m.up = o.up; m.tall = o.ht; } }   /* Move it and Cut to fit change the door or window itself */
      if (JSON.stringify(q) !== JSON.stringify(r)) commit(q); }   /* the whole visit is one undo step on the plan; inside, the editor has its own undo */
    refresh(); say('Back to the plan');
  }
  const bridge = { st: () => stOf(room()), change: st => { last = st; }, close, fresh: () => ({ ...flatOf(room()), p: outline(room()), o: holes(room()) }), isOpen: () => on };
  function open() {
    if (on) return; stopTyping(); sel = null; host.hidden = false; on = true;
    if (!ui) { const root = host.attachShadow({ mode: 'open' }); root.innerHTML = `<style>${CEIL_CSS}</style>${CEIL_HTML}`; ui = ceilMount(root, bridge); }
    last = null; ui.open(stOf(room())); refresh();
  }
  /* what goes out with Share and Export: the type and its sizes, each marked when it is still a guess */
  function words(r) { const c = kept(r); if (!c || c.type === 'flat') return null; const st = stOf(r), B = built(r); if (!B) return [`Ceiling: ${CT.type(c.type).name}`];
    const z = CT.sizes(st, B, 0).filter(e => !e.calc), one = e => `${e.name} ${fmt(e.v)}${e.guess ? ' (not measured yet)' : ''}`;
    return [`Ceiling: ${CT.type(c.type).name}${z.length ? '; ' + z.map(one).join('; ') : ''}`, ...(c.parts || []).map(o => `   ${CT.PARTS[o.k].name}`), ...(c.note && c.note.on && c.note.text ? [`   Note: ${c.note.text}`] : [])]; }
  function data(r) { const c = kept(r); if (!c) return r.c ? { unknown: r.c } : null; const st = stOf(r), B = built(r); return { type: c.type, name: CT.type(c.type).name, sizes: Object.fromEntries(CT.sizes(st, B, 0).map(e => [e.key, { name: e.name, v: e.v, measured: !e.guess, ...(e.calc ? { worked: true } : {}) }])), parts: c.parts || [], ...(B ? { air_ft3: Math.round(B.vol) } : {}) }; }
  const name = r => { const c = kept(r); return c ? CT.type(c.type).name : r.c ? 'Unknown' : 'Flat'; };
  return { open, close, stOf, built, flatC, name, words, data, get on() { return on; }, get ui() { return ui; }, pack };
})();

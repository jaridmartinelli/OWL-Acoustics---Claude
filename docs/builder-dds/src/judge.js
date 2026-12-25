/* Compares the room someone built with the room in the notes. No screen code in here.
   The plan may be turned round (you can start at any wall); a mirrored one is a mistake and is reported as one. */
const Judge = (() => {
  const C = typeof Core !== 'undefined' ? Core : require('./core.js'), OFF = .3;      // inches: anything closer counts as right

  // the walls in walking order: length, which way the next wall turns, and what is in it
  function list(room) {
    const n = room.w.length, at = C.index(C.walls(room));
    return room.w.map((w, i) => {
      const a = C.run(room, i), b = C.run(room, C.mod(i + 1, n)), k = at[w.id];
      return { len: Math.abs(a), turn: Math.sign(C.across(room, i) ? a * b : -a * b), open: room.o.filter(o => o.wall === w.id).map(o => ({ kind: o.kind, pos: o.pos, width: o.width, len: k ? k.len : 0 })) };
    });
  }
  const mirror = l => l.map((w, i) => ({ len: w.len, turn: l[C.mod(i - 1, l.length)].turn, open: w.open.map(o => ({ ...o, pos: o.len - o.pos - o.width })) })).reverse();

  function lay(want, got, s) {                                                        // got, turned by s walls, on top of want
    const n = want.length, sizes = [], open = []; let cost = 0; const free = got.map(w => w.open.slice());
    for (let i = 0; i < n; i++) { const g = got[(i + s) % n]; if (g.turn !== want[i].turn) return null; const d = g.len - want[i].len; cost += Math.abs(d); if (Math.abs(d) > OFF) sizes.push({ i, want: want[i].len, got: g.len }); }
    for (let i = 0; i < n; i++) for (const o of want[i].open) {
      const here = free[(i + s) % n], mine = here.filter(k => k.kind === o.kind).sort((a, b) => Math.abs(a.pos - o.pos) - Math.abs(b.pos - o.pos))[0];
      if (mine) { here.splice(here.indexOf(mine), 1); const near = Math.abs(mine.pos - o.pos), far = Math.abs((mine.len - mine.pos - mine.width) - (o.len - o.pos - o.width)), off = Math.min(near, far), wide = mine.width - o.width; cost += Math.min(60, near + Math.abs(wide)); open.push({ kind: o.kind, i, off: off > OFF ? off : 0, wide: Math.abs(wide) > OFF ? wide : 0 }); }
      else { cost += 90; open.push({ kind: o.kind, i, gone: true }); }
    }
    for (const o of open) if (o.gone) { const k = free.findIndex(l => l.some(q => q.kind === o.kind)); if (k >= 0) { free[k].splice(free[k].findIndex(q => q.kind === o.kind), 1); delete o.gone; o.wall = true; cost -= 20; } }      // it is there, but in another wall
    return { cost, sizes, open, extra: free.flat().map(o => o.kind) };
  }
  function best(want, got) { let b = null; for (let s = 0; s < want.length; s++) { const k = lay(want, got, s); if (k && (!b || k.cost < b.cost - 1e-6)) b = k; } return b; }

  function compare(goal, room) {
    if (!room) return { none: true, right: false }; const want = list(goal), got = list(room);
    if (want.length !== got.length) return { right: false, shape: [want.length, got.length] };
    const a = best(want, got), b = best(want, mirror(got)); if (!a && !b) return { right: false, shape: [want.length, got.length] };
    const turned = !a || (b && b.cost < a.cost - 3), k = turned ? b : a, bad = k.sizes.length + k.open.filter(o => o.off || o.wide || o.gone || o.wall).length + k.extra.length;
    return { right: !bad && !turned, bad, ...(turned ? { mirrored: true } : {}), sizes: k.sizes, open: k.open, extra: k.extra };
  }
  return { compare };
})();
if (typeof module !== 'undefined') module.exports = Judge;

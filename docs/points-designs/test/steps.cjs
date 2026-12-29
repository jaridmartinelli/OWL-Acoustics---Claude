// what a person does to add and to delete, for each way, with only the controls that show
const steps = h => ({
  async add(w, wall, f) {
    if (w === 0) { await h.tapAt(...await h.wall(wall, .3)); await h.tap('[data-act="split"]'); return; }
    if (w === 1) { await h.tapAt(...await h.wall(wall, f)); await h.tap('[data-act="way:add"]'); return; }
    if (w === 2) { await h.tapAt(...await h.wall(wall, f)); await h.still(); const L = await h.pad('plus'); if (!L.length) throw Error('no +'); const t = await h.wall(wall, f); L.sort((a, b) => Math.hypot(a[0] - t[0], a[1] - t[1]) - Math.hypot(b[0] - t[0], b[1] - t[1])); await h.tapAt(L[0][0], L[0][1]); return; }
    if (w === 3) { const a = await h.mid('[data-piece="corner"]'), t = await h.wall(wall, f); await h.drag([a, [t[0], (t[1] + 70 + .3 * a[1]) / 1.3]], { step: 14 }); return; }
    if (w === 4) { const u = await h.ev(i => { const w = __t.P.walls(__t.room())[i]; return w.ux < -1e-3 || Math.abs(w.ux) <= 1e-3 && w.uy < 0; }, wall), id = await h.ev(i => __t.room().w[i].id, wall); await h.tapAt(...await h.wall(wall, f)); await h.still(); const b = await h.p.locator('#wbar .wt').boundingBox(); void id; const at = await h.ev(([i, f]) => { const r = __t.room(), W = __t.P.walls(r), n = W.length; let a = i, L = 0, before = 0; const cut = j => r.p[j].k && Math.abs(__t.P.angle(r, j) - 180) < .01; while (cut(a)) { a = (a + n - 1) % n; before += W[a].len; if (a === i) break; } L = W[a].len; for (let j = (a + 1) % n; cut(j) && j !== a; j = (j + 1) % n) L += W[j].len; return (before + W[i].len * f) / L; }, [wall, f]); await h.tapAt(b.x + b.width * (u ? 1 - at : at), b.y + b.height / 2); return; }
    if (w === 5) { if (!(await h.ev(() => __w.tool === 'add'))) await h.tap('[data-act="way:tool:add"]'); await h.tapAt(...await h.wall(wall, f)); }
  },
  async del(w, corner, how) {
    const at = await h.corner(corner), id = await h.ev(i => __t.room().p[i].id, corner);
    if (w === 5) { if (!(await h.ev(() => __w.tool === 'del'))) await h.tap('[data-act="way:tool:del"]'); await h.tapAt(...at); return; }
    if (w === 3 && how !== 'tap') { await h.drag([at, await h.mid('#tray')], { step: 14 }); return; }
    await h.tapAt(...at); await h.still(); if (w === 0) return h.tap('[data-act="join"]'); if (w === 1 || w === 3) return h.tap('[data-act="way:del"]');
    if (w === 2) { const x = (await h.pad('x')).find(k => k[2] === 'x|' + id); if (!x) throw Error('no ×'); return h.tapAt(x[0], x[1]); } if (w === 4) return h.tap(`[data-act="way:x:${id}"]`);
  }
});
module.exports = { steps };

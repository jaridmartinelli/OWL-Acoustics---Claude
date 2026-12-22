// Design B, in many shapes of room: is every size asked for on the way round with "Next wall" alone, and can you see every wall you are asked about?
// node test/reach.cjs [rooms per shape]
const { open } = require('./hand.cjs');
(async () => {
  const h = await open('face-each-wall', [411, 850]), out = await h.ev(per => {
    const { C, S, stops, asked, shot, drawn } = __t; let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, R = (a, b) => Math.round(a + rnd() * (b - a)), res = {};
    const shapes = { box: '00 10 11 01', L: '00 20 21 11 12 02', recess: '01 11 10 20 21 31 32 02', chimney: '00 10 11 21 20 30 32 02', T: '00 30 31 21 22 12 11 01', Z: '00 20 21 31 33 13 12 02', stairs: '00 30 31 21 22 12 13 03', plus: '10 20 21 31 32 22 23 13 12 02 01 11' };
    const grid = small => { const a = [0]; for (let i = 0; i < 3; i++) a.push(a[i] + (small && rnd() < .5 ? R(5, 34) : R(40, 150))); return a; }, name = ws => ws.map(w => (w.cut ? '/' : '') + Math.round(w.len)).join(' ');
    // how much of a wall can you see from where you stand, between the walls that the page draws?
    const seen = (sh, sec, all) => { const cam = sh.cam, front = all.filter(w => w.id !== sec.w.id); let ok = 0; const N = 25;
      for (let k = 0; k < N; k++) { const p = C.along(sec.w, sec.w.len * (k + .5) / N), dx = p.x - cam.x, dy = p.y - cam.y; ok += !front.some(w => { const ex = w.b.x - w.a.x, ey = w.b.y - w.a.y, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return false; const t = ((w.a.x - cam.x) * ey - (w.a.y - cam.y) * ex) / den, u = ((w.a.x - cam.x) * dy - (w.a.y - cam.y) * dx) / den; return t > .02 && t < .995 && u > 0 && u < 1; }); } return ok / N; };
    for (const k in shapes) for (const small of [false, true]) { const q = res[k + (small ? ', short walls' : '')] = { rooms: 0, missed: 0, hidden: 0, thin: 0, stops: 0, ex: [] };
      for (let t = 0; t < per; t++) {
        const gx = grid(small), gy = grid(small); let r = C.make(shapes[k].split(' ').map(([x, y]) => [gx[+x], gy[+y]])); if (rnd() < .3) { const c = C.setCut(r, R(0, r.v.length - 1), 12); if (c.room) r = c.room; } if (C.check(r)) continue; q.rooms++;
        S.room = r; S.at = r.w[0].id; const ws = C.walls(r), all = stops(r).filter(s => !s.small), r2 = C.clone(r); q.stops += all.length;
        for (const s of all) for (const n of asked(s)) { const v = r2.v.find(v => 'c' + v.id === n.id); if (v) v.cutSet = true; else r2.w.find(w => w.id === n.id).set = true; }                       // a size counts as reached when it is asked, or follows from the ones that are
        const left = C.todo(r2); if (left.length) { q.missed++; if (q.ex.length < 2) q.ex.push(`[${name(ws)}] never asks ${left.map(i => Math.round(C.wall(r, i).len))}`); }
        let bad = 0, thin = 0; for (const s of all) { const sh = shot(s), ds = drawn(s); for (const sec of sh.secs) { const v = seen(sh, sec, ds); if (v * (sec.x1 - sec.x0) < 3) { bad++; if (q.ex.length < 2) q.ex.push(`[${name(ws)}] cannot see the ${Math.round(sec.w.len)} next to ${sh.secs.map(z => Math.round(z.w.len))}`); } else if (v < .5) thin++; } } if (bad) q.hidden++; else if (thin) q.thin++;
      } }
    return res;
  }, +process.argv[2] || 60);
  let bad = 0; for (const k in out) { const q = out[k]; bad += q.missed + q.hidden; console.log(`${k.padEnd(20)} ${String(q.rooms).padStart(3)} rooms, ${(q.stops / q.rooms).toFixed(1)} walls to face: ${q.missed} with a size never asked, ${q.hidden} asking about a wall you cannot see, ${q.thin} about one more than half hidden${q.ex.map(e => '\n     ' + e).join('')}`); } await h.browser.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

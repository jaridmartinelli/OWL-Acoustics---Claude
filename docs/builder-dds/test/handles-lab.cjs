// U-28 (owner, 2026-12-25): no large ovals. Every corner that can move has a small dot on it, and every wall that can move can be taken
// hold of on the wall itself. In every room and on every screen, with either hand. Design E.
// node test/handles-lab.cjs [list]      exit code 1 when a wall that can move cannot be taken hold of, a corner that can move has no dot,
//                                        a dot's touch place is under 28 px, or a dot hides more than 8 % of a number
const { open, chromium } = require('./hand.cjs'); const list = process.argv[2] === 'list';
const SIZES = [[360, 640], [372, 718], [414, 810], [718, 372], [852, 860]];
const ROOMS = { square: 'P.shape("square")', square2: 'P.shape("square", 180, 144)', l: 'P.shape("l")', l2: 'P.shape("l", 200, 160)', u: 'P.shape("u")', t: 'P.shape("t")', slant: 'P.slant(P.shape("square"), 1, 30, 18.5).room', two: 'P.slant(P.slant(P.shape("square", 200, 150), 1, 40, 25).room, 3, 20, 33).room', nook: 'P.nook(P.shape("square"), 0, 50, 48, 24).room', inward: 'P.nook(P.shape("square", 190, 160), 1, 40, 60, -20).room', hall: 'P.make([[0,0],[41,0],[41,300],[0,300]])', big: 'P.make([[0,0],[600,0],[600,420],[380,420],[380,300],[0,300]])', small: 'P.make([[0,0],[36,0],[36,60],[0,60]])', tri: 'P.make([[0,0],[180,20],[60,170]])' };
module.exports = { ROOMS };
if (require.main === module) (async () => {
  const browser = await chromium.launch(); let walls = 0, stuck = 0, corners = 0, nodot = 0, small = 0, hid = 0, most = 0, ovals = 0;
  await Promise.all(SIZES.map(async size => {
    const h = await open('room-lab-e', size, { browser, calm: true });
    for (const hand of ['r', 'l']) for (const typed of [false, true]) for (const name in ROOMS) {
      await h.ev(([code, hand, typed]) => { const { P, S } = __t; S.hand = hand; S.fresh = false; let q = new Function('P', 'return ' + code)(P); for (const [kind, i, at] of [['door', 0, 6], ['window', 2, 10]]) { const w = P.walls(q)[i % q.w.length], g = P.addOpening(q, kind, w.id, at, { width: Math.min(P.SIZE[kind].width, w.len - 12) }); if (g) q = g.room; } if (typed) q.w[0].set = true; __t.act('plan'); __t.put(q); }, [ROOMS[name], hand, typed]); await h.wait(120);   /* two frames: the dots of the new room are drawn (a 40 ms wait missed them now and then) */
      const r = await h.ev(() => { const { P } = __t, r = __t.room(), W = P.walls(r), can = __t.canMove(r), s = __t.cam.s, hides = k => { let most = 0; for (const e of __t.lines) { if (e.area) continue; let q = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { const x = e.x - e.lw / 2 + e.lw * (i + .5) / 12, y = e.y - e.hh / 2 + e.hh * (j + .5) / 6; if (Math.hypot(x - k.x, y - k.y) < k.l / 2) q++; } most = Math.max(most, q / .72); } return most; };
        return { ovals: __t.pads.filter(k => !k.corner).length, walls: [...can.w].map(id => { const w = W.find(w => w.id === id); return { px: Math.round(w.len * s), at: w.i, why: [.5, .35, .65, .2, .8].map(f => { const q = P.along(w, w.len * f, 2 / s), v = __t.hit(__t.X(q.x), __t.Y(q.y)); return v ? v.t + (v.id === id ? '' : ':' + v.id) : '-'; }).join(' '), pull: [.5, .35, .65, .2, .8].some(f => { const q = P.along(w, w.len * f, 2 / s), v = __t.hit(__t.X(q.x), __t.Y(q.y)); return v && v.t === 'w' && v.id === id; }) || [w.i, (w.i + 1) % W.length].some(i => __t.pads.some(k => k.corner && k.id === r.p[i].id)) }; }),   // or by a dot at one of its ends
          corners: [...can.c].map(id => { const k = __t.pads.find(k => k.corner && k.id === id); return { id, dot: !!k, touch: k ? Math.min(k.touch[2] - k.touch[0], k.touch[3] - k.touch[1]) : 0, hides: k ? hides(k) : 0 }; }) }; });
      const where = `${size.join('x')} ${hand} ${name}${typed ? ' typed' : ''}`; ovals += r.ovals;
      for (const w of r.walls) { if (w.px < 34) continue; walls++; if (!w.pull) { stuck++; console.log(`  wall ${w.at} (${w.px} px) cannot be taken hold of: ${where} (a touch there finds ${w.why})`); } }
      for (const c of r.corners) { corners++; most = Math.max(most, c.hides); if (!c.dot) { nodot++; if (list) console.log('  no dot: ' + where); } else { if (c.touch < 27.5) { small++; if (list) console.log(`  touch ${c.touch} px: ${where}`); } if (c.hides > 8) { hid++; if (list) console.log(`  hides ${Math.round(c.hides)} % of a number: ${where}`); } } }
    }
    await h.ctx.close();
  })); await browser.close(); const bad = stuck || nodot || small || hid || ovals;
  console.log(`${bad ? '✗' : '✓'} ${walls} walls that can move (34 px or longer): ${stuck} cannot be taken hold of; ${corners} corners that can move: ${nodot} without a dot, ${small} with a touch place under 28 px, ${hid} hide more than 8 % of a number (most ${Math.round(most)} %); ${ovals} ovals`); process.exit(bad ? 1 : 0);
})();

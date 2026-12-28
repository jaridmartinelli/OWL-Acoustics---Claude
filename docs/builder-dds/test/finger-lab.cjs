// The owner's rule U-26 for design E: a number or an angle that changes while something moves is never under the finger.
// Every wall, corner, door, window and edge is pulled with real touch events in several rooms, on five screen sizes, with either hand. The thumb
// here is not the page's own idea of it: 112 px wide (18 mm on the phone), its tip 24 px beyond the touch, coming from the lower corner of the phone.
// node test/finger-lab.cjs [list]      exit code 1 when a changing number is hidden by more than a quarter for longer than a moment
const { open, chromium } = require('./hand.cjs'); const list = process.argv[2] === 'list', only = process.argv[3];
const SIZES = [[360, 640], [372, 718], [414, 810], [718, 372], [852, 860]], HALF = 56, TIP = 24;
const ROOMS = { square: ['P.shape("square", 180, 144)', 1], l: ['P.shape("l", 200, 160)', 1], t: ['P.shape("t")', 1], u: ['P.shape("u")', 0], slant: ['P.slant(P.shape("square"), 1, 40, 28).room', 1], nook: ['P.nook(P.shape("square"), 0, 50, 48, 24).room', 0] };
(async () => {
  const browser = await chromium.launch(); let pulls = 0, seen = 0, hid = 0, still = 0; const worst = [], kinds = {}, where = {};
  await Promise.all(SIZES.map(async size => {
    const h = await open('room-lab-e', size, { browser, calm: true });
    for (const hand of ['r', 'l']) for (const name in ROOMS) for (const mode of ['plan', 'face']) {
      if (only && !`${size.join('x')} ${hand} ${name} ${mode}`.includes(only)) continue; if (mode === 'face' && !ROOMS[name][1]) continue;
      const load = () => h.ev(([code, hand, mode]) => { const { P, S } = __t; S.hand = hand; S.fresh = false; S.fit = { on: true, told: false, at: {} }; let q = new Function('P', 'return ' + code)(P); for (const [kind, i, at] of [['door', 0, 14], ['window', 2, 16]]) { const w = P.walls(q)[i % q.w.length], g = P.addOpening(q, kind, w.id, at, { width: Math.min(P.SIZE[kind].width, w.len - 24) }); if (g) q = g.room; } __t.act('plan'); __t.put(q); if (mode === 'face') { __t.sel = { t: 'o', id: q.o[1] ? q.o[1].id : q.o[0].id }; __t.act('face'); } }, [ROOMS[name][0], hand, mode]);
      await load(); await h.wait(60);
      // what can be pulled: every handle; the dots at corners; doors and windows; the edges of the one that is picked
      const things = await h.ev(mode => { const st = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(), W = __t.P.walls(r), out = __t.pads.map(k => ({ what: (k.dot ? 'edge ' + k.end : k.t === 'w' ? 'wall' : k.t === 'side' ? 'end ' + k.end : k.t) + ' handle', x: k.x + st.x, y: k.y + st.y, m: k.dot ? { a: Math.PI, b: 0, t: -Math.PI / 2, s: Math.PI / 2 }[k.end] : k.m })); if (mode === 'face') { const o = r.o.find(o => o.wall === __t.faceAt); if (o) { const w = W.find(w => w.id === o.wall), q = __t.P.along(w, o.pos + o.width / 2), p = __t.pr(__t.cam, q.x, q.y, o.up + o.tall / 2); out.push({ what: 'opening', x: p.x + st.x, y: p.y + st.y, m: .5 }); } return out; }
        r.p.forEach((p, i) => { if (__t.canMove(r).c.has(p.id)) out.push({ what: 'corner', x: __t.X(p.x) + st.x, y: __t.Y(p.y) + st.y, m: Math.atan2(144 / 2 - p.y, 90 - p.x) }); }); for (const o of r.o) { const w = W.find(w => w.id === o.wall), q = __t.P.along(w, o.pos + o.width / 2, 2); out.push({ what: o.kind, x: __t.X(q.x) + st.x, y: __t.Y(q.y) + st.y, m: Math.atan2(w.uy, w.ux) }); } return out; }, mode);
      for (const k of things) for (const way of [1, -1]) {
        if ((await h.ev(() => __t.F().past.length)) || (await h.ev(() => !!__t.sel)) !== (mode === 'face')) { await load(); await h.wait(50); }
        await h.T('touchStart', [[k.x, k.y]]); await h.wait(20); const n = 7, L = 52; let streak = {}, moved = false; pulls++;
        for (let i = 1; i <= n; i++) {
          const x = k.x + Math.cos(k.m) * L * way * i / n, y = k.y + Math.sin(k.m) * L * way * i / n; if (x < 2 || y < 2 || x > size[0] - 2 || y > size[1] - 2) break; await h.T('touchMove', [[x, y]]); await h.wait(26);
          const v = await h.ev(([x, y, bx, by, HALF, TIP]) => { if (!__t.live) return null; const st = document.querySelector('#stage').getBoundingClientRect(), L = Math.hypot(bx - x, by - y), ux = (bx - x) / L, uy = (by - y) / L, a = [x - ux * TIP + ux * HALF, y - uy * TIP + uy * HALF], out = []; const under = (px, py) => { const t = Math.max(0, (px - a[0]) * ux + (py - a[1]) * uy); return Math.hypot(px - a[0] - ux * t, py - a[1] - uy * t) < HALF; };
            for (const b of document.querySelectorAll('.num.live')) { const q = b.getBoundingClientRect(); let c = 0; for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) if (under(q.x + q.width * (i + .5) / 10, q.y + q.height * (j + .5) / 5)) c++; const e = __t.lines.find(e => e.key === b.dataset.num), near = e && __t.hide.some(o => Math.min(o[2], e.x + e.lw / 2) - Math.max(o[0], e.x - e.lw / 2) > 6 && Math.min(o[3], e.y + e.hh / 2) - Math.max(o[1], e.y - e.hh / 2) > 6); out.push([b.dataset.num, b.textContent, c / 50, near]); } return out; }, [x, y, hand === 'r' ? size[0] + 30 : -30, size[0] > 560 ? size[1] * .8 : size[1] - 120, HALF, TIP]);
          if (!v) { still++; continue; } moved = true; const now = {}; for (const [key, text, share, near] of v) { seen++; const kind = key.split(':')[0].replace(/^x.*/, 'across'); kinds[kind] = kinds[kind] || [0, 0]; kinds[kind][0]++; if (share > .25) { now[key] = (streak[key] || 0) + 1; if (now[key] >= 2) { hid++; kinds[kind][1]++; const id = `${size.join('x')} ${near ? 'the page knew' : 'other thumb'}`; where[id] = (where[id] || 0) + 1; worst.push([share, `${size.join('x')} ${hand} ${name} ${mode}: ${k.what} at ${Math.round(k.x)},${Math.round(k.y)} way ${way}, step ${i}: ${key} "${text}" ${Math.round(share * 100)} %`]); } } } streak = now;
        }
        await h.T('touchCancel', []); await h.wait(30); if (h.errors.length) { console.log('script error: ' + h.errors[0]); process.exit(1); }
      }
    }
    await h.ctx.close();
  })); await browser.close(); worst.sort((a, b) => b[0] - a[0]); if (list) worst.slice(0, 60).forEach(w => console.log('  ' + w[1]));
  console.log(`${hid / seen > .01 ? '✗' : '✓'} ${pulls} pulls, ${seen} changing numbers looked at: ${hid} (${(hid / seen * 100).toFixed(1)} %) more than a quarter under the thumb; ${still} steps where nothing moved`); console.log('  ' + Object.entries(kinds).map(([k, [a, b]]) => `${k} ${b} of ${a}`).join(', ')); console.log('  ' + Object.entries(where).sort().map(([k, n]) => `${k} ${n}`).join(', ')); process.exit(hid / seen > .01 ? 1 : 0);
})();

// The size box at the top left never covers a number on the plan (coordinator, Dec 30: with the Parlor grand picked in the 13′ 1½″ room, the box
// covered the top wall's measurement). Checked for every kind of pick that shows the box: wall, corner, point, door, window, piano, raised floor,
// in two rooms, on 360 x 640 and 414 x 810, light and dark, in the look the page opens in. A pick that shows no box, or a plan with no number, fails:
// a check that finds nothing to check proves nothing. PAGE=<older page> passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const ROOMS = { '13′ 1½″ room': 'P.make([[0,0],[157.5,0],[157.5,143.25],[0,143.25]])', 'room with a point': 'P.split(P.make([[0,0],[240,0],[240,180],[0,180]]), 2, 90).room' };
const PICKS = {
  wall: `(() => { __t.sel = { t: 'w', id: __t.P.walls(__t.room())[1].id }; })()`,
  corner: `(() => { __t.sel = { t: 'c', id: __t.room().p[0].id }; })()`,
  point: `(() => { const p = __t.room().p.find(p => p.k); if (p) __t.sel = { t: 'c', id: p.id }; return !!p; })()`,
  door: `(() => { const r = __t.room(), g = __t.P.addOpening(r, 'door', __t.P.walls(r)[0].id, 20, {}); __t.put(g.room); __t.sel = { t: 'o', id: g.room.o[g.room.o.length - 1].id }; })()`,
  window: `(() => { const r = __t.room(), g = __t.P.addOpening(r, 'window', __t.P.walls(r)[0].id, 30, {}); __t.put(g.room); __t.sel = { t: 'o', id: g.room.o[g.room.o.length - 1].id }; })()`,
  piano: `(() => { if (!__t.PI) return false; __t.act('tab:add'); __t.catFor('pi:parlor'); const b = document.querySelector('[data-piece="pi:parlor"]'); if (!b) return false; b.click(); return !!(__t.sel && __t.sel.t === 'pi'); })()`,
  floor: `(() => { __t.act('tab:add'); const b = document.querySelector('[data-piece="level"]'); if (!b) return false; b.click(); return !!(__t.sel && __t.sel.t === 'f'); })()`,
};
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0, looked = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) for (const theme of ['light', 'dark']) {
    const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme);
    for (const [rname, code] of Object.entries(ROOMS)) for (const [pick, js] of Object.entries(PICKS)) {
      if (pick === 'point' && !/point/.test(rname)) continue; const where = `${rname}, ${pick} picked, ${size.join('x')} ${theme}`;
      await load(h, code, { set: false }); await h.ev(() => { __t.sel = null; __t.act('fit'); }); await h.wait(450);
      const ok = await h.ev(js => { const v = new Function('return ' + js)(); __t.refresh(); return v !== false; }, js); await h.wait(700);
      const v = await h.ev(() => { const e = document.querySelector('#edit'), B = e && !e.hidden && e.offsetWidth ? e.getBoundingClientRect() : null, nums = [...document.querySelectorAll('#nums .num')].filter(b => !b.classList.contains('gone') && b.style.visibility !== 'hidden' && b.offsetWidth).map(b => { const q = b.getBoundingClientRect(); return { k: b.dataset.num, t: b.textContent.trim(), q: [q.left, q.top, q.right, q.bottom] }; });
        return { box: !!B, n: nums.length, under: B ? nums.filter(o => o.q[0] < B.right - 1 && o.q[2] > B.left + 1 && o.q[1] < B.bottom - 1 && o.q[3] > B.top + 1).map(o => `${o.k} "${o.t}"`) : [] }; });
      if (!ok) { line(false, `${where}: could not pick it`); continue; }
      line(v.box && v.n > 0, `${where}: the box shows and the plan has numbers (${v.box ? 'box' : 'no box'}, ${v.n} numbers)`); looked += v.n;
      line(!v.under.length, `${where}: no number under the box${v.under.length ? ': ' + v.under.join(', ') : ''}`);
    }
    if (h.errors.length) line(false, `${size.join('x')} ${theme}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); line(looked > 0, `numbers looked at: ${looked}`);
  console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

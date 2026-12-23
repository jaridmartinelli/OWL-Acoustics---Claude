// A small child pokes at everything: random taps, drags, second fingers, interrupted touches and page reloads.
// After every poke: no script error, the room is sound, a size that is set did not change by itself, every button can be
// pressed where you see it. At the end: Done can be reached, undo goes back to the start, redo brings it all back.
// node test/poke.cjs [draw|face|one|from] [first seed] [sessions] [pokes]
const { open, chromium } = require('./hand.cjs'); const [which = '', first = 1, sessions = 14, pokes = 60] = process.argv.slice(2).map((v, i) => i ? +v : v);
const look = h => h.ev(() => {
  const { S, C } = __t, r = S.room, k = r && C.known(r), hit = [], bad = [];
  for (const b of document.querySelectorAll('button')) {
    const q = b.getBoundingClientRect(); if (!q.width || b.disabled || b.closest('.sr') || b.closest('[inert]') || getComputedStyle(b).visibility === 'hidden') continue; const x = q.x + q.width / 2, y = q.y + q.height / 2, name = b.getAttribute('aria-label') || b.innerText.replace(/\s+/g, ' ').trim(), num = b.matches('.pill,.num');
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { if (!num) bad.push('off screen: ' + name); continue; } const e = document.elementFromPoint(x, y); if (!e || !b.contains(e)) { if (!num && !document.querySelector('[role=dialog]')) bad.push('covered: ' + name); continue; } if (!num && (q.width < 43 || q.height < 40)) bad.push(`small: ${name} ${Math.round(q.width)} x ${Math.round(q.height)}`); hit.push([x, y, name, b.dataset.do || b.dataset.key || b.dataset.s || b.dataset.d || (b.dataset.dir && 'arrow') || (b.dataset.ask && 'becomes') || b.id || '']);
  }
  return { hit, bad, room: r ? JSON.stringify(r) : S.legs && S.legs.length ? JSON.stringify(S.legs) : null, laying: !r, wrong: r && C.check(r), size: r ? Object.fromEntries(C.walls(r).filter(w => C.isSet ? C.isSet(r, w.id) : (w.cut ? r.v.find(v => 'c' + v.id === w.id).cutSet : r.w.find(q => q.id === w.id).set)).map(w => [w.id, w.len])) : {}, past: __t.past.length, w: innerWidth, h: innerHeight };
});
async function child(browser, page, seed) {
  let s = seed * 7919 % 2147483646 + 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, any = a => a[Math.floor(rnd() * a.length)]; const size = any([[411, 800], [360, 640], [850, 900], [800, 390]]), h = await open(page, size, { browser, dark: rnd() < .5 }); const did = []; let was = await look(h), n = 0; const seen = new Set();
  const fail = why => { throw Error(`seed ${seed}, ${size.join(' x ')}, poke ${n}: ${why}\n      last pokes: ${did.slice(-5).join(' | ')}`); };
  const after = async (change, move) => { await h.wait(move ? 90 : 40); const now = await look(h); if (h.errors.length) fail('script error: ' + h.errors[0]); if (now.wrong) fail('broken room: ' + JSON.stringify(now.wrong)); if (now.bad.length) { await h.wait(480); const again = await look(h); if (again.bad.length) fail(again.bad[0]); } if (!now.hit.length) fail('nothing to press'); if (!change) for (const id in now.size) if (id in was.size && Math.abs(now.size[id] - was.size[id]) > .02) fail(`a set size changed by itself: ${was.size[id].toFixed(2)} to ${now.size[id].toFixed(2)}`); was = now; };
  try {
    for (; n < pokes; n++) {
      const t = rnd(), P = () => [12 + rnd() * (was.w - 24), 12 + rnd() * (was.h - 24)];
      if (t < .56) { const b = any(was.hit); did.push(b[2]); seen.add(b[3] || b[2].replace(/[\d¼½¾]+/g, '#')); await h.tapAt(b[0], b[1], 30); await after(/undo|redo|set|ok|right|new|fresh|noask|done|more|next|prev|close|sizes|finish|mid|^q[123]$|becomes/i.test(b[3]) || /becomes/.test(b[2]) || b[3] === ''); }
      else if (t < .7) { const p = P(); did.push('tap ' + p.map(Math.round)); await h.tapAt(...p, 30); await after(true); }
      else if (t < .9) { const a = P(), b = P(); did.push(`drag ${a.map(Math.round)} to ${b.map(Math.round)}`); await h.drag([a, b], { step: 22 }); await after(page !== 'draw-your-room', true); }
      else if (t < .94) { const a = P(), b = P(), c = P(); did.push('second finger'); await h.drag([a, b], { step: 30, stay: true }); await h.T('touchStart', [b, c]); await h.T('touchMove', [[b[0] + 20, b[1]], [c[0] - 20, c[1]]]); await h.T('touchEnd', []); await after(page !== 'draw-your-room', true); }
      else if (t < .98) { const a = P(), b = P(), old = was.room; did.push('interrupted drag'); await h.drag([a, b], { step: 30, stay: true }); await h.T('touchCancel', []); await after(false, true); if (old !== was.room && page !== 'face-each-wall') fail('an interrupted drag changed the room'); }
      else { did.push('reload'); const old = was.past ? was.room : null; await h.p.reload(); await h.wait(300); await after(false); if (old && old !== was.room) fail('the room was not saved'); }
    }
    // the way out: close what is open, reach Done, back again, undo to the start, redo to the end
    for (let i = 0; i < 3 && !(await h.p.locator('[data-s="new"],[data-do="fresh"],[data-s="sizes"]').count()); i++) { for (const q of ['[data-s="close"]', '[data-do="nopad"]', '[data-key="x"]', '[data-do="noask"]']) if (await h.p.locator(q).count()) { await h.p.locator(q).first().click().catch(() => 0); await h.wait(60); } if (was.room && await h.p.locator('#done:not([disabled])').isVisible().catch(() => 0)) { await h.tap('#done'); await h.wait(450); } else break; }
    if (await h.p.locator('#mid').count()) { for (const q of ['[data-s="close"]', '[data-key="x"]', '[data-ask="no"]']) if (await h.p.locator(q).isVisible().catch(() => 0)) await h.tap(q); for (let i = 0; i < 30 && !(await h.p.locator('.sheet').count()) && !(await look(h)).laying; i++) await h.tap('#mid'); was = await look(h); if (!was.laying && !(await h.p.locator('.sheet h2').count())) fail('the end screen cannot be reached'); }
    was = await look(h); if (was.room && !was.laying && !/sq ft|m²/.test(await h.ev(() => document.body.innerText))) fail('the end screen cannot be reached');
    for (const q of ['[data-s="close"]', '[data-do="unfinish"]']) if (await h.p.locator(q).count()) { await h.tap(q); await h.wait(350); }
    await h.wait(520); while (await h.p.locator('#redo').isEnabled()) await h.p.locator('#redo').click(); const end = (await look(h)).room; let k = 0; while (await h.p.locator('#undo').isEnabled() && k++ < 120) { await h.p.locator('#undo').click(); const q = await look(h); if (q.wrong) fail('undo reached a broken room'); } const start = await look(h); if (start.past) fail('undo stopped early'); let m = 0; while (await h.p.locator('#redo').isEnabled() && m++ < 120) await h.p.locator('#redo').click(); if (k !== m) fail(`${k} times undo but ${m} times redo`); if (k < 100 && (await look(h)).room !== end) fail('redo does not bring the room back'); if (h.errors.length) fail('script error: ' + h.errors[0]);
  } catch (e) { require('fs').mkdirSync(__dirname + '/shots', { recursive: true }); await h.shot(`${__dirname}/shots/poke-${page[0]}-${seed}.png`).catch(() => 0); await h.ctx.close(); return { bad: String(e.message).split('\n').slice(0, 2).join('\n'), seen }; }
  await h.ctx.close(); return { seen };
}
(async () => {
  const browser = await chromium.launch(), jobs = []; const PAGES = ['draw-your-room', 'face-each-wall', 'one-thumb', 'from-the-doorway'].filter(p => require('fs').existsSync(`${__dirname}/pages/${p}.html`)); for (const page of PAGES) if (page.startsWith(which || page)) for (let i = 0; i < sessions; i++) jobs.push([page, first + i]); const out = Object.fromEntries(PAGES.map(p => [p, []])), used = Object.fromEntries(PAGES.map(p => [p, new Set()])); let next = 0;
  await Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(async () => { while (next < jobs.length) { const [page, seed] = jobs[next++], r = await child(browser, page, seed); out[page].push(r.bad); r.seen.forEach(x => used[page].add(x)); } })); await browser.close(); let bad = 0;
  for (const page in out) if (out[page].length) { const f = out[page].filter(Boolean); bad += f.length; console.log(`${page}: ${out[page].length} sessions of ${pokes} pokes, ${f.length} with a fault, ${used[page].size} different controls pressed`); f.slice(0, 6).forEach(x => console.log('  ' + x)); } process.exit(bad ? 1 : 0);
})();

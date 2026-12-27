// The owner's own room (their screenshot, 2026-12-27 15:49 UTC: a top wall that folds back, corners of 19.6° and 348.8°), drawn by the lab and by the picked Blueprint mockup.
// Prints each picture between ===PNG name=== lines, so the run's log shows exactly what a phone shows.
const { open, chromium, load } = require('./lab-kit.cjs'), M = require('./blueprint-mock.cjs');
const ROOM = [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]];
const dump = (name, buf) => { const s = buf.toString('base64'); console.log(`===PNG ${name}===`); for (let i = 0; i < s.length; i += 4000) console.log(s.slice(i, i + 4000)); console.log('===END==='); };
(async () => {
  const browser = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    const h = await open('room-lab-e', [414, 810], { browser, calm: true, style: 'fpc' }); await h.ev(t => { __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make(' + JSON.stringify(ROOM) + ')', { set: false }); await h.wait(300);
    const box = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; });
    dump(`lab-${theme}-rest`, await h.p.screenshot({ clip: box }));
    await h.ev(() => { const r = __t.room(), i = r.p.findIndex(p => Math.abs(p.x) < 1 && Math.abs(p.y - 262) < 1); __t.sel = { t: 'c', id: r.p[i].id }; __t.refresh(); }); await h.wait(300);
    dump(`lab-${theme}-corner`, await h.p.screenshot({ clip: box }));
    console.log('lab texts', JSON.stringify(await h.ev(() => [...document.querySelectorAll('#nums .num')].map(n => n.textContent))));
    console.log('errors', h.errors.length ? h.errors[0] : 'none'); await h.ctx.close();
  }
  const pg = await browser.newPage({ viewport: { width: 390, height: 600 } });
  for (const [name, sel] of [['rest', null], ['corner', { t: 'c', i: 6 }]]) { await pg.setContent(M.html(ROOM, sel)); await pg.waitForTimeout(800); dump(`mock-${name}`, await pg.screenshot()); }
  console.log('mock texts', JSON.stringify(M.build(ROOM, null).labels.map(l => l.t)));
  await browser.close();
})();

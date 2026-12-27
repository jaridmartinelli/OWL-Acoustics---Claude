// Side-by-side pictures (U-47): Room Lab E and the picked Blueprint mockup on the same rooms, the mockup shrunk to 0.8 as the owner saw it on their phone.
// Each picture is printed between ===PNG name=== lines, so a run's log carries exactly what a phone shows.
const { open, chromium, load } = require('./lab-kit.cjs'), M = require('./blueprint-mock.cjs');
const ROOMS = { owner: [[0, 0], [275, 0], [145, 47], [450, 0], [450, 385], [160, 385], [0, 262]], slanted: [[55.1, 48], [157.5, 0], [157.5, 143.5], [0, 143.5]] }, PICK = { owner: { w: 5, c: 6 }, slanted: { w: 3, c: 0 } };
const dump = (name, buf) => { const s = buf.toString('base64'); console.log(`===PNG ${name}===`); for (let i = 0; i < s.length; i += 4000) console.log(s.slice(i, i + 4000)); console.log('===END==='); };
(async () => {
  const browser = await chromium.launch();
  for (const [room, pts] of Object.entries(ROOMS)) for (const theme of ['light', 'dark']) {
    const h = await open('room-lab-e', [412, 860], { browser, calm: true, style: 'fpc', dpr: 2 }); await h.ev(t => { __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make(' + JSON.stringify(pts) + ')', { set: false }); await h.wait(300);
    for (const [state, t, i] of [['nothing', null, 0], ['wall', 'w', PICK[room].w], ['corner', 'c', PICK[room].c]]) {
      await h.ev(([t, i]) => { const r = __t.room(); __t.sel = t ? { t, id: t === 'w' ? r.w[i].id : r.p[i].id } : null; __t.refresh(); }, [t, i]); await h.wait(250);
      dump(`lab-${room}-${theme}-${state}`, await h.p.screenshot());
    }
    await h.ctx.close();
  }
  const pg = await browser.newPage({ viewport: { width: 312, height: 480 }, deviceScaleFactor: 2 });
  for (const [room, pts] of Object.entries(ROOMS)) for (const [state, sel] of [['nothing', null], ['wall', { t: 'w', i: PICK[room].w }], ['corner', { t: 'c', i: PICK[room].c }]]) {
    await pg.setContent(M.html(pts, sel).replace('<div style="position:relative;width:390px', '<div style="position:relative;transform:scale(.8);transform-origin:0 0;width:390px')); await pg.waitForTimeout(900); dump(`mock-${room}-${state}`, await pg.screenshot());
  }
  await browser.close();
})();

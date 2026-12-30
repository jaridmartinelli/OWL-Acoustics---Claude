// U-51 (owner, 2026-12-28: snapping back to the corner in line is "a bit TOO much, tiny bit"): measure where a corner lets go of the square and where it catches it,
// in screen px, on the owner's room (20′ 10″ by 20′ 0″, window top right) at the zoom of their phone (about 1.35 px per inch), slow and normal finger.
// Prints before/after numbers; fails if the catch is more than MAX px or less than MIN px (it must still catch: U-48).
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', MAX = +(process.env.MAX || 7), MIN = +(process.env.MIN || 2);   /* U-61 (owner, 2026-12-30: "way to strong"): 2 to 7 px (was 10 to 19) */
(async () => {
  const browser = await chromium.launch(); let bad = 0; const out = [];
  for (const [speed, wait] of [['slow', 45], ['normal', 16]]) {
    const h = await open(PAGE, [680, 900], { calm: true, browser, style: 'fpc' });
    await h.ev(() => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.S.mag = 'smart'; });
    await load(h, 'P.make([[0,0],[250,0],[250,240],[0,240]])', { set: false, o: [['window', 1, 6, { width: 40 }]] }); await h.ev(() => __t.act('fit')); await h.wait(300);
    const s = await h.ev(() => __t.cam.s), c = await h.ev(() => { const r = __t.room(), b = document.querySelector('#stage').getBoundingClientRect(); __t.sel = { t: 'c', id: r.p[2].id }; __t.refresh(); return [__t.X(r.p[2].x) + b.x, __t.Y(r.p[2].y) + b.y]; }); await h.wait(200);
    const x = () => h.ev(() => (__t.live || __t.room()).p[2].x);
    await h.T('touchStart', [c]); await h.wait(30); let rel = null, cat = null;
    for (let d = 1; d <= 40; d++) { await h.T('touchMove', [[c[0] - d, c[1]]]); await h.wait(wait); if (rel === null && Math.abs(await x() - 250) > .01) rel = d; }
    for (let d = 40; d >= 0; d--) { await h.T('touchMove', [[c[0] - d, c[1]]]); await h.wait(wait); if (cat === null && Math.abs(await x() - 250) < .01) cat = d; }
    await h.T('touchEnd', []); await h.ctx.close();
    out.push(`${speed}: lets go of the square at ${rel} px (${(rel / s).toFixed(1)}″), catches it again at ${cat} px (${(cat / s).toFixed(1)}″), zoom ${s.toFixed(2)} px/in`);
    if (cat === null || cat > MAX || cat < MIN) bad++;
  }
  await browser.close(); for (const l of out) console.log(l); const OLD = PAGE !== 'room-lab-e'; console.log(bad ? `${OLD ? 'older build: ' : 'FAIL: '}catch outside ${MIN} to ${MAX} px` : 'catch within range'); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})();

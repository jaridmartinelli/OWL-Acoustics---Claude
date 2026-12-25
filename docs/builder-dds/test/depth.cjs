// Design A: how deep must a nook be drawn to stay? A step the finger clearly made has to stay, a wobble has to go, on every screen size.
// node test/depth.cjs    prints, per screen, how many of the nooks were kept for each drawn depth in pixels
const { open, chromium } = require('./hand.cjs'); const N = 2, DEPTHS = [8, 14, 24, 32, 40, 50, 60, 75];
(async () => {
  const browser = await chromium.launch(), lines = []; let bad = 0, next = 0; const list = [[[414, 820]], [[414, 820], 1], [[372, 570]], [[597, 860]], [[597, 860], 1], [[852, 860]], [[852, 860], 1]];
  const work = async () => { while (next < list.length) {
    const at = next++, [size, metric] = list[at], row = [], h = await open('draw-your-room', size, { browser }), [w, hh] = size; if (metric) await h.ev(() => { __t.S.metric = true; });
    for (const px of DEPTHS) { let kept = 0; for (let k = 0; k < N; k++) {
      const x0 = 60, x1 = w - 60, y0 = 150, y1 = y0 + Math.min(hh - 330, (x1 - x0) * .9), a = x0 + (x1 - x0) * .32, b = x0 + (x1 - x0) * .66, up = k % 2, d = y0 + (up ? px : 0), e = y0 + (up ? 0 : px);
      await h.drag([[x0, d], [a, d], [a, e], [b, e], [b, d], [x1, d], [x1, y1], [x0, y1], [x0, d + 4]], { ms: 1, step: 11, wobble: 1.5 + k }); await h.wait(40); const n = await h.ev(() => __t.S.room ? __t.S.room.v.length : 0); if (n === 8) kept++; else if (n !== 4) row.push(`(${n} corners at ${px})`);
      for (let q = 0; q < 9 && await h.ev(() => !!__t.S.room || !!__t.chain); q++) { await h.tap('#undo'); await h.wait(60); } }
    row.push(`${px}:${kept}`); if ((px <= 14 && kept) || (px >= 50 && kept < N)) bad++; } lines[at] = `${size.join(' x ')}${metric ? ' m ' : ' ft'}  ${row.join('  ')}`; await h.ctx.close(); } };
  await Promise.all([work(), work(), work(), work()]); await browser.close(); console.log(`nooks kept, of ${N}, for each drawn depth in px\n` + lines.join('\n')); console.log(bad ? `${bad} depths handled wrong` : 'wobbles up to 14 px go, steps from 50 px stay, on every screen'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 300)); process.exit(2); });

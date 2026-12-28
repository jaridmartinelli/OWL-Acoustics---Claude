// U-50 (owner, 2026-12-27: zoom "should be pinch, not scroll with 1 finger"): no drag or drop with one finger changes the zoom.
// Each action starts from a view a person has pinched in to (twice the fitted zoom), where an automatic re-fit would show, and checks the zoom is identical after it.
// A dropped piece that would sit off the drawing slides into view at the same zoom.
// PAGE=<older page> runs the same on an older build and passes only if that build changes the zoom somewhere (proof the check bites).
const { open, chromium, load, on, at, carry } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const SQ = 'P.make([[0,0],[180,0],[180,144],[0,144]])';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const pinchIn = async h => { const c = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height * .45]; }); for (let k = 0; k < 6 && await h.ev(() => __t.cam.s) < 2 * (await h.ev(() => __t.fit0)); k++) { await h.T('touchStart', [[c[0] - 40, c[1]], [c[0] + 40, c[1]]]); await h.wait(40); for (let i = 1; i <= 10; i++) { await h.T('touchMove', [[c[0] - 40 - 4 * i, c[1]], [c[0] + 40 + 4 * i, c[1]]]); await h.wait(20); } await h.T('touchEnd', []); await h.wait(300); } };
  const ACTIONS = [
    ['pull a wall by its handle', async h => { await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[1].id }; __t.refresh(); }); await h.wait(100); const a = await on(h, 1, null, 0); await h.drag([a, [a[0] + 30, a[1]]], { step: 4 }); }],
    ['pull a corner', async h => { const a = await at(h, 2); await h.drag([a, [a[0] + 20, a[1] + 26]], { step: 4 }); }],
    ['pan the empty drawing', async h => { const b = await h.ev(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return [s.x + 20, s.y + 30]; }); await h.drag([b, [b[0] + 40, b[1] + 30]], { step: 6 }); }],
    ['carry a corner onto a wall', async h => carry(h, 'corner', await on(h, 0, 60, -4))],
    ['carry a door onto a wall', async h => carry(h, 'door', await on(h, 2, 60, -4))],
    ['carry a window onto a wall', async h => carry(h, 'window', await on(h, 0, 110, -4))],
    ['carry a nook onto a wall', async h => carry(h, 'nook', await on(h, 3, 70, -4))],
    ['carry a raised floor onto the floor', async h => { await h.tap('[data-act="tab:add"]').catch(() => {}); await h.wait(60); const to = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(); return [__t.X(r.p[0].x * .5 + r.p[2].x * .5) + b.x, __t.Y(r.p[0].y * .5 + r.p[2].y * .5) + b.y]; }); const a = await h.mid('[data-piece="level"]'); await h.drag([a, [a[0] - 10, a[1] - 40], [to[0], to[1] + 70]], { step: 14 }); }],
    ['tap a wall to pick it', async h => h.tapAt(...await on(h, 0, 40, -3))],
    ['tap a corner to pick it', async h => h.tapAt(...await at(h, 1))],
    ['tap the empty drawing', async h => { const b = await h.ev(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return [s.x + 16, s.y + 40]; }); await h.tapAt(...b); }],
  ];
  for (const style of ['fpc', 'paper']) for (const from of ['pinched in', 'fitted']) for (const [name, act] of ACTIONS) {
    const h = await open(PAGE, [414, 810], { calm: true, browser, style });
    await h.ev(s => { if (__t.S.style !== s) __t.S.style = s; }, style); await load(h, SQ, { set: false }); await h.ev(() => __t.act('fit')); await h.wait(300); await h.ev(() => { window.__t.fit0 = __t.cam.s; }); if (from === 'pinched in') await pinchIn(h);
    const s0 = await h.ev(() => __t.cam.s); let err = null; try { await act(h); } catch (e) { err = e.message; } await h.wait(700); const s1 = await h.ev(() => __t.cam.s), seen = await h.ev(() => { if (!__t.sel) return true; const b = document.querySelector('#stage').getBoundingClientRect(), k = __t.pads.find(k => k.id === __t.sel.id); return !k || (k.x > 0 && k.x < b.width && k.y > 0 && k.y < b.height); });
    const tag = `${style === 'fpc' ? 'Floor Plan Creator style' : 'earlier style'}, ${from}, ${name}`;
    line(!err && Math.abs(s1 - s0) < 1e-6, `${tag}: the zoom stays (${s0.toFixed(4)} → ${s1.toFixed(4)})${err ? ' error ' + err : ''}`);
    if (!OLD && /^carry/.test(name)) line(seen, `${tag}: what was let go is on the screen`);
    if (h.errors.length) line(false, `${tag}: script error ${h.errors[0]}`); await h.ctx.close();
  }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

// an interruption in the middle of a touch (a call comes in, the page scrolls away): nothing is added, deleted or left half done
const { open } = require('./hand.cjs');
(async () => {
  const h = await open([336, 716]); let bad = 0; const same = async (t, b) => { const c = await h.ev(() => [!!__t.drag, !!__t.live, !!__t.carry, document.querySelector('#wbin').hidden]), ok = await h.bare() === b && !c[0] && !c[1] && !c[2] && c[3]; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', t, ok ? '' : c); }, cut = async (from, to) => { await h.drag([from, to], { stay: true }); await h.T('touchCancel', []); await h.wait(150); };
  await h.go(1); let b = await h.bare(); await h.tapAt(...await h.wall(3, .4)); await h.still(); await cut(await h.mid('[data-act="way:add"]'), await h.wall(1, .5)); await same('way 1: dragging Add point, interrupted', b);
  await h.go(2); b = await h.bare(); await h.tapAt(...await h.wall(0, .4)); await h.still(); const k = (await h.pad('plus'))[0]; await cut([k[0], k[1]], [k[0], k[1] - 40]); await same('way 2: pulling a +, interrupted', b);
  await h.go(3); b = await h.bare(); await cut(await h.corner(3), await h.mid('#tray')); await same('way 3: a point over the bin, interrupted', b); await h.go(3); await cut(await h.mid('[data-piece="corner"]'), await h.wall(0, .5)); await same('way 3: dragging Point, interrupted', b);
  await h.go(4); b = await h.bare(); await h.tapAt(...await h.wall(3, .4)); await h.still(); const w = await h.p.locator('#wbar .wt').boundingBox(); await cut([w.x + 60, w.y + 20], [w.x + 90, w.y + 22]); await same('way 4: a finger on the bar, interrupted', b); const n = await h.mid('#wbar .kn'); await cut(n, [n[0] - 60, n[1]]); await same('way 4: sliding a knob, interrupted', b);
  await h.go(5); b = await h.bare(); await h.tap('[data-act="way:tool:add"]'); const p = await h.wall(0, .4); await h.T('touchStart', [p]); await h.wait(30); await h.T('touchCancel', []); await h.wait(150); await same('way 5: a tap with the tool on, interrupted', b);
  console.log(h.errors.join('\n') || 'no script errors'); await h.browser.close(); process.exitCode = bad || h.errors.length ? 1 : 0;
})();

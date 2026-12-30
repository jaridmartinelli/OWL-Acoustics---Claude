// Two faults the guide thread found on the live page (Dec 30), checked on 360 x 640, 414 x 810 and 850 x 390:
//   1. the right-hand list's drop-down showed "Windo": each entry (Doors, Windows, Pianos) must fit whole beside its arrow
//   2. dragging a piano said "Let go here to cancel" over the room, where letting go places it: while a piece is carried, the words must match what
//      letting go does, step by step; and the piano must then be placed. A drag that never reaches a placing spot fails (nothing checked).
// PAGE=<older page> passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810], [850, 390]]) for (const theme of ['light', 'dark']) {
    const where = `${size.join('x')} ${theme}`, h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme);
    await load(h, 'P.make([[0,0],[157.5,0],[157.5,143.25],[0,143.25]])', { set: false });
    for (const k of ['door', 'window', 'pi:parlor']) {
      const v = await h.ev(k => { __t.sel = null; __t.act('tab:add'); if (__t.catFor) __t.catFor(k); __t.refresh(); const s = document.querySelector('#kinds select'); if (!s || !s.offsetWidth) return null; const cs = getComputedStyle(s), c = document.createElement('canvas').getContext('2d'); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; const t = s.options[s.selectedIndex].text, w = c.measureText(t).width + (parseFloat(cs.letterSpacing) || 0) * t.length, room = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (cs.appearance === 'none' ? 0 : 20); return { t, w: +w.toFixed(1), room: +room.toFixed(1) }; }, k);   /* the phone's own arrow takes about 20 px */
      line(v && v.w <= v.room, `${where}: the drop-down shows "${v && v.t}" whole (${v ? v.w + ' px of text in ' + v.room + ' px' : 'no drop-down'})`);
    }
    await h.ev(() => { __t.act('tab:add'); __t.catFor('pi:parlor'); __t.refresh(); }); await h.wait(300);
    const a = await h.mid('[data-piece="pi:parlor"]'), st = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }), to = [st[0] + st[2] * .4, st[1] + st[3] * .45];
    await h.T('touchStart', [a]); await h.wait(40); let placing = 0, wrong = [];
    for (let i = 1; i <= 16; i++) { await h.T('touchMove', [[a[0] + (to[0] - a[0]) * i / 16, a[1] + (to[1] - a[1]) * i / 16]]); await h.wait(40); const [live, t, carried] = await h.ev(() => [!!__t.live, ((document.querySelector('#hint') || {}).textContent || '') + ' ' + ((document.querySelector('#psay') || {}).textContent || ''), !document.querySelector('#ghost').hidden]); if (!carried) continue; if (live) placing++; if (live === /cancel/i.test(t)) wrong.push(`step ${i}: ${live ? 'places' : 'cancels'} but says "${t.trim().slice(0, 50)}"`); }
    await h.T('touchEnd', []); await h.wait(300); const placed = await h.ev(() => (__t.room().pi || []).length);
    line(placing > 0 && placed === 1, `${where}: the carried piano reaches a placing spot and is placed (${placing} placing steps, ${placed} placed)`);
    line(!wrong.length, `${where}: while the piano is carried, the words match what letting go does${wrong.length ? ': ' + wrong.slice(0, 3).join('; ') : ''}`);
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// The owner's item 12 fixes (Dec 30), checked on 360 x 640 and 414 x 810:
//   1. "Half-inch rounding … Fix this": type 14′ 5 3/16″ on one wall; the equal wall across reads 14′ 5 3/16″ too (it read 14′ 5″)
//   2. "Search box above the door list … Add it back": a search box above the Doors / Windows / Pianos list; it looks through all three; typing keeps focus
//   3. "Follow the phone's light or dark … Fix this if its a glitch": after Dark, Like the phone can be chosen again and follows the phone
//   4. "Angle question … Fix if this is a problem": a typed angle that would change typed sizes asks which may change; nothing changes before the pick;
//      the pick changes only those; Keep leaves the room as it was. No lock comes back.
// PAGE=<older page> passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) {
    const where = size.join('x'), h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('x'); });
    // 1
    await load(h, 'P.make([[0,0],[180,0],[180,144],[0,144]])', { set: false });
    const nums = await h.ev(() => { const r = __t.room(), g = __t.P.setLength(r, r.w[0].id, 173.1875, 1 / 16); __t.put(g.room); __t.sel = null; __t.refresh(); return new Promise(ok => setTimeout(() => { const R = __t.room(); ok(__t.lines.filter(e => e.key === 'len:' + R.w[0].id || e.key === 'len:' + R.w[2].id).map(e => e.text)); }, 200)); });
    line(nums.length === 2 && nums.every(t => t === '14′ 5 3/16″'), `${where}: the wall across a typed 14′ 5 3/16″ reads the same (${nums.join(' | ')})`);
    // 2
    await h.ev(() => { __t.act('tab:add'); __t.refresh(); }); await h.wait(250); const box = await h.ev(() => { const q = document.querySelector('#kinds .ks input'), l = document.querySelector('#kinds .kl'), sel = document.querySelector('#kinds select'); if (!q || !l) return null; const a = q.closest('.ks').getBoundingClientRect(), b = l.getBoundingClientRect(), k = document.querySelector('#kinds').getBoundingClientRect(); return { above: a.bottom <= b.top + 1 && (!sel || sel.getBoundingClientRect().bottom <= a.top + 1), inside: a.left >= k.left - .5 && a.right <= k.right + .5, px: parseFloat(getComputedStyle(q).fontSize) }; });
    line(!!box && box.above && box.inside && box.px >= 16, `${where}: a search box sits under the drop-down, above the list, inside it (${JSON.stringify(box)})`);
    if (box) { await h.tap('#kinds .ks input'); await h.p.keyboard.type('fold'); await h.wait(200); const a = await h.ev(() => [document.activeElement && document.activeElement.matches('#kinds .ks input'), [...document.querySelectorAll('#kinds .kl [data-piece]')].map(b => b.dataset.piece).join()]);
      line(a[0] && a[1] === 'folding,dfolding', `${where}: "fold" finds Folding and Double folding, and the box keeps the cursor (${a[1]})`);
      await h.p.keyboard.press('Control+A'); await h.p.keyboard.type('piano'); await h.wait(150); const b = await h.ev(() => [...document.querySelectorAll('#kinds .kl [data-piece]')].length); line(b === 5, `${where}: "piano" finds the 5 pianos from the Doors entry (${b})`);
      await h.p.keyboard.press('Control+A'); await h.p.keyboard.type('window'); await h.wait(150); const c = await h.ev(() => [...document.querySelectorAll('#kinds .kl [data-piece]')].map(b => b.dataset.piece).join()); line(c === 'window', `${where}: "window" finds the window (${c})`);
      await h.p.keyboard.press('Control+A'); await h.p.keyboard.type('zzz'); await h.wait(150); const d = await h.ev(() => document.querySelector('#kinds .kl').textContent.trim()); line(d === 'No match', `${where}: nothing found says "No match" (${d})`);
      await h.p.keyboard.press('Escape'); await h.wait(150); const e = await h.ev(() => document.querySelectorAll('#kinds .kl [data-piece]').length); line(e === 11, `${where}: Escape clears it and the Doors entry is back (${e})`); }
    // 3
    await h.ev(() => { __t.act('x'); __t.act('settings'); }); await h.wait(250); const looks = await h.ev(() => [...document.querySelectorAll('[data-act^="look:"]')].map(b => b.dataset.act)); line(looks.includes('look:auto') && looks.includes('look:light') && looks.includes('look:dark'), `${where}: Canvas offers Like the phone, Light and Dark (${looks.join(', ')})`);
    if (looks.includes('look:auto')) { await h.tap('[data-act="look:dark"]'); await h.wait(150); await h.tap('[data-act="look:auto"]'); await h.wait(150); await h.p.emulateMedia({ colorScheme: 'light' }); await h.wait(200); const l1 = await h.ev(() => [__t.S.look, getComputedStyle(document.querySelector('#stage')).backgroundColor]); await h.p.emulateMedia({ colorScheme: 'dark' }); await h.wait(200); const l2 = await h.ev(() => getComputedStyle(document.querySelector('#stage')).backgroundColor);
      line(l1[0] === 'auto' && l1[1] !== l2, `${where}: after Dark, Like the phone follows the phone again (${l1[1]} → ${l2})`); await h.p.emulateMedia({ colorScheme: 'light' }); }
    await h.ev(() => __t.act('x'));
    // 4
    await load(h, 'P.make([[0,0],[180,0],[180,144],[0,144]])', { set: true }); const r0 = await h.ev(() => JSON.stringify(__t.room().p));
    await h.ev(() => { const r = __t.room(); __t.sel = { t: 'c', id: r.p[1].id }; __t.refresh(); __t.act('type'); }); await h.wait(200); for (const k of ['1', '0', '0', 'OK']) { await h.ev(k => { const b = document.querySelector(`[data-key="${k}"]`); if (b) b.click(); }, k); await h.wait(60); } await h.wait(300);
    const q = await h.ev(() => ({ clash: !!__t.clash, opts: __t.clash ? __t.clash.ask.map(a => a.name) : [], same: JSON.stringify(__t.room().p), set: __t.room().w.every(w => w.set) }));
    line(q.clash && q.opts.length >= 2 && q.same === r0 && q.set, `${where}: a typed 100° on a fully typed room asks which sizes may change, and nothing changes yet (${q.opts.join(' / ') || 'no question'})`);
    if (q.clash) { await h.tap('#tray [data-act="keep"], [data-act="keep"]'); await h.wait(200); const k = await h.ev(() => [!!__t.clash, JSON.stringify(__t.room().p)]); line(!k[0] && k[1] === r0, `${where}: Keep it as it was leaves the room unchanged`); }
    await h.ev(() => { const r = __t.room(); __t.sel = { t: 'c', id: r.p[1].id }; __t.refresh(); __t.act('type'); }); await h.wait(200); for (const k of ['1', '0', '0', 'OK']) { await h.ev(k => { const b = document.querySelector(`[data-key="${k}"]`); if (b) b.click(); }, k); await h.wait(60); } await h.wait(300);
    if (await h.ev(() => !!__t.clash)) { const pick = await h.ev(() => __t.clash.ask[1].ids || [__t.clash.ask[1].id]); await h.tap('#edit [data-act^="give:"] >> nth=1'); await h.wait(250); const g = await h.ev(pick => { const r = __t.room(); return { ang: +__t.P.angle(r, 1).toFixed(2), unset: r.w.filter(w => !w.set).map(w => w.id).sort().join(), want: pick.slice().sort().join(), hint: document.querySelector('#hint').textContent }; }, pick);
      line(g.ang === 100 && g.unset === g.want && /changed to fit the angle/.test(g.hint), `${where}: the pick changes only those walls, and says so ("${g.hint}")`); } else line(false, `${where}: the question came back the second time`);
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

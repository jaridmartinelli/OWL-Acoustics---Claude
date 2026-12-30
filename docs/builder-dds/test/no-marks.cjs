// U-66, the "?" marks (owner, Dec 30: "5. Remove"; the coordinator: and every hint or label that mentions them). A fresh room has every size still to
// measure; no number on the plan, in either look, light or dark, at 360 x 640 and 414 x 810, may carry a "?", and no hint, help page or button may talk
// about one. Fails when it finds no numbers. PAGE=<older page> passes only if that build fails some.
const { open, chromium } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) for (const style of ['fpc', 'paper']) for (const theme of ['light', 'dark']) {
    const where = `${size.join('x')} ${style === 'fpc' ? 'Blueprint' : 'earlier style'} ${theme}`, h = await open(PAGE, size, { calm: true, browser, style });
    await h.ev(([s, t]) => { __t.S.style = s; __t.act('look:' + t); __t.act('x'); __t.refresh && __t.refresh(); }, [style, theme]); await h.wait(250);
    const v = await h.ev(() => { const nums = [...document.querySelectorAll('#nums .num')].filter(e => !e.classList.contains('gone') && e.getBoundingClientRect().width > 0); return { n: nums.length, asks: nums.filter(e => /ask/.test(e.className)).length, marked: nums.filter(e => /\?/.test(e.textContent) || e.querySelector('.q')).map(e => e.textContent.trim()), hint: (document.querySelector('#hint') || {}).textContent || '' }; });
    line(v.n > 0 && v.asks > 0, `${where}: the fresh room shows ${v.n} numbers, ${v.asks} still to measure`);
    line(v.n > 0 && !v.marked.length, `${where}: no number carries a ? (${v.marked.join(', ') || 'none'})`);
    line(!/“\?”|"\?"|a \?/.test(v.hint), `${where}: the hint does not mention a ? ("${v.hint.trim()}")`);
    if (style === 'fpc' && theme === 'light') { const help = await h.ev(async () => { const out = []; for (const k of ['help', 'menu']) { try { __t.openSheet ? __t.openSheet(k) : __t.act(k); } catch { } await new Promise(r => setTimeout(r, 150)); const V = document.querySelector('#veil'); if (V && !V.hidden) out.push(V.textContent); try { __t.act('x'); } catch { } } return out.join(' | '); });
      const all = await h.ev(() => [...document.scripts].map(s => s.textContent).join('\n').match(/'[^'\n]{0,200}[“"]\?[”"][^'\n]{0,200}'/g) || []); line(!/[“"]\?[”"]/.test(help) && !all.filter(t => /measur|type|size/i.test(t)).length, `${where}: no help page or hint text talks about a ? (${all.filter(t => /measur|type|size/i.test(t)).length} found)`); }
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

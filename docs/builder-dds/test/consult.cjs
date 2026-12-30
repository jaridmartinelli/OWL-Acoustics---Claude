// U-66, the consulting popup (owner, Dec 30: "7. owlacoustics@gmail.com", no phone number). Typing a size past the limit opens it; it has an Email button
// for that address, the address as text you can read and select, and Copy the address; no call button. 360 x 640 and 414 x 810, light and dark.
// PAGE=<older page> passes only if that build fails some.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const lum = h => { const c = h.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) for (const theme of ['light', 'dark']) {
    const where = `${size.join('x')} ${theme}`, h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => { }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme);
    await load(h, 'P.make([[0,0],[180,0],[180,144],[0,144]])', { set: false }); await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); __t.act('type'); }); await h.wait(150);
    for (const k of ['1', '5', '0', 'ft', 'OK']) { await h.ev(k => { const b = document.querySelector(`[data-key="${k}"]`); if (b) b.click(); }, k); await h.wait(50); } await h.wait(250);
    const v = await h.ev(() => { const V = document.querySelector('#veil'); if (!V || V.hidden) return null; const a = [...V.querySelectorAll('a')].map(e => e.getAttribute('href')), ad = V.querySelector('.addr .mail'), cs = ad && getComputedStyle(ad), bg = (() => { let e = ad; while (e && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') e = e.parentElement; return e ? getComputedStyle(e).backgroundColor : 'rgb(255,255,255)'; })(); return { a, text: ad ? ad.textContent : '', sel: cs ? cs.userSelect || cs.webkitUserSelect : '', fg: cs ? cs.color : '', bg, copy: !!V.querySelector('[data-act="copytext:mail"]') }; });
    line(!!v && v.a.some(x => /^mailto:owlacoustics@gmail\.com/.test(x)) && !v.a.some(x => /^tel:/.test(x)), `${where}: the popup has an Email button for owlacoustics@gmail.com and no call button (${v ? v.a.join(', ') : 'no popup'})`);
    line(!!v && v.text === 'owlacoustics@gmail.com' && /all/.test(v.sel) && v.copy, `${where}: the address stands as text you can select, with Copy the address (${v ? v.text + ', ' + v.sel : ''})`);
    if (v && v.fg) line(ratio(v.fg, v.bg) >= 4.5, `${where}: the address reads at ${ratio(v.fg, v.bg).toFixed(1)}:1 (4.5:1 at least)`);
    if (v && v.copy) { await h.tap('#veil [data-act="copytext:mail"]'); await h.wait(200); const c = await h.ev(() => navigator.clipboard.readText().catch(() => '')); const said = await h.ev(() => (document.querySelector('#veil [data-act="copytext:mail"]') || {}).textContent || ''); line(c === 'owlacoustics@gmail.com' || /blocked/.test(said), `${where}: Copy the address puts it on the clipboard (${c || said.trim()})`); }
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

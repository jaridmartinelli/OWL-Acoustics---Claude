// Audit row 97 (owner, Dec 29: "Make sure that any design we develop adheres to the legal standard", WCAG 2.1 contrast minimum, AA): every text the page
// shows, on every screen, light and dark, at 360 x 640 and 414 x 810: 4.5 to 1 (3 to 1 for large text: 24 px, or 18.66 px bold). The colour is the
// text's own with every faded parent counted, on the first solid background behind it. Buttons that are switched off are exempt (WCAG 1.4.3).
// Text the style sheet puts in (::before, ::after) counts too: the grey 0 of an empty size field was 2.96 to 1 (the audit's find); dd93fcc fails it.
// Text drawn on the canvas is checked by its own checks (notes/contrast, piano). Fails when it finds no text. PAGE=<older page> passes only if that build
// fails some. FAULT=1 plants one low-contrast text (the hint line in a pale grey) and passes only if every screen with a hint then fails: a second proof that it bites.
const { open, chromium, load } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e' || !!process.env.FAULT;
const ROOM = 'P.make([[0,0],[180,0],[180,144],[0,144]])', HOLES = { o: [['door', 1, 56, {}], ['window', 3, 54, {}]] };
const SCREENS = [
  ['plan', h => h.ev(() => { __t.sel = null; __t.refresh(); })],
  ['wall picked', h => h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); })],
  ['typing a size', h => h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); __t.act('type'); })],
  ['inches field empty', h => h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); __t.act('type'); const b = document.querySelector('[data-key="<"], [data-key="back"]'); for (let i = 0; i < 4 && b; i++) b.click(); })],
  ['door picked', h => h.ev(() => { __t.sel = { t: 'o', id: __t.room().o[0].id }; __t.refresh(); })],
  ['door menu', h => h.ev(() => { __t.sel = { t: 'o', id: __t.room().o[0].id }; __t.refresh(); __t.act('omenu'); })],
  ['Add list', h => h.ev(() => { __t.act('tab:add'); })],
  ['View', h => h.ev(() => { __t.act('tab:view'); })],
  ['3D', h => h.ev(() => { __t.act('large'); })],
  ['facing a wall', h => h.ev(() => { __t.act('large'); __t.act('wall'); })],
  ['Snap', h => h.ev(() => { __t.act('tab:snap'); })],
  ['More', h => h.ev(() => { __t.act('tab:more'); })],
  ['Settings', h => h.ev(() => { __t.act('settings'); })],
  ['How it works', h => h.ev(() => { __t.act('help'); })],
  ['Share', h => h.ev(() => { __t.act('share'); })],
  ['Export', h => h.ev(() => { __t.act('export'); })],
  ['Floors', h => h.ev(() => { __t.act('floors'); })],
  ['drawing a room', h => h.ev(() => { __t.act('tab:shape'); __t.act('pen'); })],
  ['drawing a room, two walls in', h => h.ev(() => { __t.act('tab:shape'); __t.act('pen'); const c = __t.pen; c.pts = [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 120 }]; c.end = { x: 48, y: 120 }; __t.refresh(); })],
  ['which size question', async h => { await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); __t.act('type'); }); for (const k of ['9', 'ft', 'OK']) await h.ev(k => { const b = document.querySelector(`[data-key="${k}"]`); if (b) b.click(); }, k); }],
  ['raised floor picked', h => h.ev(() => { const q = __t.P.clone(__t.room()); q.f = [{ id: 'f1', x: 30, y: 30, w: 30, d: 24, z: 12 }]; __t.commit(q); __t.sel = { t: 'f', id: 'f1' }; __t.refresh(); })],
];
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0, texts = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) for (const theme of ['light', 'dark']) for (const [name, go] of SCREENS) {
    const where = `${size.join('x')} ${theme}, ${name}`, h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, ROOM, HOLES); await h.wait(150);
    if (process.env.FAULT) await h.ev(() => { const s = document.createElement('style'); s.textContent = '#hint{color:#a9b0b8 !important}'; document.head.append(s); });
    try { await go(h); } catch (e) { line(false, `${where}: could not open it (${String(e.message).slice(0, 80)})`); await h.p.close(); continue; } await h.wait(700);
    const low = await h.ev(() => {
      const rgba = c => { const v = (c.match(/[\d.]+(e-?\d+)?/g) || ['0', '0', '0', '0']).map(Number); return [v[0], v[1], v[2], v[3] ?? 1]; }, lum = v => { const c = v.slice(0, 3).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
      const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat(1); };
      const bgOf = e => { const st = []; for (let q = e; q; q = q.parentElement) { const c = rgba(getComputedStyle(q).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 1) break; } let b = rgba(getComputedStyle(document.body).backgroundColor); if (b[3] < 1) b = [255, 255, 255, 1]; for (let i = st.length - 1; i >= 0; i--) b = over(st[i], b); return b; };
      const fade = e => { let o = 1; for (let q = e; q; q = q.parentElement) o *= +getComputedStyle(q).opacity; return o; };
      const out = []; let seen = 0;
      for (const e of document.querySelectorAll('body *')) {
        if (!(e instanceof HTMLElement) || e.closest('#ceilHost, svg, canvas, .sr, [aria-hidden="true"]')) continue; const own = [...e.childNodes].some(t => t.nodeType === 3 && t.textContent.trim()) || (e.matches('input') && (e.value || e.placeholder));
        if (!own || !e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
        if (e.closest('[disabled], [aria-disabled="true"]')) continue; const ph = e.matches('input') && !e.value, c0 = rgba(ph ? getComputedStyle(e, '::placeholder').color : cs.color), f = fade(e); if (f < .05) continue; seen++;
        const b = bgOf(e), fg = over([c0[0], c0[1], c0[2], c0[3] * f], b), L = [lum(fg), lum(b)].sort((x, y) => y - x), ratio = (L[0] + .05) / (L[1] + .05), px = parseFloat(cs.fontSize), big = px >= 24 || px >= 18.66 && +cs.fontWeight >= 700, need = big ? 3 : 4.5;
        if (ratio < need - .005) out.push(`"${(e.value || e.placeholder || e.textContent).trim().slice(0, 24)}" ${ratio.toFixed(2)} (needs ${need})`); }
      for (const e of document.querySelectorAll('body *')) for (const pe of ['::before', '::after']) {   /* text put in by the style sheet, as the grey 0 in an empty size field (the audit's row 97 find) */
        if (!(e instanceof HTMLElement) || e.closest('#ceilHost, svg, canvas, .sr, [aria-hidden="true"], [disabled], [aria-disabled="true"]')) continue; const ps = getComputedStyle(e, pe), t = (ps.content || '').replace(/^["']|["']$/g, ''); if (!/[0-9A-Za-z]/.test(t) || ps.content === 'none' || ps.display === 'none') continue;
        if (!e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || getComputedStyle(e).visibility === 'hidden') continue; const f = fade(e); if (f < .05) continue; seen++;
        const c0 = rgba(ps.color), b = bgOf(e), fg = over([c0[0], c0[1], c0[2], c0[3] * f], b), L = [lum(fg), lum(b)].sort((x, y) => y - x), ratio = (L[0] + .05) / (L[1] + .05), px = parseFloat(ps.fontSize), big = px >= 24 || px >= 18.66 && +ps.fontWeight >= 700, need = big ? 3 : 4.5;
        if (ratio < need - .005) out.push(`"${t.slice(0, 24)}" (${pe}) ${ratio.toFixed(2)} (needs ${need})`); }
      return { out, seen }; });
    texts += low.seen; line(low.seen > 0 && !low.out.length, `${where}: ${low.seen} texts${low.out.length ? ', low: ' + [...new Set(low.out)].slice(0, 4).join('; ') : ''}`);
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); if (!texts) { console.log('FAIL  no text found'); process.exit(1); }
  console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass (${texts} texts)`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

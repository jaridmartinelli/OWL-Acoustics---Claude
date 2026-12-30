// U-66, hints must say what a slide does (coordinator, Dec 30: sliding anywhere stays off, so "correct them"). In Blueprint a slide away from a picked
// door, window, raised floor, slant or nook does not move it, so no hint may say "anywhere", and a drag on the piece itself does move it; a new nook says
// "Pull its corners", and a corner pull changes it. In the earlier style a slide away still moves the picked piece and its hints still say so (earlier style keeps its
// look). Fails when it picks nothing. PAGE=<older page> passes only if that build fails some.
const { open, chromium, load, reveal, pieceTap, st } = require('./lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0, picked = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const style of ['fpc', 'paper']) for (const kind of ['door', 'window', 'level', 'slant', 'nook']) {
    const look = style === 'fpc' ? 'Blueprint' : 'earlier style', h = await open(PAGE, [414, 810], { calm: true, browser, style });
    await load(h, 'P.make([[0,0],[240,0],[240,180],[0,180]])', { set: false }); await h.ev(s => { __t.S.style = s; __t.act('x'); __t.refresh(); }, style); await h.wait(120);
    await reveal(h, kind); await pieceTap(h, kind).catch(() => 0); await h.wait(300);
    const a = await h.ev(() => ({ sel: __t.sel && __t.sel.t, hint: (document.querySelector('#hint') || {}).textContent || '', sig: JSON.stringify(__t.room()) }));
    if (!a.sel) { line(false, `${look} ${kind}: nothing picked after adding it ("${a.hint}")`); await h.p.close(); continue; } picked++;
    const far = await h.ev(() => { const s = document.querySelector('#stage').getBoundingClientRect(); return [s.x + s.width - 24, s.y + s.height - 30]; });
    await h.drag([far, [far[0] - 40, far[1] - 30]], { steps: 10 }); await h.wait(250); const b = await h.ev(() => ({ sel: __t.sel && __t.sel.t, sig: JSON.stringify(__t.room()), hint: (document.querySelector('#hint') || {}).textContent || '' }));
    const away = b.sig !== a.sig, says = /anywhere|slide your finger/i.test(a.hint);
    line(!says || away, `${look} ${kind}: the hint ${says ? 'says a slide moves it' : 'does not say a slide moves it'} and a slide away ${away ? 'moves' : 'does not move'} it ("${a.hint}")`);
    if (style === 'fpc' && kind === 'nook') { const un = await h.ev(() => { const B = document.querySelector('#edit'), s = document.querySelector('#stage').getBoundingClientRect(); if (!B || B.hidden) return []; const q = B.getBoundingClientRect(); return __t.pads.filter(k => k.x + s.x < q.right && k.y + s.y < q.bottom + 14).map(k => k.t); }); line(!un.length, `Blueprint nook: the new nook's handles are clear of the size box (${un.length} under it)`); const s0 = await h.ev(() => JSON.stringify(__t.room())), p = await h.ev(() => { const k = __t.pads.find(k => k.t === 'c'), s = document.querySelector('#stage').getBoundingClientRect(); return k ? [k.x + s.x, k.y + s.y] : null; }); if (p) { await h.drag([p, [p[0], p[1] - 40]], { steps: 12 }); await h.wait(250); } line(/corners/.test(a.hint) && !!p && await h.ev(() => JSON.stringify(__t.room())) !== s0, `Blueprint nook: "Pull its corners" changes it ("${a.hint}")`); }
    else if (style === 'fpc' && /Drag it/.test(a.hint) && b.sel) { const p = await h.ev(() => { const s = document.querySelector('#stage').getBoundingClientRect(), r = __t.room(); if (__t.sel.t === 'f') { const L = (r.f || []).find(a => a.id === __t.sel.id); return L ? [__t.X(L.x + L.w / 2) + s.x, __t.Y(L.y + L.d / 2) + s.y] : null; } const k = __t.pads.find(k => k.on || k.id === (__t.sel && __t.sel.id)) || __t.pads[0]; return k && k.x !== undefined ? [k.x + s.x, k.y + s.y] : null; });   /* a raised floor is dragged from its middle */
      if (p) { const s0 = await h.ev(() => JSON.stringify(__t.room())); await h.drag([p, [p[0] + 30, p[1] + 20]], { steps: 10 }); await h.wait(250); line(await h.ev(() => JSON.stringify(__t.room())) !== s0, `Blueprint ${kind}: "Drag it" moves it when the drag starts on it`); } }
    if (h.errors.length) line(false, `${look} ${kind}: script error ${h.errors[0]}`); await h.p.close();
  }
  if (!picked) line(false, 'nothing was picked');
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

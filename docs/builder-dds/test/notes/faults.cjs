// U-64: the three note faults the notes mockup found in the builder (Dec 29), and what saved rooms and the room's exports do with notes.
//   1. a tap away while writing keeps the words  2. two walls made one by Delete point keep both notes whole after Save (40 letters cut them before)
//   3. Share as words and Export drawing carry every shown note, never a hidden one  4. a room saved before U-64 opens with its note as a notepad
// 360 x 640 and 414 x 810. PAGE=<older page> passes only if that build fails some.
const { open, chromium, load } = require('../lab-kit.cjs'), PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
const A = 'First piece note that is forty letters lo', B = 'Second piece note that is forty letters l';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  for (const size of [[360, 640], [414, 810]]) {
    const where = size.join('x'), h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(() => { __t.S.style = 'fpc'; __t.act('x'); });
    const st = await h.ev(() => { const b = document.querySelector('#stage').getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; });
    // 1. tap away keeps the words
    await load(h, 'P.make([[0,0],[200,0],[200,150],[0,150]])', { set: true });
    await h.ev(() => { __t.sel = { t: 'w', id: __t.room().w[0].id }; __t.refresh(); }); await h.wait(300);
    if (await h.ev(() => !!document.querySelector('[data-act="note"]'))) { await h.tap('[data-act="note"]'); await h.wait(200); await h.tap('#noteText'); await h.p.keyboard.type('Outlet behind the couch'); await h.wait(50); await h.tapAt(st[0] + 20, st[1] + st[3] - 20); await h.wait(300); }
    let t = await h.ev(() => (__t.room().w[0].note || {}).text || ''); line(t === 'Outlet behind the couch', `${where}: a tap away while writing keeps the words ("${t}")`);
    // 2. Delete point joins two walls and their notes; Save keeps both whole
    await load(h, `(() => { const r = P.split(P.make([[0,0],[240,0],[240,180],[0,180]]), 0, 100).room; r.w[0].note = { text: '${A}', show: true }; r.w[1].note = { text: '${B}', show: true }; return r; })()`, { set: true });
    await h.ev(() => { const p = __t.room().p.find(p => p.k); __t.sel = { t: 'c', id: p.id }; __t.refresh(); if (__t.PT) __t.PT.wake(); }); await h.wait(500); if (await h.ev(() => !!document.querySelector('[data-act="ptdel"]'))) { await h.tap('[data-act="ptdel"]'); await h.wait(300); }
    const joined = await h.ev(() => (__t.room().w.find(w => w.note) || {}).note); const id = await h.ev(() => (__t.room().w.find(w => w.note) || {}).id);
    if (id) { await h.ev(id => { __t.sel = { t: 'w', id }; __t.refresh(); }, id); await h.wait(300); if (await h.ev(() => !!document.querySelector('[data-act="note"]'))) { await h.tap('[data-act="note"]'); await h.wait(200); if (await h.ev(() => !!document.querySelector('[data-act="notesave"]'))) await h.tap('[data-act="notesave"]'); await h.wait(200); } }
    t = await h.ev(() => (__t.room().w.find(w => w.note) || { note: {} }).note.text || ''); line(!!joined && t.includes(A) && t.includes(B), `${where}: two walls made one keep both notes whole after Save (${t.length} letters)`);
    // 3. Share as words and Export drawing
    await load(h, `(() => { let r = P.make([[0,0],[200,0],[200,150],[0,150]]); r.w[0].note = { text: 'Outlet thirty in', show: true }; r.w[1].note = { text: 'kept to myself', show: false }; r = P.addOpening(r, 'door', r.w[2].id, 40, {}).room; r.o[0].note = { text: 'Door sticks', show: true }; return r; })()`, { set: true });
    const ex = await h.ev(() => ({ w: __t.words ? __t.words() : '', s: __t.svgText ? __t.svgText() : '' }));
    line(/Outlet thirty in/.test(ex.w) && /Door sticks/.test(ex.w) && !/kept to myself/.test(ex.w), `${where}: Share as words has the shown notes and not the hidden one`);
    line(/Outlet thirty in/.test(ex.s) && /Door sticks/.test(ex.s) && !/kept to myself/.test(ex.s), `${where}: Export drawing has the shown notes and not the hidden one`);
    // 4. a room saved before U-64 (a note with only text and show) opens with a notepad on its wall
    await load(h, `(() => { const r = P.make([[0,0],[319,0],[319,276],[0,276]]); r.w[2].note = { text: 'Hello this is a test to see how long can', show: true }; return r; })()`, { set: true }); await h.wait(300);
    const pad = await h.ev(() => !!(__t.ND && __t.ND.L && __t.ND.L.length)); line(pad, `${where}: an old saved note shows as a notepad on its wall`);
    if (h.errors.length) line(false, `${where}: script error ${h.errors[0]}`); await h.p.close();
  }
  await browser.close(); console.log(OLD ? `older build: ${bad} of ${n} checks fail${bad ? ', as they should' : ' (it should fail some)'}` : `${n - bad} of ${n} checks pass`); process.exit(OLD ? (bad ? 0 : 1) : bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

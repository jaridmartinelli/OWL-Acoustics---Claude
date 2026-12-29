// Video clip of the 3D view (owner, 2026-12-28: "export (save) to a 3D gif or short video clip (whichever is better or both?) to show a few ways to see the model"; then "Video clip").
// One button in the 3D view records a clip that circles the room, looks down from above, then looks across from inside. Checks: the button, progress, Cancel,
// the finished file (MP4 where the browser records it, else WebM), played back in the browser at three moments, the room and view left as they were, hidden notes never in it.
// Also: on a small phone with a Garage door picked, the area is on the floor or waits (it sat above the room). PAGE=<older page> passes only if that build fails some.
const { open, chromium, load, on } = require('./lab-kit.cjs'), fingerFor = (y0, y) => y + 70 >= y0 ? y + 70 : (y + 70 + .3 * y0) / 1.3, PAGE = process.env.PAGE || 'room-lab-e', OLD = PAGE !== 'room-lab-e';
(async () => {
  const browser = await chromium.launch(); let bad = 0, n = 0; const line = (ok, t) => { n++; if (!ok) bad++; if (!ok || !OLD) console.log(`${ok ? 'PASS' : 'FAIL'}  ${t}`); };
  const shot = async (h, name) => { if (!process.env.SHOTS) return; const b = (await h.p.screenshot()).toString('base64'); console.log(`===PNG ${OLD ? 'before' : 'after'}-${name}===`); for (let i = 0; i < b.length; i += 4000) console.log(b.slice(i, i + 4000)); console.log('===END==='); };
  const room = async (theme, size = [414, 810]) => { const h = await open(PAGE, size, { calm: true, browser, style: 'fpc' }); await h.ev(t => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make([[0,0],[157.5,0],[157.5,143.25],[0,143.25]])', { o: [['door', 2, 40, {}], ['window', 0, 50, {}]] }); await h.ev(() => __t.act('fit')); await h.wait(200); return h; };
  const state = h => h.ev(() => JSON.stringify([__t.dataText(), __t.sel]));
  for (const theme of ['light', 'dark']) { const h = await room(theme); try {
    line(!(await h.ev(() => !!document.querySelector('[data-act="video"]'))), `${theme}: no video button on the plan`);
    await h.ev(() => { __t.act('large'); __t.act('tab:view'); }); await h.wait(500); const has = await h.ev(() => { const b = document.querySelector('[data-act="video"]'); return b && b.textContent.trim(); }); line(has === 'Save video', `${theme}: the 3D view's View group has Save video (${has})`); if (has !== 'Save video') { await h.ctx.close(); continue; }
    const s0 = await state(h);
    /* Cancel */
    await h.tap('[data-act="video"]'); await h.wait(1500); let v = await h.ev(() => ({ st: __t.clip() && __t.clip().state, title: document.querySelector('#veil h2') && document.querySelector('#veil h2').textContent, w: parseFloat((document.querySelector('#clipbar i') || {}).style?.width || 0) }));
    line(v.st === 'rec' && v.title === 'Making your video' && v.w > 3, `${theme}: recording shows its progress (${v.title}, ${v.w}%)`); await shot(h, `rec-${theme}`);
    await h.tap('[data-act="cliphalt"]'); await h.wait(300); v = await h.ev(() => ({ clip: !!__t.clip(), sheet: !document.querySelector('#veil').hidden })); line(!v.clip && !v.sheet, `${theme}: Cancel stops it and closes the sheet`);
    await h.wait(1200); line(!(await h.ev(() => !document.querySelector('#veil').hidden)) && (await state(h)) === s0, `${theme}: after Cancel nothing pops up, the room and pick are as they were`);
    /* the whole clip */
    const t0 = Date.now(); await h.tap('[data-act="video"]'); await h.p.waitForFunction(() => __t.clip() && __t.clip().state === 'done', null, { timeout: 45000 }); const took = (Date.now() - t0) / 1000;
    v = await h.ev(async () => { const c = __t.clip(), a = document.querySelector('#clipsave'), vid = document.createElement('video'); vid.muted = true; vid.src = c.url; await new Promise((ok, no) => { vid.onloadeddata = ok; vid.onerror = () => no(Error('no play')); });
      if (!isFinite(vid.duration)) { vid.currentTime = 1e6; await new Promise(ok => vid.onseeked = ok); } const dur = vid.duration, cv = document.createElement('canvas'); cv.width = 72; cv.height = 72; const g = cv.getContext('2d'), frames = [];
      for (const t of [2.5, 7.5, 12]) { vid.currentTime = Math.min(t, dur - .2); await new Promise(ok => vid.onseeked = ok); await new Promise(ok => setTimeout(ok, 120)); g.drawImage(vid, 0, 0, 72, 72); const d = g.getImageData(0, 0, 72, 72).data; let m = 0, q = 0; for (let i = 0; i < d.length; i += 4) { const y = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; m += y; q += y * y; } const k = d.length / 4; frames.push({ sd: Math.sqrt(q / k - (m / k) ** 2), d: [...d].filter((x, i) => i % 4 !== 3) }); }
      const diff = (a, b) => a.d.reduce((s, x, i) => s + Math.abs(x - b.d[i]), 0) / a.d.length;
      return { type: c.blob.type, ext: c.ext, size: c.blob.size, dur, w: vid.videoWidth, h: vid.videoHeight, dl: a && a.getAttribute('download'), video: !!document.querySelector('#clipvid'), hint: (document.querySelector('#cliphint') || {}).textContent, sd: frames.map(f => Math.round(f.sd)), d01: Math.round(diff(frames[0], frames[1])), d12: Math.round(diff(frames[1], frames[2])) }; });
    console.log(`  ${theme}: ${v.type}, ${(v.size / 1048576).toFixed(2)} MB, ${v.dur.toFixed(1)} s, ${v.w}×${v.h}, recorded in ${took.toFixed(1)} s`);
    line(/^video\/(mp4|webm)$/.test(v.type) && v.dl === 'room-3d.' + v.ext && v.video, `${theme}: the finished sheet shows the video and a Save video link named room-3d.${v.ext} (${v.type})`);
    line(v.size > 50000 && v.size < 3 * 1048576, `${theme}: the file is small enough to text (${(v.size / 1048576).toFixed(2)} MB)`);
    line(v.dur > 12 && v.dur < 16 && v.w === 720 && v.h === 720, `${theme}: it plays back: ${v.dur.toFixed(1)} s at ${v.w}×${v.h}`);
    line(v.sd.every(x => x > 8) && v.d01 > 6 && v.d12 > 6, `${theme}: frames from circling, from above and from inside show the room and differ (contrast ${v.sd.join('/')}, change ${v.d01}/${v.d12})`);
    line((await state(h)) === s0, `${theme}: the room and the pick are as they were after the clip`); await shot(h, `done-${theme}`);
    await h.tap('#veil [data-act="x"]'); await h.wait(200); line(!(await h.ev(() => !!__t.clip())), `${theme}: closing the sheet lets the file go`);
    /* notes: a note kept to yourself, or shown, never changes a frame (numbers and notes are not drawn in the clip) */
    const shots = await h.ev(() => { const r = __t.room(), a = __t.clipShot(9); __t.put({ ...r, w: r.w.map((w, i) => i ? w : { ...w, note: { text: 'Private note', show: false } }) }); const b = __t.clipShot(9); const r2 = __t.room(); __t.put({ ...r2, w: r2.w.map((w, i) => i ? w : { ...w, note: { text: 'Shown note', show: true } }) }); const c = __t.clipShot(9); return [a === b, a === c]; });
    line(shots[0] && shots[1], `${theme}: notes, hidden or shown, never appear in the clip`);
    line(!h.errors.length, `${theme}: no script errors${h.errors.length ? ': ' + h.errors[0] : ''}`);
  } catch (e) { line(false, `${theme}: stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  /* on the published page the file is saved through the page's downloads capability (simulated here: a stand-in for the viewer's Save, which this test browser can't show) */
  { const h = await open(PAGE, [414, 810], { calm: true, browser, style: 'fpc' }); try {
    await h.p.addInitScript(() => { window.claude = { use: n => Promise.resolve(n === 'downloads' ? { save: async r => { window.__saved = { name: r.filename, size: r.data && r.data.size, blob: r.data instanceof Blob }; return { status: 'saved' }; } } : null) }; }); await h.p.reload(); await h.wait(500);
    await h.ev(() => { if (__t.S.style !== 'fpc') __t.S.style = 'fpc'; __t.act('x'); }); await load(h, 'P.make([[0,0],[157.5,0],[157.5,143.25],[0,143.25]])', { o: [['window', 0, 50, {}]] }); await h.ev(() => { __t.act('large'); __t.act('tab:view'); }); await h.wait(400);
    const ok = await h.ev(() => !!document.querySelector('[data-act="video"]')); line(ok, 'published page: Save video is there'); if (ok) { await h.tap('[data-act="video"]'); await h.p.waitForFunction(() => __t.clip() && __t.clip().state === 'done', null, { timeout: 45000 });
      const b = await h.ev(() => { const e = document.querySelector('#clipsave'); return e && { tag: e.tagName, act: e.dataset.act }; }); line(b && b.tag === 'BUTTON' && b.act === 'clipsave', `published page: Save video asks through the page's downloads capability (${b && b.tag})`);
      await h.tap('#clipsave'); await h.wait(300); const v = await h.ev(() => ({ s: window.__saved, hint: document.querySelector('#cliphint').textContent })); line(v.s && /^room-3d\.(mp4|webm)$/.test(v.s.name) && v.s.blob && v.s.size > 50000, `published page: the viewer's yes saves ${v.s && v.s.name} (${v.s && (v.s.size / 1048576).toFixed(2)} MB) and says so ("${v.hint}")`); }
  } catch (e) { line(false, `published page: stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  /* small phone, Garage door picked: the area is on the floor or waits */
  for (const theme of ['light', 'dark']) { const h = await open(PAGE, [360, 640], { calm: true, browser, style: 'fpc' }); try { await h.ev(t => { __t.act('look:' + t); __t.act('x'); }, theme); await load(h, 'P.make([[0,0],[157.5,0],[157.5,143.25],[0,143.25]])', { set: false }); await h.ev(() => __t.act('fit')); await h.wait(200);
    await h.ev(() => { __t.sel = null; __t.act('tab:add'); }); await h.wait(150); const tile = await h.ev(() => { const b = document.querySelector('[data-piece="garage"]'); b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; });
    const to = await on(h, 2, 60, -2), fy = fingerFor(tile[1], to[1]); await h.T('touchStart', [tile]); await h.wait(40); for (let i = 1; i <= 3; i++) { await h.T('touchMove', [[tile[0] - 12 * i, tile[1]]]); await h.wait(20); }   /* out of the list to the left first, as a person pulls a piece out */ for (let i = 1; i <= 14; i++) { await h.T('touchMove', [[tile[0] + (to[0] - tile[0]) * i / 14, tile[1] + (fy - tile[1]) * i / 14]]); await h.wait(20); } await h.T('touchEnd', []); await h.wait(500);   /* dragged in, as a person adds it */
    const v = await h.ev(() => { const st = document.querySelector('#stage').getBoundingClientRect(), a = [...document.querySelectorAll('#nums .num')].find(e => e.dataset.num === 'area' && e.offsetWidth), r = __t.room(), Q = r.p.map(p => [__t.X(p.x), __t.Y(p.y)]); if (!a) return { shown: false }; const q = a.getBoundingClientRect(), x = (q.left + q.right) / 2 - st.left, y = (q.top + q.bottom) / 2 - st.top; let c = false; Q.forEach((p, i) => { const d = Q[(i + 1) % Q.length]; if ((p[1] > y) !== (d[1] > y) && x < p[0] + (y - p[1]) / (d[1] - p[1]) * (d[0] - p[0])) c = !c; }); return { shown: true, inside: c, t: a.textContent }; });
    line(!v.shown || v.inside, `small phone, ${theme}, Garage door picked: the area is on the floor or waits (${v.shown ? (v.inside ? 'on the floor' : 'outside the room') : 'waits'})`); await shot(h, `garage-area-${theme}`);
  } catch (e) { line(false, `garage ${theme}: stopped: ${e.message.split('\n')[0]}`); } await h.ctx.close(); }
  await browser.close();
  if (OLD) { console.log(`older build ${PAGE}: ${bad} of ${n} checks fail`); process.exit(bad ? 0 : 1); }
  console.log(bad ? `${bad} FAILED of ${n}` : `all ${n} passed`); process.exit(bad ? 1 : 0);
})();

// Does one touch on the note button also reach "Show on plan", which appears under the finger?
const fs = require('fs'), T = process.env.LAB + '/test/', { open, chromium, load, on } = require(T + 'lab-kit.cjs');
(async () => { const b = await chromium.launch(), out = [];
  for (const [size, calm, hold] of [[[414, 740], true, 45], [[414, 740], false, 45], [[414, 810], true, 45], [[414, 810], false, 45], [[414, 810], true, 120], [[360, 640], true, 45], [[852, 860], true, 45]]) for (const wall of [1, 2]) {
    const h = await open('room-lab-e', size, { browser: b, calm, style: 'fpc' }); await load(h, 'P.make([[0,0],[180,0],[180,144],[0,144]])', { set: true }); await h.ev(() => { __t.act('fit'); }); await h.wait(250);
    await h.ev(() => { window.log = []; for (const k of ['pointerdown', 'pointerup', 'mousedown', 'click', 'focusin']) window.addEventListener(k, e => { const q = e.target.closest && e.target.closest('button,textarea'); log.push(k + ' ' + (q ? q.dataset.act || q.id : e.target.id || e.target.tagName) + (e.detail ? ' d' + e.detail : '') + ' ' + Math.round(performance.now())); }, true); });
    await h.tapAt(...await on(h, wall)); await h.wait(300); await h.ev(() => { log.length = 0; }); const p = await h.mid('#edit [data-act=note]'); await h.tapAt(...p, hold); await h.wait(600);
    const r = await h.ev(() => ({ ticked: (document.querySelector('[data-act=noteshow]') || {}).ariaChecked, focus: document.activeElement.id || document.activeElement.dataset.act || document.activeElement.tagName, log: log.slice(0, 12), under: null }));
    const q = await h.mid('[data-act=noteshow]').catch(() => null); out.push(JSON.stringify({ size, calm, hold, wall, note: p.map(Math.round), showBox: q && q.map(Math.round), ...r })); await h.ctx.close(); }
  fs.writeFileSync('out/probe.txt', out.join('\n')); console.log(out.join('\n')); await b.close(); })();

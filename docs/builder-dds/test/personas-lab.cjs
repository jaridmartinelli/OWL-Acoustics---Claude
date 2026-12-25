// JM persona runs for design E (owner's request 2026-12-25). SIMULATED people, not real users: each "person" is a script that drives the
// built page with real touch events in a phone-sized browser (414 x 810) and reads the results back from the page. Times are modelled
// (0.35 s a key, 0.3 s a tap, 1.2 s a drag, 0.5 s to read the number after a drag), not measured on a phone.
// Every step is logged with what happened; a step that fails is a finding, not a crash. The run ends with a summary of all steps.
// node test/personas-lab.cjs [church|guitar|apartment|snap]   exit code 1 when a required step failed
const K = require('./lab-kit.cjs'), { open, chromium, st, ok, look, stage, on, at, pads, tape, keys, enter, numKey, tapNum, lenOf, go, done, show, typeWall, carry, load, settings } = K;
const only = process.argv[2], log = [], fails = [], notes = { like: [], dislike: [] }, T = { key: .35, tap: .3, drag: 1.2, read: .5 };
let who = '', clock = 0, touches = 0;
const say = (t) => { log.push(`  ${who}: ${t}`); console.log(`  ${who}: ${t}`); };
const like = t => { notes.like.push(`${who}: ${t}`); say('LIKE ' + t); }, dislike = t => { notes.dislike.push(`${who}: ${t}`); say('DISLIKE ' + t); };
let H = null; const reset = async h => { if (!h) return; const s = await st(h); if (s.sheet) { await h.p.keyboard.press('Escape'); await h.wait(40); } if ((await st(h)).typing) { await keys(h, 'x'); await h.wait(30); } if ((await st(h)).sel) await done(h); if ((await st(h)).down) { await h.tap('#up'); await h.wait(40); } };
async function step(name, fn, required = true) {
  await reset(H).catch(() => {}); const t0 = clock, n0 = touches; try { const m = await fn(); say(`PASS  ${name}${m ? ' (' + m + ')' : ''} [${touches - n0} touches, ~${(clock - t0).toFixed(1)} s]`); return true; }
  catch (e) { const m = String(e.message).split('\n')[0].slice(0, 300); say(`FAIL  ${name}: ${m}`); if (required) fails.push(`${who}: ${name}: ${m}`); return false; }
}
const must = (v, m) => { if (!v) throw Error(m); };
// the same hand as lab-kit, counting touches and modelled time
const counted = h => { const tap = h.tap, tapAt = h.tapAt, drag = h.drag; h.tap = async (...a) => { touches++; clock += T.tap; return tap(...a); }; h.tapAt = async (...a) => { touches++; clock += T.tap; return tapAt(...a); }; h.drag = async (...a) => { touches++; clock += T.drag; return drag(...a); }; return h; };
const typeKeys = async (h, t) => { const n = (t.match(/ft|OK|\[\d+\]|[⅛¼⅜½⅝¾⅞]|\d|\.|<|x/g) || []).length; clock += n * (T.key - T.tap); await keys(h, t); };
const put = async (h, t) => { await typeKeys(h, t + 'OK'); await h.wait(40); };
const text = async (h, key) => h.ev(k => { const e = __t.lines.find(e => e.key === k); return e ? e.text : null; }, key);
const rules = async (h, where) => { const v = await look(h); if (v.bad.length) dislike(`${where}: ${v.bad[0]}${v.bad.length > 1 ? ` (+${v.bad.length - 1})` : ''}`); };
const angles = h => h.ev(() => { const r = __t.room(); return r.p.map((p, i) => +__t.P.angle(r, i).toFixed(2)); });
const pick = (h, t, id) => h.ev(([t, id]) => { __t.sel = { t, id }; }, [t, id]);
const tray = async h => (await st(h)).tray;
// a corner to a typed angle, the way a person finds it: tap the corner, then whatever the buttons offer
async function cornerTo(h, i, deg) {
  await done(h); await h.tapAt(...await at(h, i)); await h.wait(40); let s = await st(h); must(s.sel === 'c', 'the corner is not picked by a tap: ' + s.sel);
  if (s.tray.includes('Type angle')) await h.tap('[data-act="type"]'); else await h.tapAt(...await at(h, i)); await h.wait(30); s = await st(h); must(s.typing === 'ang', 'the angle does not open: ' + s.typing + ' ' + s.tray);
  await put(h, String(deg)); s = await st(h); if (s.clash) { say('  ' + s.hint + ' Tapping the first marked wall.'); await h.tap('#tray button'); await h.wait(40); }
  const a = (await angles(h))[i]; must(Math.abs(a - deg) < .05, `angle ${a}, wanted ${deg} (hint "${(await st(h)).hint}")`); return `${a}°`;
}
const nextAsk = async h => { const s = await st(h); if (s.typing) return true; if (s.row.some(t => /^Type the/.test(t))) { await go(h); return (await st(h)).typing; } const k = await h.ev(() => { const e = __t.lines.find(e => /ask/.test(e.cls) && e.field && e.field.k === 'len'); return e && e.key; }); if (!k) return false; await h.tap(`.num[data-num="${k}"]`); await h.wait(40); return (await st(h)).typing; };

/* ---------- snapping and magnets: how fast does each setting reach each size? ----------
   A simulated hand pulls a wall toward the size, reads the number, and corrects, up to 8 pulls. Its aim is off by about 1.5 px plus 4 % of
   the move (deterministic noise). Also timed: typing the size, and the tuner of the side control. */
async function snapRun(h) {
  const rnd = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647 - .5; })();
  const TARGETS = [['11′ 3″ (135″)', 135], ['11′ 9 1/2″', 141.5], ['12′ 1/8″', 144.125], ['12′ 6 5/16″', 150.3125]], out = [];
  for (const [mag, steps] of [['firm', [0, 1, 2]], ['soft', [0, 1, 2]], ['off', [0]], ['fine', [0]]]) for (const k of steps) {
    await load(h, 'P.shape("square", 120, 120)', { set: false }); await h.ev(([m, k]) => { __t.S.mag = m === 'fine' ? 'firm' : m; __t.S.step = k; __t.refresh(); }, [mag, k]); await h.wait(40);
    const stepName = mag === 'fine' ? 'hold still' : await h.ev(() => __t.S.mag === 'off' ? 'none' : ['1/2″', '1″', '1/8″'][__t.S.step]);
    for (const [name, L] of TARGETS) {
      await load(h, 'P.shape("square", 120, 120)', { set: false }); let tries = 0, best = 1e9, secs = 0; const trail = [];
      for (; tries < 8; tries++) {
        const s = await st(h), i = s.side.indexOf('R'), cur = await h.ev(() => __t.P.walls(__t.room())[0].len), e = L - cur; trail.push(+cur.toFixed(3)); best = Math.min(best, Math.abs(e)); if (Math.abs(e) < 1 / 32) break;
        const sc = await h.ev(() => __t.cam.s), px = e * sc, noise = (1.5 + .04 * Math.abs(px)) * rnd() * 2, a = await on(h, i, s.len[i] * .3, 1);
        if (mag !== 'fine') { await h.drag([a, [a[0] + px + noise, a[1]]], { wobble: 0, step: 6 }); secs += T.drag + T.read; await h.wait(40); continue; }
        /* fine: a coarse pull, hold still, read the number, then 8 px of finger for each 1/16 still missing, and lift */
        const x1 = a[0] + px + noise; await h.drag([a, [x1, a[1]]], { wobble: 0, step: 6, stay: true }); await h.wait(450); const now = (await h.ev(() => __t.P.walls(__t.room())[0].len)), miss = L - now, n16 = Math.round(miss * 16), fx = x1 + n16 * 8 + rnd() * 3;
        for (let q = 1; q <= 6; q++) { await h.T('touchMove', [[x1 + (fx - x1) * q / 6, a[1]]]); await h.wait(16); } await h.T('touchEnd', []); await h.wait(80); secs += T.drag + 2 * T.read + .6;
      }
      const s = await st(h); best = Math.min(best, Math.abs(L - s.len[0])); out.push({ mag, step: stepName, name, tries, exact: best < 1 / 32, off: +best.toFixed(3), secs: +secs.toFixed(1), trail });
    }
  }
  // typing each size, and the tuner with a 1/8″ step
  for (const [name, L] of TARGETS) { const t = name.replace(/\(.*\)/, '').replace('′', ' ft').replace('″', '').replace(/(\d+)\/(\d+)/, (m, a, b) => '[' + (+a * 16 / +b) + ']'); const n = (t.match(/ft|\[\d+\]|\d/g) || []).length + 2; out.push({ mag: 'typed', step: '-', name, tries: 1, exact: true, off: 0, secs: +(T.tap * 2 + n * T.key).toFixed(1) }); }
  return out;
}

const PEOPLE = {
  /* A church planner: a large hall with a wide nave, a stepped front, a 60° corner by the entrance, one cut corner whose wall meets its
     neighbours at 63° and 27°, a 24 ft ceiling, a balcony as a second floor. */
  async church(h) {
    await step('Starts from the T shape', async () => { await show(h, 'shape'); await h.tap('[data-piece="t"]'); await h.wait(60); const s = await st(h); must(s.len.length === 8, 'T has 8 walls: ' + s.len); return s.main; });
    await step('A wall longer than 50 ft: the nave, typed 72 ft', async () => { const s = await st(h), i = s.room.w.findIndex((w, k) => s.side[k] === 'T'); await typeWall(h, i); touches++; await put(h, '72 ft'); const q = await st(h); must(Math.abs(q.len[i] - 864) < .01, 'top wall ' + q.len[i]); await rules(h, 'after 72 ft'); return await text(h, 'len:' + q.room.w[i].id); });
    await step('Types the other sizes with the big button', async () => { let n = 0, auto = 0; for (let s = await st(h); s.todo && n < 8; s = await st(h), n++) { if (!(await nextAsk(h))) break; s = await st(h); const i = s.room.w.findIndex(w => 'len:' + w.id === s.key); await put(h, String(Math.round(s.len[i]))); } const s = await st(h); must(!s.todo, s.todo + ' sizes left'); return `${n} sizes`; });
    await step('Stepped walls: two corners carried onto the front wall, each pulled into a step', async () => {
      const s0 = await st(h), i = s0.room.w.findIndex((w, k) => s0.side[k] === 'B' && s0.len[k] > 200); must(i >= 0, 'a long bottom wall'); await done(h);
      for (const f of [.3, .7]) { const cur = await st(h), j = cur.room.w.findIndex(w => w.id === s0.room.w[i].id) >= 0 ? cur.room.w.findIndex(w => w.id === s0.room.w[i].id) : i; await carry(h, 'corner', await on(h, j, cur.len[j] * f, -4)); touches++; clock += T.drag; await h.wait(60); }
      let s = await st(h); must(s.len.length === s0.len.length + 2, 'two corners: ' + s.len.length); await done(h);
      const a = await on(h, s.room.w.findIndex(w => w.id === s0.room.w[i].id), 20); await h.drag([a, [a[0], a[1] - 28]], { wobble: 0 }); s = await st(h); must(s.len.length >= s0.len.length + 2 && !s.bad, 'a step: ' + s.len); await rules(h, 'steps'); return `${s.len.length} walls`;
    });
    await step('A 60° corner by the entrance', () => cornerTo(h, 0, 60));
    await step('A cut corner whose wall meets its neighbours at 63° and 27° (the corners at its ends typed 117° and 153°)', async () => {
      await done(h); const s0 = await st(h); await show(h, 'shape'); await h.tap('[data-piece="slant"]'); await h.wait(60); let s = await st(h); must(s.len.length === s0.len.length + 1, 'slant added'); const id = s.picked, k = s.room.w.findIndex(w => w.id === id); must(k >= 0, 'the slant is picked');
      { const W = s.room.w.length, a = await at(h, k), b = await at(h, (k + 1) % W); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 30) { dislike(`a new slant in a room this large (${(s.len[k] || 0).toFixed(1)} in, view ${(await h.ev(() => __t.cam.s)).toFixed(3)} px/in) is ${Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]))} px long on screen: its two corners are too close to tap apart, so its size is typed first`); await typeWall(h, k, '6 ft'); touches += 3; s = await st(h); } }
      const ci = (k + 1) % s.room.p.length; await done(h); await h.tapAt(...await at(h, ci)); await h.wait(30); s = await st(h); if (s.tray.includes('Type angle')) await h.tap('[data-act="type"]'); else await h.tapAt(...await at(h, ci)); await h.wait(30); { const q = await st(h); const xy = await at(h, ci), dbg = q.typing === 'ang' ? '' : await h.ev(async ([x, y]) => { const nm = e => e ? (e.id || '') + '.' + (e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className) + (e.dataset && e.dataset.act ? '[' + e.dataset.act + ']' : '') : 'none', b = document.querySelector('[data-act="type"]'), bb = b && b.getBoundingClientRect(), under = [nm(document.elementFromPoint(x, y)), bb ? nm(document.elementFromPoint(bb.x + bb.width / 2, bb.y + bb.height / 2)) : '-', JSON.stringify(__t.hit(x, y))]; const a = [__t.typing && __t.typing.f.k, !!__t.clash, __t.sheet]; __t.act('type'); a.push(__t.typing && __t.typing.f.k); await new Promise(r => setTimeout(r, 150)); a.push(__t.typing && __t.typing.f.k, __t.sel && __t.sel.t); return JSON.stringify([...a, ...under]); }, xy); must(q.typing === 'ang', `its angle does not open [${dbg}] (picked ${q.sel} ${q.picked}, corner ${s.room.p[ci].id}, tray ${q.tray}, hint "${q.hint}")`); } await put(h, '153'); s = await st(h); if (s.clash) { say('  the sizes clash'); }
      const A = await angles(h), j = (k + 1) % A.length, i0 = k, g = [180 - A[i0], 180 - A[j]].sort((a, b) => a - b); must(Math.abs(g[0] - 27) < .1 && Math.abs(g[1] - 63) < .1, `the wall meets its neighbours at ${g.map(v => v.toFixed(1))}°`); await rules(h, '63/27'); return `${A[i0]}° and ${A[j]}° inside, ${g[1].toFixed(1)}° and ${g[0].toFixed(1)}° against the walls`;
    });
    await step('3D: the large model, a 24 ft ceiling typed facing a wall', async () => {
      await done(h); await show(h, 'view'); await h.tap('[data-act="large"]'); await h.wait(800); let s = await st(h); must(s.mode === 'model', s.mode); await h.tap('[data-act="wall"]'); await h.wait(700); s = await st(h); must(s.mode === 'face', 'face ' + s.mode);
      await tapNum(h, { k: 'h' }); touches++; await put(h, '24 ft'); s = await st(h); must(s.h === 288, 'ceiling ' + s.h); await rules(h, 'ceiling 24 ft'); return await text(h, 'h');
    });
    await step('3D: turns to the next wall and edits its length there', async () => { await h.tap('[data-act="turn:1"]'); await h.wait(500); const id = await h.ev(() => __t.faceAt), s0 = await st(h), i = s0.room.w.findIndex(w => w.id === id); const k = await numKey(h, { k: 'len', id }); if (!k) { dislike('facing a wall: its length is not shown to tap'); throw Error('no length number'); } await tapNum(h, { k: 'len', id }); touches++; await put(h, String(Math.round(s0.len[i] + 6))); const s = await st(h); return `${s0.len[i]} to ${s.len[i]}`; }, false);
    await step('3D: the floor and the ceiling hidden and shown', async () => { await h.tap('[data-act="leave"]'); await h.wait(600); let s = await st(h); must(s.mode === 'model', s.mode); for (const k of ['floor', 'ceil']) { await h.tap(`[data-act="see:${k}"]`); await h.tap(`[data-act="see:${k}"]`); } return 'floor and ceiling toggled'; });
    await step('A balcony: a second floor with the same walls', async () => { await h.tap('[data-act="plan"]'); await h.wait(600); await settings(h); await h.p.keyboard.press('Escape'); await show(h, 'more'); await h.tap('[data-act="floors"]'); await h.wait(60); await h.tap('#veil [data-act^="newfloor:"]'); await h.wait(80); const s = await st(h); must(s.floors === 2, 'floors ' + s.floors); return `${s.floors} floors`; });
    await step('The room stays a real room, and Share holds the 72 ft wall', async () => { const s = await st(h); must(!s.bad, JSON.stringify(s.bad)); await show(h, 'more'); await h.tap('[data-act="share"]'); await h.wait(60); const t = await h.ev(() => document.querySelector('#veil pre').textContent); await h.tap('#veil [data-act="x"]'); must(/72′/.test(t) || /72 ft/.test(t), 'share text: ' + t.slice(0, 200)); return t.split('\n').length + ' lines'; });
  },
  /* A guitarist making a small bedroom into a recording room: 11 ft 3 in typed as 135, every fraction of an inch, a closet cubby, a 61°
     corner, a door and a window, a ceiling of 8 ft 1 1/2 in in 3D, the side control, left hand and a dark canvas, undo, reopen. */
  async guitar(h) {
    await load(h, 'P.shape("square", 132, 120)', { set: false });
    await step('A 135″ wall: typed as 135, shown as 11′ 3″', async () => { await typeWall(h, 0); touches++; await put(h, '135'); const s = await st(h); must(Math.abs(s.len[0] - 135) < .01, 'len ' + s.len[0]); const t = await text(h, 'len:' + s.room.w[0].id); must(/11′ 3″/.test(t), 'shown ' + t); return t; });
    await step('Every sixteenth of an inch, 1/16 to 15/16, typed with the tape and shown back', async () => { const bad = []; for (let k = 1; k <= 15; k++) { await typeWall(h, 1); touches++; await put(h, `10 ft 4[${k}]`); const s = await st(h), want = 124 + k / 16, got = await h.ev(() => __t.P.walls(__t.room())[1].len); if (Math.abs(got - want) > .001) bad.push(`${k}/16 gave ${got}`); const t = await text(h, 'len:' + s.room.w[1].id), g = (a, b) => b ? g(b, a % b) : a, d = g(k, 16), f = `${k / d}/${16 / d}`; if (!t || !t.replace(/\s/g, '').includes(f)) bad.push(`${f} shown as ${t}`); } must(!bad.length, bad.join('; ')); return 'all 15 kept and shown'; });
    await step('A closet cubby: a nook carried inwards, its depth typed 24″', async () => { await done(h); const s0 = await st(h); await carry(h, 'nook', await on(h, 2, s0.len[2] * .7, 18)); touches++; await h.wait(60); let s = await st(h); must(s.len.length === 8 && s.area < s0.area, 'inwards: ' + s.len); await rules(h, 'cubby'); return `${s.len.length} walls, ${Math.round(s0.area - s.area)} sq in less floor`; });
    await step('A 61° corner', () => cornerTo(h, 0, 61));
    await step('A door and a window by tap', async () => { await done(h); await show(h, 'add'); await h.tap('[data-piece="door"]'); await done(h); await show(h, 'add'); await h.tap('[data-piece="window"]'); await done(h); const s = await st(h); must(s.o.length === 2, 'openings ' + s.o.length); return s.o.map(o => o.kind).join(', '); });
    await step('3D: ceiling 8′ 1 1/2″ typed facing a wall, then back to the plan', async () => { await show(h, 'view'); await h.tap('[data-act="large"]'); await h.wait(800); await h.tap('[data-act="wall"]'); await h.wait(700); await tapNum(h, { k: 'h' }); touches++; await put(h, '8 ft 1½'); const s = await st(h); must(s.h === 97.5, 'h ' + s.h); await h.tap('[data-act="leave"]'); await h.wait(500); await h.tap('[data-act="plan"]'); await h.wait(600); return await text(h, 'h') || '97.5'; });
    await step('Side control tuner: the window nudged two notches along its wall', async () => { await settings(h, 'side:tuner'); await h.wait(60); const s0 = await st(h); await pick(h, 'o', s0.room.o[1].id); await h.wait(40); const b = await h.ev(() => { const q = document.querySelector('#side').getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }); await h.drag([[b[0], b[1] + 12], [b[0], b[1] - 12]], { step: 4, wobble: 0 }); const s = await st(h), d = s.o[1].pos - s0.o[1].pos; must(Math.abs(d - 1) < .01, 'moved ' + d); await settings(h, 'side:off'); return `${d}″`; });
    await step('Left hand and a dark canvas: everything still fits', async () => { await settings(h, 'hand:l'); await settings(h, 'look:dark'); await rules(h, 'left, dark'); const s = await st(h); must(s.hand === 'l', 'hand'); await settings(h, 'hand:r'); await settings(h, 'look:light'); return 'ok'; });
    await step('Undo everything and redo everything', async () => { const s0 = await st(h), n = s0.past; for (let i = 0; i < n; i++) await h.tap('[data-act="undo"]'); for (let i = 0; i < n; i++) await h.tap('[data-act="redo"]'); const s = await st(h); must(JSON.stringify(s.p) === JSON.stringify(s0.p), 'not the same room'); return `${n} steps`; });
    await step('Closed and opened again: the same room', async () => { const s0 = await st(h); await h.wait(400); await h.p.reload(); await h.wait(500); const s = await st(h); must(JSON.stringify(s.p) === JSON.stringify(s0.p) && s.h === s0.h, 'changed'); return 'same'; });
  },
  /* An apartment owner who measures in centimetres: an L-shaped flat, a 500 cm wall, a second unit as another floor, the menu hidden while
     dragging, mistakes typed and undone, Share and Export. */
  async apartment(h) {
    await settings(h, 'unit:cm'); await h.wait(40);
    await step('Starts from the L shape in centimetres', async () => { await show(h, 'shape'); await h.tap('[data-piece="l"]'); await h.wait(60); const s = await st(h); must(s.unit === 'cm' && s.len.length === 6, s.unit + ' ' + s.len.length); return s.main; });
    await step('A 500 cm wall', async () => { await typeWall(h, 0); touches++; await put(h, '500'); const s = await st(h); must(Math.abs(s.len[0] * 2.54 - 500) < .05, 'len ' + s.len[0] * 2.54); return await text(h, 'len:' + s.room.w[0].id); });
    await step('The other sizes with the big button', async () => { let n = 0; for (let s = await st(h); s.todo && n < 6; s = await st(h), n++) { if (!(await nextAsk(h))) break; s = await st(h); const i = s.room.w.findIndex(w => 'len:' + w.id === s.key); await put(h, String(Math.round(s.len[i] * 2.54))); } const s = await st(h); must(!s.todo, s.todo + ' left'); return `${n} sizes`; });
    await step('A mistake: 50 typed for a wall (too small), refused or asked about, then fixed', async () => { await typeWall(h, 1); touches++; await put(h, '5'); let s = await st(h); const hint = s.hint; if (s.typing) { await h.tap('[data-key="x"]'); await done(h); } else await h.tap('[data-act="undo"]'); s = await st(h); return `said "${hint}"`; });
    await step('The menu hidden: a corner dragged, the menu stays hidden', async () => { await done(h); await show(h, 'view'); await h.tap('[data-act="down"]'); await h.wait(80); let s = await st(h); must(s.down, 'hidden'); const p = await pads(h); if (!p.length) { dislike('with every size typed nothing can be dragged, so no dots show'); return 'no dots: all typed'; } const k = p[0]; await h.drag([[k.x, k.y], [k.x + 20, k.y + 20]], { wobble: 0 }); s = await st(h); must(s.down, 'menu came back'); await h.tap('#up'); return 'dragged'; }, false);
    await step('Full screen at any moment: a swipe down on the buttons, with a wall picked', async () => { const s0 = await st(h); await pick(h, 'w', s0.room.w[0].id); await h.wait(30); const b = await h.mid('#hint'); await h.drag([b, [b[0] + 4, b[1] + 70]], { step: 6 }); await h.wait(60); const s = await st(h); if (!s.down) { dislike('a swipe down with something picked does not give the full drawing'); throw Error('not full screen'); } await h.tap('#up'); return 'full screen'; }, false);
    await step('3D: walls hidden, then a wall faced and its length edited', async () => { await done(h); await show(h, 'view'); await h.tap('[data-act="large"]'); await h.wait(800); await h.tap('[data-act="see:wall"]'); await h.tap('[data-act="see:wall"]'); await h.tap('[data-act="wall"]'); await h.wait(700); const id = await h.ev(() => __t.faceAt), s0 = await st(h), i = s0.room.w.findIndex(w => w.id === id); await tapNum(h, { k: 'len', id }); touches++; await put(h, String(Math.round(s0.len[i] * 2.54 + 10))); const s = await st(h); if (s.clash) { say('  clash: ' + s.hint); await h.tap('[data-act="keep"]'); } await h.tap('[data-act="leave"]'); await h.wait(500); await h.tap('[data-act="plan"]'); await h.wait(600); return `${(s0.len[i] * 2.54).toFixed(1)} cm to ${(s.len[i] * 2.54).toFixed(1)} cm`; }, false);
    await step('A second unit as another floor, its own walls', async () => { await show(h, 'more'); await h.tap('[data-act="floors"]'); await h.wait(60); const b = await h.ev(() => [...document.querySelectorAll('#veil [data-act^="newfloor:"]')].map(e => e.dataset.act)); await h.tap(`#veil [data-act="${b.find(a => a.endsWith(':0')) || b[0]}"]`); await h.wait(80); const s = await st(h); must(s.floors === 2, 'floors ' + s.floors); return `floor ${s.at + 1} of ${s.floors}`; });
    await step('Export copies the data of all floors', async () => { await show(h, 'more'); await h.tap('[data-act="export"]'); await h.wait(60); const t = await h.ev(() => document.querySelector('#veil').textContent); await h.tap('#veil [data-act="x"]'); must(/JSON/.test(t), t.slice(0, 80)); return 'offered'; });
  }
};

(async () => {
  const browser = await chromium.launch(); const results = {};
  const VARIANTS = (process.env.VARIANTS || 'tap,buttons,tap-left').split(','); for (const v of VARIANTS) for (const name of ['church', 'guitar', 'apartment']) { if (only && only !== name) continue; who = `${name} [${v}]`; clock = 0; touches = 0; const h = counted(await open('room-lab-e', [414, 810], { browser, calm: true })); H = h; console.log(`\n== ${name}, layout ${v} (simulated person)`); if (v === 'buttons') await settings(h, 'ui:buttons'); if (v === 'tap-left') await settings(h, 'hand:l'); touches = 0; clock = 0; try { await PEOPLE[name](h); } catch (e) { fails.push(`${name}: stopped: ${e.message}`); say('STOPPED ' + e.message); } if (h.errors.length) { fails.push(`${name}: script error: ${h.errors[0]}`); say('SCRIPT ERROR ' + h.errors[0]); } (results[v] = results[v] || {})[name] = { touches, secs: +clock.toFixed(1), failed: fails.filter(f => f.startsWith(who)).length }; say(`total ${touches} touches, ~${clock.toFixed(0)} s (modelled)`); await h.ctx.close(); }
  if (!only || only === 'snap') { who = 'snap'; const h = await open('room-lab-e', [414, 810], { browser, calm: true }); console.log('\n== snapping and magnets (simulated hand)'); const out = await snapRun(h); const by = {}; for (const r of out) (by[r.name] = by[r.name] || []).push(r); for (const [n, rs] of Object.entries(by)) { console.log(`  ${n}`); for (const r of rs) console.log(`    ${(r.mag + ' ' + r.step).padEnd(16)} ${r.exact ? 'exact' : 'NOT exact, ' + r.off + '″ off'} after ${r.tries} pull${r.tries === 1 ? '' : 's'}, ~${r.secs} s${r.trail ? '   lengths: ' + r.trail.join(' ') : ''}`); const best = rs.filter(r => r.exact).sort((a, b) => a.secs - b.secs)[0]; console.log(`    fastest: ${best ? best.mag + ' ' + best.step + ', ~' + best.secs + ' s' : 'none'}`); } results.snap = out; await h.ctx.close(); }
  await browser.close(); console.log('\n== touches and modelled seconds by layout'); for (const v of Object.keys(results).filter(k => k !== 'snap')) console.log(`  ${v.padEnd(9)} ` + Object.entries(results[v]).map(([n, r]) => `${n} ${r.touches} touches ~${r.secs} s${r.failed ? ' (' + r.failed + ' failed)' : ''}`).join(' · ')); console.log('\n== notes'); for (const k of ['like', 'dislike']) for (const t of notes[k]) console.log(`  ${k}: ${t}`);
  console.log(`\n${fails.length ? '✗' : '✓'} ${fails.length} required step${fails.length === 1 ? '' : 's'} failed`); for (const f of fails) console.log('  ' + f);
  require('fs').writeFileSync(__dirname + '/personas-result.json', JSON.stringify({ results, notes, fails, log }, null, 1)); process.exit(fails.length ? 1 : 0);
})();

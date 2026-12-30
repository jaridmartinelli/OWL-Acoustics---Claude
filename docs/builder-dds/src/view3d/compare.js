/* The comparison page for the three open questions (owner, Dec 30 2026: "I want to see what floor plan creator does with a label and what home design 3d
   does with a label. That way I can compare what they have side by side to what you are proposing"). Pictures come in at build time and stay out of this repository. */
const P = Poly, rad = Math.PI / 180, $ = s => document.querySelector(s), key = 'three-3d-choices', saved = (() => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } })();
const roomOf = () => { let r = P.make([[0, 0], [192, 0], [192, 156], [0, 156]]); const W = P.walls(r); r = P.addOpening(r, 'window', W[0].id, 112, { width: 60 }).room; r = P.addOpening(r, 'door', W[1].id, 92).room; r.pi = [{ ...Piano.plain('parlor'), id: 'p1', x: 58, y: 62, a: 0 }]; return r; };
const peak = r => ({ type: 'peak', dir: 0, sz: { peak: { a: 90, b: 90, top: 132, at: 78 } }, set: {}, hide: {}, parts: [], n: 0, p: r.p.map(q => [q.x, q.y]), o: [] });

const QS = [
  { id: 'tap', q: '1. You tap a wall in 3D. What happens?', name: 'Tap a wall',
    fpc: { pic: 'q1f', tag: 'In 3D', cap: '<b>Not found:</b> changing a wall in 3D. Its version list only has wall and ceiling colors there. Walls are changed on the plan.', src: playF + ' Version list: May 2017 and Jan 2019.' },
    hd: { pic: 'q1h', tag: 'In 3D', cap: 'You stay in 3D. Handles sit on the wall tops, with Thickness, Height, Ceiling and Delete at the side. Shown: a whole room picked. One wall picked: <b>Not found.</b>', src: playH },
    picks: [['A', 'Stay in 3D', 'My pick'], ['B', 'Wall turns flat', 'As it is today']],
    say: { A: ['Tap a wall, then drag it or its arrows.', 'You see the whole room while you change it. The size box is the same one as on the plan.'], B: ['Tap a wall. Then slide its window or door.', 'Easy to measure, but you can’t see the room, and you go in and out for every wall.'] } },
  { id: 'drag', q: '2. One finger on the 3D room. What moves?', name: 'One finger',
    fpc: { pic: 'q2f', tag: 'On the plan', cap: 'On the plan: tap first, then drag the arrows. In 3D: <b>Not found.</b> Its 3D didn’t open in my browser.', src: playF },
    hd: { pic: 'q2h', tag: 'In 3D', cap: 'Tap first, then drag an arrow. One review says the view moves along when you drag far up the screen; 280 people marked it helpful.', src: playH + ' Arrows: the maker on Steam, Apr 29, 2019. Review: Mar 18, 2022.' },
    picks: [['A', 'Tap first, then drag', 'My pick'], ['B', 'Drag anything', ''], ['C', 'Edit switch', '']],
    say: { A: ['Drag: the room turns. Tap a wall, window, door or piano, then drag it.', 'One extra tap, but nothing moves by accident. The view never moves while you drag something.'], B: ['Drag a wall, window, door or piano: it moves at once. Drag the floor: the room turns.', 'Fastest, but a finger that meant to turn the room moves a wall.'], C: ['Press Edit, then drag things. Press it again to turn the room.', 'Clear, but it’s one more button each time you switch.'] } },
  { id: 'walk', q: '3. Walking inside. How do you move?', name: 'Walk inside',
    fpc: { pic: 'q3f', tag: 'In 3D, inside', cap: 'It calls this 3D tour mode. How you move: <b>Not found.</b> One review calls its 3D hard to navigate.', src: playF + ' Review: Mar 3, 2021.' },
    hd: { pic: 'q3h', tag: 'In 3D, inside', cap: 'A Visit button puts you inside. An arrow pad is at the bottom left. Objects and textures can be changed there.', src: playH + ' Changing things: its FAQ, Jan 2019.' },
    picks: [['A', 'Hold buttons', ''], ['B', 'Tap the floor', 'My pick']],
    say: { A: ['Hold an arrow to walk or turn. Drag to look around.', 'Like Home Design 3D. In a test with 16 people on a tablet (2014), a joystick took 192 seconds and tapping the floor 136.'], B: ['Tap where you want to stand. Drag to look around.', 'Fastest of four ways in a test with 16 people on a tablet (2014), and beginners liked it best. No buttons in the way.'] } },
];
const picks = Object.fromEntries(QS.map(q => [q.id, q.picks.some(p => p[0] === saved[q.id]) ? saved[q.id] : q.picks.find(p => p[2] === 'My pick')[0]])), chosen = new Set(QS.filter(q => saved[q.id]).map(q => q.id));
const card = (n, c) => `<figure><h3>${n}</h3><button class="shot" data-pic="${c.pic}" data-cap="${n}. ${c.src}" aria-label="${n}: see the picture large"><img src="${PIC[c.pic]}" alt="${n}, ${c.tag}"><span>${c.tag}</span></button><figcaption>${c.cap}<small>${c.src}</small></figcaption></figure>`;
$('#qs').innerHTML = QS.map(q => `<section id="${q.id}"><h2>${q.q}</h2><div class="apps">${card(FPC, q.fpc)}${card(HD, q.hd)}</div><div class="ours"><h3>Ours, to try <button class="again" data-again="${q.id}">Start over</button></h3><div class="pickrow" role="group" aria-label="${q.name}">${q.picks.map(p => `<button data-q="${q.id}" data-c="${p[0]}">${p[1]}${p[2] ? `<em>${p[2]}</em>` : ''}</button>`).join('')}</div><div class="stage" id="s-${q.id}"></div><div class="say" id="t-${q.id}" aria-live="polite"></div></div></section>`).join('');

const stages = {}, ARROW = { f: 'M12 20V5M5.5 11.5 12 5l6.5 6.5', b: 'M12 4v15M5.5 12.5 12 19l6.5-6.5', l: 'M9 6 4.5 10.5 9 15M5 10.5h9a5.5 5.5 0 0 1 0 11h-2', r: 'm15 6 4.5 4.5L15 15m4-4.500h-9a5.500 5.500 0 0 0 0 11h2' };
function extras(q) {
  const s = stages[q.id], el = $('#s-' + q.id); el.querySelectorAll('.float,.pad').forEach(e => e.remove()); const c = picks[q.id]; s.S.choice = c;
  if (q.id === 'drag' && c === 'C') { const b = document.createElement('button'); b.className = 'float'; b.style.cssText = 'right:12px;bottom:12px'; b.textContent = 'Edit'; b.setAttribute('aria-pressed', 'false'); b.onclick = () => { s.S.edit = !s.S.edit; b.setAttribute('aria-pressed', s.S.edit); b.textContent = s.S.edit ? 'Editing' : 'Edit'; if (!s.S.edit) s.select(null); }; el.append(b); }
  if (q.id === 'walk' && c === 'A') { const p = document.createElement('div'); p.className = 'pad'; p.innerHTML = [['l', 'Turn left'], ['f', 'Walk forward'], ['r', 'Turn right'], ['', ''], ['b', 'Walk back'], ['', '']].map(([k, n]) => k ? `<button data-k="${k}" aria-label="${n}"><svg viewBox="0 0 24 24"><path d="${ARROW[k]}"/></svg></button>` : '<i></i>').join(''); p.querySelectorAll('button').forEach(b => { const on = v => e => { e.preventDefault(); b.classList.toggle('on', v); s.hold(b.dataset.k, v); }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); on(true)(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, on(false)); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) on(true)(e); }); b.addEventListener('keyup', on(false)); }); el.append(p); }
  if (q.id === 'tap') { const b = document.createElement('button'); b.className = 'float'; b.style.cssText = 'left:12px;bottom:12px'; b.textContent = 'Back to 3D'; b.hidden = !s.S.flat; b.onclick = () => { b.hidden = true; s.back(); }; el.append(b); s.backB = b; }
}
function words(q) { const [a, b] = q.say[picks[q.id]]; $('#t-' + q.id).innerHTML = `<span class="do">${a}</span><span class="cost">${b}</span>`; document.querySelectorAll(`[data-q="${q.id}"]`).forEach(e => e.setAttribute('aria-pressed', e.dataset.c === picks[q.id])); }
function answer() { $('#out').textContent = QS.map((q, i) => `${i + 1}. ${q.picks.find(p => p[0] === picks[q.id])[1]}`).join('\n'); $('#out').style.whiteSpace = 'pre-line'; }
for (const q of QS) {
  const rule = () => q.id === 'drag' ? picks.drag : 'A', el = $('#s-' + q.id);
  const s = stages[q.id] = Stage3.make(el, q.id === 'walk' ? { room: roomOf(), mode: 'walk', choice: picks.walk, rule, ceil: peak, walkFrom: { x: 172, y: 138, a: Math.atan2(-104, -84), p: -5 * rad } } : { room: roomOf(), phi: -.5, tilt: 56 * rad, choice: picks[q.id], rule, heights: q.id === 'tap', tap: q.id === 'tap' ? (S, ref, api) => { if (picks.tap !== 'B' || S.mode !== 'orbit' || !ref) return false; const id = ref.t === 'w' ? ref.id : ref.t === 'o' ? S.room.o.find(o => o.id === ref.id).wall : null; if (!id) return true; api.flat(id); api.backB.hidden = false; return true; } : null });
  extras(q); words(q);
}
answer();
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) { const q = QS.find(k => k.id === b.dataset.q); picks[q.id] = b.dataset.c; chosen.add(q.id); try { localStorage.setItem(key, JSON.stringify(picks)); } catch {} stages[q.id].reset(); extras(q); words(q); answer(); }
  if (b.dataset.again) { const q = QS.find(k => k.id === b.dataset.again); stages[q.id].reset(); extras(q); }
  if (b.dataset.pic) { const d = $('#dlg'); d.querySelector('img').src = PIC[b.dataset.pic + 'L'] || PIC[b.dataset.pic]; d.querySelector('img').alt = b.dataset.cap; d.querySelector('p').textContent = b.dataset.cap; d.showModal(); }
  if (b.closest('#dlg')) $('#dlg').close();
});
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg' || e.target.tagName === 'IMG') $('#dlg').close(); });
const text = () => 'My 3D editing picks:\n' + $('#out').textContent, note = t => { $('#note').textContent = t; };
$('#copy').onclick = () => navigator.clipboard.writeText(text()).then(() => note('Copied. Paste it in the chat.'), () => note('Copying is blocked here. Say it in your own words in the chat.'));
if (window.claude && claude.use) Promise.resolve(claude.use('room')).then(async room => { const can = await room?.canSendToClaudeSession?.().catch(() => 'off'), b = $('#send'); b.hidden = can !== 'available'; const deliver = 'userActivation' in MessageEvent.prototype ? 'send' : 'stage'; b.onclick = () => { note(''); room.sendToClaudeSession({ choice: text() }, { deliver }).then(() => note('Check the channel.')).catch(() => note('This may not have reached Claude.')); }; }).catch(() => {});
window.__s = stages; stages.PI = Piano;

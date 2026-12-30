/* The page with the looks (owner, Dec 30 2026: "Show me multiple versions", and every page beside Floor Plan Creator and Home Design 3D). One room, five looks,
   the same angle, with sample acoustic pieces to switch on. Nothing can be placed here: the pieces only show how each look would treat them. */
const P = Poly, rad = Math.PI / 180, $ = s => document.querySelector(s), key = 'looks-3d', saved = (() => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } })();
const roomOf = () => { let r = P.make([[0, 0], [192, 0], [192, 156], [0, 156]]); const W = P.walls(r); r = P.addOpening(r, 'window', W[0].id, 112, { width: 60 }).room; r = P.addOpening(r, 'door', W[1].id, 92).room; r.pi = [{ ...Piano.plain('parlor'), id: 'p1', x: 58, y: 62, a: 0 }]; return r; };
const peak = r => ({ type: 'peak', dir: 0, sz: { peak: { a: 90, b: 90, top: 126, at: 78 } }, set: {}, hide: {}, parts: [], n: 0, p: r.p.map(q => [q.x, q.y]), o: [] });
const pieces = r => { const W = P.walls(r), on = i => ({ t: 'w', id: W[i].id }); return [
  { id: 1, kind: 'panel', on: on(0), u: 58, v: 58, w: 24, h: 48, d: 2, gap: 2 }, { id: 2, kind: 'panel', on: on(0), u: 90, v: 58, w: 24, h: 48, d: 2, gap: 2 }, { id: 3, kind: 'panel', on: on(1), u: 50, v: 50, w: 48, h: 24, d: 2, gap: 2 },
  { id: 4, kind: 'panel', on: on(2), u: 62, v: 54, w: 24, h: 48, d: 2, gap: 2 }, { id: 5, kind: 'diffuser', on: on(2), u: 118, v: 54, w: 48, h: 24, d: 5, gap: 0 }, { id: 6, kind: 'panel', on: on(3), u: 78, v: 54, w: 24, h: 48, d: 2, gap: 2 },
  { id: 7, kind: 'trap', on: on(1), v: 0, w: 12, h: 24, n: 3 }, { id: 8, kind: 'cloud', on: { t: 'c', id: 'c1' }, u: 0, v: 0, w: 48, h: 24, d: 2, gap: 6 }]; };

const SAY = {
  glass: ['Solid walls behind, glass in front. You see in from every side.', 'What’s on a front wall seems to hang in the air.', 'Every piece stays in view while you turn the room.', 'None'],
  low: ['Nothing changes from today.', 'Windows and doors on the front walls disappear. You turn the room to reach them.', 'Pieces on the front walls disappear too.', 'None now. Later, a fix to show those pieces'],
  xray: ['Everything shows at once, like a blueprint.', 'Front and back mix. It’s easier to tap the wrong wall.', 'Every piece shows, but a full room gets hard to read.', 'A little'],
  real: ['Looks most like both apps.', 'Front walls hide what’s behind them. It shows a wood floor, even if yours is carpet.', 'Pieces on the front walls hide behind them.', 'The most: a floor and wall material for each room'],
  open: ['Every wall straight on, all at once.', 'It doesn’t look like a room. In an L-shaped room, two walls would overlap.', 'The clearest for placing and measuring.', 'A lot: dragging on flat walls works differently'] };
const BY = Object.fromEntries(Looks.map(l => [l.id, l])); let cur = BY[saved.look] ? saved.look : 'glass', picked = !!BY[saved.look], withPieces = false, withCeil = true;

const card = (n, pic, cap, src) => `<figure><h3>${n}</h3><button class="shot" data-pic="${pic}" data-cap="${n}. ${src}" aria-label="${n}: see the picture large"><img src="${PIC[pic]}" alt="${n} in 3D"></button><figcaption>${cap}<small>${src}</small></figcaption></figure>`;
$('#wall').innerHTML = card(FPC, 'q4f', 'Solid walls on every side, plain colors. Front walls hide what’s behind them. You look down from above.', playF) + card(HD, 'q4h', 'Solid walls on every side, real materials. Front walls hide what’s behind them. You look down from above.', playH)
  + Looks.map((l, i) => `<button class="look" data-look="${l.id}"><span class="nm"><b>Ours ${i + 1}</b>${l.full}</span><span class="pv"><canvas aria-hidden="true"></canvas>${l.tag ? `<i>${l.tag}</i>` : ''}</span></button>`).join('');
$('#chips').innerHTML = Looks.map((l, i) => `<button data-look="${l.id}" aria-label="${i + 1}. ${l.full}"><b>${i + 1}</b>${l.name}</button>`).join('');

const S0 = { room: roomOf(), phi: -.5, ceil: peak, items: pieces, rule: () => 'A', tap: () => true, handles: false, pad: [20, 20, 30, 26] };
const st = Stage3.make($('#stage'), { ...S0, look: BY[cur] });
// one small stage off the screen draws the five small pictures
const host = document.createElement('div'); host.className = 'off'; document.body.append(host); const small = Stage3.make(host, { ...S0, look: Looks[0], pad: [8, 8, 8, 8], quiet: true }); small.still(true);
function pose(s, l, k = 1) { s.S.fold = l.fold ? k : 0; s.S.ceil = withCeil; s.S.items = withPieces; s.O.tilt = l.tilt * rad; s.O.phi = l.phi === undefined ? -.5 : l.phi; }
function tiles() { for (const l of Looks) { const cv = document.querySelector(`.look[data-look="${l.id}"] canvas`), w = cv.clientWidth, h = cv.clientHeight; if (!w) continue; host.style.width = w + 'px'; host.style.height = h + 'px'; small.S.look = l; pose(small, l); small.look(l); small.size(); small.frame(); small.frame(); const g = host.querySelectorAll('canvas'); cv.width = g[0].width; cv.height = g[0].height; const c = cv.getContext('2d'); c.drawImage(g[0], 0, 0); } }

let fl = 0, home = -.5; const soft = t => t * t * (3 - 2 * t);
function go(id, quick) {
  const a = BY[cur], b = BY[id], from = st.S.fold, to = b.fold ? 1 : 0; if (!fl && !a.fold) home = st.O.phi; cur = id; cancelAnimationFrame(fl); fl = 0; st.S.ceil = withCeil; st.S.items = withPieces; const p0 = st.O.phi, t0 = st.O.tilt,  p1 = b.phi !== undefined ? b.phi : home, t1 = b.tilt * rad;
  words(); const slow = !quick && !matchMedia('(prefers-reduced-motion: reduce)').matches, T = performance.now(), ms = from !== to ? 1100 : 450; if (!b.fold || from === to) st.S.look = b;
  if (!slow) { st.S.fold = to; st.O.phi = p1; st.O.tilt = t1; st.look(b); st.refit(); return; }
  const tick = now => { const k = soft(Math.min(1, Math.max(0, (now - T) / ms))); st.S.fold = from + (to - from) * k; st.O.phi = p0 + (p1 - p0) * k; st.O.tilt = t0 + (t1 - t0) * k; if (b.fold) st.S.look = b; st.look(st.S.look); st.refit(); fl = k < 1 ? requestAnimationFrame(tick) : 0; }; fl = requestAnimationFrame(tick);
}
function words() { const l = BY[cur], s = SAY[cur], i = Looks.indexOf(l); $('#title').innerHTML = `${i + 1}. ${l.full}${l.tag ? `<em>${l.tag}</em>` : ''}`; $('#say').innerHTML = [['You get', s[0]], ['You give up', s[1]], ['Acoustic pieces later', s[2]], ['Extra work', s[3] + '.']].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); document.querySelectorAll('[data-look]').forEach(e => e.setAttribute('aria-pressed', e.dataset.look === cur)); $('#out').textContent = `${i + 1}. ${l.full}`; $('#pieces').setAttribute('aria-pressed', withPieces); $('#ceil').setAttribute('aria-pressed', withCeil); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.look) { try { localStorage.setItem(key, JSON.stringify({ look: b.dataset.look })); } catch {} const far = b.classList.contains('look'); go(b.dataset.look); if (far) $('#try').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  if (b.id === 'pieces' || b.id === 'ceil') { if (b.id === 'pieces') withPieces = !withPieces; else withCeil = !withCeil; st.S.ceil = withCeil; st.S.items = withPieces; st.look(st.S.look); if (st.S.fold) st.refit(); words(); tiles(); }
  if (b.id === 'again') { cancelAnimationFrame(fl); fl = 1; home = -.5; go(cur, true); }
  if (b.dataset.pic) { const d = $('#dlg'); d.querySelector('img').src = PIC[b.dataset.pic + 'L'] || PIC[b.dataset.pic]; d.querySelector('img').alt = b.dataset.cap; d.querySelector('p').textContent = b.dataset.cap; d.showModal(); }
  if (b.closest('#dlg')) $('#dlg').close();
});
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg' || e.target.tagName === 'IMG') $('#dlg').close(); });
const text = () => 'My pick for how 3D looks:\n' + $('#out').textContent, note = t => { $('#note').textContent = t; };
$('#copy').onclick = () => navigator.clipboard.writeText(text()).then(() => note('Copied. Paste it in the chat.'), () => note('Copying is blocked here. Say it in your own words in the chat.'));
if (window.claude && claude.use) Promise.resolve(claude.use('room')).then(async room => { const can = await room?.canSendToClaudeSession?.().catch(() => 'off'), b = $('#send'); b.hidden = can !== 'available'; const deliver = 'userActivation' in MessageEvent.prototype ? 'send' : 'stage'; b.onclick = () => { note(''); room.sendToClaudeSession({ choice: text() }, { deliver }).then(() => note('Check the channel.')).catch(() => note('This may not have reached Claude.')); }; }).catch(() => {});
pose(st, BY[cur]); st.look(BY[cur]); st.refit(); words(); requestAnimationFrame(tiles); let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(tiles, 200); }); const again = () => setTimeout(tiles, 60); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', again); new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
window.__k = { st, small, go, tiles, Looks };

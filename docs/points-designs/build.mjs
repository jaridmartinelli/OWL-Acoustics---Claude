// node docs/points-designs/build.mjs — the mockup "Five ways to add and delete points".
// It is Room Lab E's own page (docs/builder-dds/src at the commit named below) with small hooks, plus src/ways.js and src/points.css.
// Way 0 (Today) must behave and look exactly like the page it was taken from: test/today.cjs compares the two.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('./', import.meta.url), lab = new URL('../builder-dds/src/', here), read = (p, b = here) => readFileSync(new URL(p, b), 'utf8'), plain = p => read(p, lab).replace(/\nif \(typeof module.*\n?$/, '\n');
export const FROM = '5c671f8';
const face = (name, file, weight, more = '') => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(new URL('fonts/' + file, lab)).toString('base64')}) format("woff2");font-weight:${weight};font-display:block${more}}`;
const fonts = '/* Figtree, copyright 2022 The Figtree Project Authors (github.com/erikdkennedy/figtree), SIL Open Font License 1.1 (openfontlicense.org). */\n' + face('Figtree', 'figtree-latin.woff2', '300 900') + '\n' + [400, 600, 700].map(w => face('"OWL Signs"', `owl-signs-${w}.woff2`, w, ';unicode-range:U+2032-2033')).join('\n');
const HOOKS = [
  ['<title>Room Lab E</title>', '<title>Five ways to add and delete points</title>'],
  [/<meta name="claude:search" content="[^"]*">/, '<meta name="claude:search" content="Mockup: five ways to add and delete points on a wall in the 2D room builder, beside today\'s version, to try on a phone and choose one.">'],
  ["const KEY = 'room-lab-e',", "const KEY = 'points-designs',"],
  ["let v = d && d.floors ? d : null; if (!v) try { v = JSON.parse(localStorage.getItem(KEY)); } catch { }", "let v = null; void d;"],
  ["else F().room.stock = 'square';", "else F().room.stock = 'square'; WAY.start();"],
  // the room rules
  ["case 'len': return P.setLength(r, f.id, v, whole());", "case 'len': return WAY.size(r, f, v) || P.setLength(r, f.id, v, whole());"],
  ["nosplit: 'This wall was not split.',", "nosplit: 'This wall was not split.', past: 'That is longer than the whole wall.',"],
  ["let q = P.moveCorner(r, i, to.x, to.y), no = P.check(q);", "let q = WAY.moved(r, i, to.x, to.y), no = P.check(q);"],
  ["const v = P.clamp(m.v, P.MIN + 1, w.len - P.MIN - 1), t = P.split(r, w.i, v);", "const v = WAY.near(r, w, P.clamp(m.v, P.MIN + 1, w.len - P.MIN - 1)), t = WAY.split(r, w.i, v);"],
  // the size box
  ["if (S.style !== 'fpc' || pen) return null; const r = F().room, own", "if (S.style !== 'fpc' || pen) return null; { const wf = WAY.fields(); if (wf) return wf; } const r = F().room, own"],
  ["const chipName = f => ({", "const chipName = f => WAY.chip(f) || ({"],
  ["const auto = cur.k === 'len' && P.todo(r, cur.id)", "const auto = cur.k === 'len' && !WAY.fields() && P.todo(r, cur.id)"],
  ["else if (f.k === 'len' && sel && sel.t !== 'f' && (sel.t", "else if (f.k === 'len' && sel && sel.t !== 'f' && !(WAY.fields() || []).some(q => q.id === f.id) && (sel.t"],
  ["case 'ang': return 'Angle of this corner';", "case 'ang': return WAY.angle(f);"],
  // the buttons
  ["if (sel && !buttons()) {   // U-29", "{ const wt = WAY.tray(r); if (wt) return wt; } if (sel && !buttons()) {   // U-29"],
  ["return [...[['square', 'Square'], ['l', 'L shape']", "return WAY.shapes([...[['square', 'Square'], ['l', 'L shape']"],
  ["piece('nook', 'nook', 'Nook'), piece('corner', 'corner', 'Corner')];", "piece('nook', 'nook', 'Nook'), piece('corner', 'corner', 'Corner')]);"],
  ["sel.t === 'c' ? 'Corner' : fullName(", "sel.t === 'c' ? WAY.cname() : fullName("],
  ["if (note) return note; const r = F().room, move", "if (note) return note; { const wh = WAY.hint(); if (wh) return wh; } const r = F().room, move"],
  ["function refresh() {\n", "function refresh() {\n  WAY.before();\n"],
  ["sidePlace(); editPlace(); hint(); draw();\n}", "sidePlace(); editPlace(); WAY.place(); hint(); draw();\n}"],
  ["const [a, x, y] = name.split(':'), r = F().room; if (a !== 'undo'", "const [a, x, y] = name.split(':'), r = F().room; WAY.first(a); if (a === 'way') return WAY.act(x, y); if (a !== 'undo'"],
  ["function remove() {\n", "function remove() {\n  if (WAY.remove()) return;\n"],
  ["const addedText = k => !ADDED[k]", "const addedText = k => k === 'corner' && WAY.added() ? WAY.added() : !ADDED[k]"],
  ["['Split', 'Split puts a corner in a wall. Make one wall, on either piece or on that corner, takes it out again.']", "WAY.help() || ['Split', 'Split puts a corner in a wall. Make one wall, on either piece or on that corner, takes it out again.']"],
  ["menu: () => menuHtml(),", "menu: () => menuHtml(), wayrooms: () => WAY.sheet(top),"],
  // the drawing
  ["k.box[2] + m, k.box[3] + m]; });   /* U-53: numbers keep well clear of a door's round handle */", "k.box[2] + m, k.box[3] + m]; }); padBoxes.push(...WAY.dots(r));   /* U-53: numbers keep well clear of a door's round handle */"],
  ["Math.abs(deg - 180) > .05; if (!odd && !pk) return;", "Math.abs(deg - 180) > .05; if (!odd && !pk || WAY.noAngle(r, i)) return;"],
  ["if (fpcOn()) return fpcPads(r, c);", "if (fpcOn()) return WAY.pads(fpcPads(r, c), r, c);"],
  ["  if (k.fpc) return paintFpcPad(g, k);", "  if (k.way) return WAY.paintPad(g, k); if (k.fpc) { paintFpcPad(g, k); return WAY.overPad(g, k); }"],
  ["g.lineWidth = 5; g.lineCap = 'round'; g.stroke(); g.restore(); } return; }", "g.lineWidth = 5; g.lineCap = 'round'; g.stroke(); g.restore(); } WAY.paint(g, r); return; }"],
  // the fingers
  ["  if (sideDown(e)) return; if (e.target.closest('#edit')", "  if (WAY.down(e) || sideDown(e)) return; if (e.target.closest('#edit')"],
  ["  if (sideDrag(e)) return; if (tapeAt", "  if (WAY.move(e) || sideDrag(e)) return; if (tapeAt"],
  ["  if (sideUp(e, gone)) return; unlit();", "  if (WAY.up(e, gone) || sideUp(e, gone)) return; unlit();"],
  ["const h = hit(q.ax, q.ay); if (h && h.leash) return;\n", "const h = hit(q.ax, q.ay); if (h && h.leash) return; if (WAY.tap(h, q)) return;\n"],
  ["  if (mode === 'face') return startFace(h, x0, y0, r, go, show); if (h && h.t === 'rot')", "  if (mode === 'face') return startFace(h, x0, y0, r, go, show); { const wd = WAY.startDrag(h, x0, y0, p0, go, show); if (wd !== undefined) return wd; } if (h && h.t === 'rot')"],
  ["if (drag && drag.move) { const own", "if (drag && drag.move) { if (WAY.over(e)) return; const own"],
  ["i >= 0 ? pt(live.p[i]) : null; if (!at) return;", "i >= 0 ? pt(live.p[i]) : null; if (!at || WAY.noEdge(f)) return;"],
  ["if (!drag) return refresh(); const d = drag; if (!gone", "if (!drag) return refresh(); const d = drag; if (WAY.dropped(d, gone)) return; if (!gone"],
  ["/* ---------- start ---------- */\n", () => read('src/ways.js') + '\n/* ---------- start ---------- */\n'],
  ["window.__t = { clip:", "window.__w = WAY; window.__t = { clip:"],
  ["\n</style>\n", () => '\n' + read('src/points.css') + '</style>\n']
];
let page = read('lab.html', lab);
for (const [a, b] of HOOKS) { const n = typeof a === 'string' ? page.split(a).length - 1 : (page.match(new RegExp(a.source, 'g')) || []).length; if (n !== 1) throw Error(`hook found ${n} times: ${String(a).slice(0, 90)}`); page = page.replace(a, typeof b === 'string' ? () => b : b); }
{ const a = "if (kind === 'corner')"; const n = page.split(a).length - 1; if (n !== 1) throw Error('place: ' + n); page = page.replace(a, "if (kind === 'corner' && WAY.put()) return; if (kind === 'corner')"); }
page = page.replace('/*CORE*/', () => plain('poly.js') + plain('fit.js'));
const cut = page.indexOf('</style>') + 9, doc = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${page.slice(0, cut).replace('/*FONTS*/', () => fonts)}<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n</head>\n<body>\n${page.slice(cut).trim()}\n</body>\n</html>\n`;
mkdirSync(new URL('dist/', here), { recursive: true }); writeFileSync(new URL('dist/index.html', here), doc); console.log('dist/index.html', Math.round(doc.length / 1024) + ' KB');

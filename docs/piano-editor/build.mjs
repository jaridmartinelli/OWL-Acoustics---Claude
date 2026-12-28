// node docs/piano-editor/build.mjs: puts the fonts, the look and the scripts into one page, dist/piano-editor.html. That file is what is tested and published.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('./', import.meta.url), read = p => readFileSync(new URL(p, here), 'utf8'), lab = '../builder-dds/src/fonts/';
const face = (name, file, weight, more = '') => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(new URL(lab + file, here)).toString('base64')}) format("woff2");font-weight:${weight};font-display:block${more}}`;
const fonts = '/* Figtree, copyright 2022 The Figtree Project Authors, SIL Open Font License 1.1 */\n' + face('Figtree', 'figtree-latin.woff2', '300 900') + '\n' + [400, 600, 700].map(w => face('"OWL Signs"', `owl-signs-${w}.woff2`, w, ';unicode-range:U+2032-2033')).join('\n');
const core = ['core', 'find'].map(n => read(`src/${n}.js`).replace(/\nif \(typeof module.*\n?$/, '\n')).join('\n');
let page = read('src/page.html'); for (const [k, v] of [['/*FONTS*/', fonts], ['/*LOOK*/', read('src/look.css')], ['/*CORE*/', core], ['/*ICONS*/', read('src/icons.js')], ['/*APP*/', read('src/pick.js')]]) { if (!page.includes(k)) throw Error('missing ' + k); page = page.replace(k, () => v); }
mkdirSync(new URL('dist/', here), { recursive: true }); writeFileSync(new URL('dist/piano-editor.html', here), page); console.log(Math.round(page.length / 1024) + ' KB');

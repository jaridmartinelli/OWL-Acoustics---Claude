// node docs/builder-dds/build.mjs — puts the shared room rules into each page so every page is one file.
// The pages in dist/ are what gets published. test/pages/ holds the same pages (A and B in a plain document) for local checks.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { COPIES } from './src/variants.mjs';
const here = new URL('./', import.meta.url), read = p => readFileSync(new URL(p, here), 'utf8');
const plain = p => read(p).replace(/\nif \(typeof module.*\n?$/, '\n'), core = plain('src/core.js');
/* The font of design E. Proxima Nova (copyright 2005 Mark Simonson, all rights reserved) is not free. Once there is a licence, its files go into
   src/fonts/private/ (pn-400, pn-600, pn-700.woff2), which is kept out of this public repository; test/pages/ then gets them. Until then, and always
   in dist/, Figtree stands in its place. The foot and inch signs: Figtree has none, so the published page draws them with our own OWL Signs (src/fonts/signs.py); Proxima Nova 400 and 700 have them, its 600 file takes them from 700 (U-56). */
const face = (name, file, weight, more = '') => `@font-face{font-family:${name};src:url(data:font/woff2;base64,${readFileSync(new URL('src/fonts/' + file, here)).toString('base64')}) format("woff2");font-weight:${weight};font-display:block${more}}`;
const fonts = own => (own ? '/* Proxima Nova, copyright 2005 Mark Simonson, all rights reserved. Used under licence. */\n' + [400, 600, 700].map(w => face('"Proxima Nova"', `private/pn-${w}.woff2`, w)).join('\n') + '\n' + face('"Proxima Nova"', 'private/pn-700.woff2', 600, ';unicode-range:U+2032-2033')
  : '/* Figtree, copyright 2022 The Figtree Project Authors (github.com/erikdkennedy/figtree), SIL Open Font License 1.1 (openfontlicense.org).\n   It stands in for Proxima Nova, which is not free. */\n' + face('Figtree', 'figtree-latin.woff2', '300 900')) + (own ? '' : '\n' + [400, 600, 700].map(w => face('"OWL Signs"', `owl-signs-${w}.woff2`, w, ';unicode-range:U+2032-2033')).join('\n'));   /* U-56: Proxima Nova 400 and 700 have the foot and inch signs; its 600 file has none, so 600 takes them from the 700 file (owner: a glyph is fixed with the right weight file, never with another typeface). OWL Signs stays only for Figtree, which has none */
mkdirSync(new URL('dist/', here), { recursive: true }); mkdirSync(new URL('test/pages/', here), { recursive: true });
for (const [src, out] of [['draw', 'draw-your-room'], ['face', 'face-each-wall'], ['thumb', 'one-thumb'], ['doorway', 'from-the-doorway'], ['lab', 'room-lab-e']]) {
  if (!existsSync(new URL(`src/${src}.html`, here))) continue;
  const page = read(`src/${src}.html`).replace('/*PIANO*/', () => src === 'lab' ? read('src/piano-lab.js') : '').replace('/*POINTS*/', () => src === 'lab' ? read('src/points-lab.js') : '').replace('/*NOTES*/', () => src === 'lab' ? read('src/notes-lab.js') : '').replace('/*CEILLAB*/', () => src === 'lab' ? read('src/ceiling-lab.js') : '').replace('/*NOTESCSS*/', () => src === 'lab' ? read('src/notes-lab.css') : '').replace('/*CEIL*/', () => src === 'lab' ? `const CEIL_CSS = ${JSON.stringify(read('src/ceiling/ceil.css'))}, CEIL_HTML = ${JSON.stringify(read('src/ceiling/ceil.html'))};\n` + plain('src/ceiling/core.js') + plain('src/ceiling/draw.js') + read('src/ceiling/app.js') : '').replace('/*CORE*/', () => src === 'lab' ? plain('src/poly.js') + plain('src/fit.js') + plain('src/piano/core.js') + plain('src/piano/guides.js') + plain('src/piano/find.js') : core);   // E has its own room rules, for walls at any angle, and learns the thumb (fit.js)
  if (page.trim().split('</script>').pop()) throw Error(`src/${src}.html: text after the last script`);
  if (src !== 'draw' && src !== 'face') {                              // C, D and E are complete documents: what is tested is byte for byte what is published
    const cut = page.indexOf('</style>') + 9, doc = font => `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${page.slice(0, cut).replace('/*FONTS*/', () => fonts(font))}<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n</head>\n<body>\n${page.slice(cut).trim()}\n</body>\n</html>\n`;
    const own = src === 'lab' && existsSync(new URL('src/fonts/private/pn-400.woff2', here)); writeFileSync(new URL(`dist/${out}.html`, here), doc(false)); writeFileSync(new URL(`test/pages/${out}.html`, here), doc(own)); console.log(out, Math.round(doc(own).length / 1024) + ' KB' + (own ? ', test/pages with Proxima Nova' : '')); continue;
  }
  writeFileSync(new URL(`dist/${out}.html`, here), page);
  writeFileSync(new URL(`test/pages/${out}.html`, here), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>${page}</body></html>`);
  console.log(out, Math.round(page.length / 1024) + ' KB');
}

// dist/tests/: the test page (index.html) and a test copy of each design, which it opens next to the notes. See src/variants.mjs and src/harness.js.
mkdirSync(new URL('dist/tests/', here), { recursive: true });
const put = (to, doc) => { writeFileSync(new URL(`dist/tests/${to}.html`, here), doc); console.log(`tests/${to}`, Math.round(doc.length / 1024) + ' KB'); };
for (const [src, to] of [['draw', 'draw'], ['face', 'face'], ['thumb', 'thumb'], ['doorway', 'door']]) {
  let page = read(`src/${src}.html`);
  for (const [a, b] of [...COPIES[src], ['<script>\n{\n', `<script>\n{\n${read('src/harness.js')}\n`]]) { const n = page.split(a).length - 1; if (n !== 1) throw Error(`test copy of ${src}: found ${n} times: ${a.slice(0, 80)}`); page = page.replace(a, () => b); }
  page = page.replace('/*CORE*/', () => core).replace(/<meta name="claude:[^>]*>\n/g, ''); const cut = page.indexOf('</style>') + 9;
  put(to, `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${page.slice(0, cut)}<style>body{margin:0}[hidden]{display:none!important}</style>\n<meta name="viewport" content="width=device-width,initial-scale=1">\n</head>\n<body>\n${page.slice(cut).trim()}\n</body>\n</html>\n`);
}
put('index', read('src/tests.html').replace('/*CORE*/', () => core).replace('/*JUDGE*/', () => plain('src/judge.js')));

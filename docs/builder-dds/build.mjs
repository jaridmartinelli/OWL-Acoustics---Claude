// node docs/builder-dds/build.mjs — puts the shared room rules into each page so every page is one file.
// The pages in dist/ are what gets published. test/pages/ holds the same pages (A and B in a plain document) for local checks.
import { readFileSync, writeFileSync, mkdirSync, existsSync, cpSync } from 'node:fs';
import { COPIES } from './src/variants.mjs';
const here = new URL('./', import.meta.url), read = p => readFileSync(new URL(p, here), 'utf8');
const plain = p => read(p).replace(/\nif \(typeof module.*\n?$/, '\n'), core = plain('src/core.js');
mkdirSync(new URL('dist/', here), { recursive: true }); mkdirSync(new URL('test/pages/', here), { recursive: true });
// The brand typeface lies in public/fonts/proxima-nova/ of the project; each page finds it beside itself, under fonts/proxima-nova/.
const FONTS = new URL('../../public/fonts/proxima-nova/', here); if (existsSync(FONTS)) for (const to of ['dist/', 'test/pages/']) cpSync(FONTS, new URL(to + 'fonts/proxima-nova/', here), { recursive: true }); else console.log('no font files in public/fonts/proxima-nova: the pages will show a fallback');
for (const [src, out] of [['draw', 'draw-your-room'], ['face', 'face-each-wall'], ['thumb', 'one-thumb'], ['doorway', 'from-the-doorway'], ['lab', 'room-lab-e']]) {
  if (!existsSync(new URL(`src/${src}.html`, here))) continue;
  const page = read(`src/${src}.html`).replace('/*CORE*/', () => src === 'lab' ? plain('src/poly.js') + plain('src/fit.js') : core);   // E has its own room rules, for walls at any angle, and learns the thumb (fit.js)
  if (page.trim().split('</script>').pop()) throw Error(`src/${src}.html: text after the last script`);
  if (src !== 'draw' && src !== 'face') {                              // C, D and E are complete documents: what is tested is byte for byte what is published
    const cut = page.indexOf('</style>') + 9, doc = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${page.slice(0, cut)}<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n</head>\n<body>\n${page.slice(cut).trim()}\n</body>\n</html>\n`;
    for (const to of [`dist/${out}.html`, `test/pages/${out}.html`]) writeFileSync(new URL(to, here), doc); console.log(out, Math.round(doc.length / 1024) + ' KB'); continue;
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

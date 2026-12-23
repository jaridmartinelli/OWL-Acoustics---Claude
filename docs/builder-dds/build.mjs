// node docs/builder-dds/build.mjs — puts the shared room rules into each page so every page is one file.
// The pages in dist/ are what gets published. test/pages/ holds the same pages (A and B in a plain document) for local checks.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const here = new URL('./', import.meta.url), read = p => readFileSync(new URL(p, here), 'utf8');
const core = read('src/core.js').replace(/\nif \(typeof module.*\n?$/, '\n');
mkdirSync(new URL('dist/', here), { recursive: true }); mkdirSync(new URL('test/pages/', here), { recursive: true });
for (const [src, out] of [['draw', 'draw-your-room'], ['face', 'face-each-wall'], ['thumb', 'one-thumb'], ['doorway', 'from-the-doorway']]) {
  if (!existsSync(new URL(`src/${src}.html`, here))) continue;
  const page = read(`src/${src}.html`).replace('/*CORE*/', () => core);
  if (page.trim().split('</script>').pop()) throw Error(`src/${src}.html: text after the last script`);
  if (src !== 'draw' && src !== 'face') {                              // C and D are complete documents: what is tested is byte for byte what is published
    const cut = page.indexOf('</style>') + 9, doc = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n${page.slice(0, cut)}<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n</head>\n<body>\n${page.slice(cut).trim()}\n</body>\n</html>\n`;
    for (const to of [`dist/${out}.html`, `test/pages/${out}.html`]) writeFileSync(new URL(to, here), doc); console.log(out, Math.round(doc.length / 1024) + ' KB'); continue;
  }
  writeFileSync(new URL(`dist/${out}.html`, here), page);
  writeFileSync(new URL(`test/pages/${out}.html`, here), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>${page}</body></html>`);
  console.log(out, Math.round(page.length / 1024) + ' KB');
}

// node docs/builder-dds/build.mjs — puts the shared room rules into each page so every page is one file.
// The pages in dist/ are what gets published. test/pages/ holds the same pages in a plain document for local checks.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const here = new URL('./', import.meta.url), read = p => readFileSync(new URL(p, here), 'utf8');
const core = read('src/core.js').replace(/\nif \(typeof module.*\n?$/, '\n');
mkdirSync(new URL('dist/', here), { recursive: true }); mkdirSync(new URL('test/pages/', here), { recursive: true });
for (const [src, out] of [['draw', 'draw-your-room'], ['face', 'face-each-wall']]) {
  if (!existsSync(new URL(`src/${src}.html`, here))) continue;
  const page = read(`src/${src}.html`).replace('/*CORE*/', () => core);
  writeFileSync(new URL(`dist/${out}.html`, here), page);
  writeFileSync(new URL(`test/pages/${out}.html`, here), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>${page}</body></html>`);
  console.log(out, Math.round(page.length / 1024) + ' KB');
}

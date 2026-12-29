// node docs/piano-editor/build.mjs: one file, dist/piano-editor.html, with the fonts inside. That file is what is tested and published.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('./', import.meta.url), read = p => readFileSync(new URL('src/' + p, here), 'utf8'), b64 = p => readFileSync(new URL('src/fonts/' + p, here)).toString('base64'), bare = p => read(p).replace(/\nif \(typeof module.*\n?$/, '\n');
const face = (n, f, w, m = '') => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${b64(f)}) format("woff2");font-weight:${w};font-display:block${m}}`;
const fonts = '/* Figtree, copyright 2022 The Figtree Project Authors (github.com/erikdkennedy/figtree), SIL Open Font License 1.1 (openfontlicense.org), with the eighths added */\n' + face('Figtree', 'figtree-eighths.woff2', '300 900') + [400, 600, 700].map(w => face('"OWL Signs"', `owl-signs-${w}.woff2`, w, ';unicode-range:U+2032-2033')).join('');
const page = read('page.html').replace('/*FONTS*/', () => fonts).replace('/*CORE*/', () => bare('doors.js') + bare('core.js') + bare('guides.js') + bare('find.js')).replace('/*APP*/', () => read('app.js')), cut = page.indexOf('</style>') + 8;
mkdirSync(new URL('dist/', here), { recursive: true });
const doc = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n${page.slice(0, cut)}\n</head>\n<body>\n${page.slice(cut).trim()}\n</body>\n</html>\n`;
writeFileSync(new URL('dist/piano-editor.html', here), doc); console.log(Math.round(doc.length / 1024) + ' KB');

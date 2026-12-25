// A line comment that swallows code after it: '//' followed on the same line by code (await, const, let, return, '=> {', ') {').
// This slip switched off a whole page once and the persona builds twice (2026-12-25), and a syntax check cannot see it.
const fs = require('fs'), path = require('path'), files = ['src/lab.html', 'src/poly.js', 'src/fit.js', ...fs.readdirSync(path.join(__dirname)).filter(f => f.endsWith('.cjs')).map(f => 'test/' + f)];
let bad = 0;
for (const f of files) fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('\n').forEach((line, i) => {
  const m = line.match(/(^|[;{}),\s])\/\/ (.*)$/); if (!m || /^\s*\/\//.test(line) && !/\S.*\/\/ /.test(line.trim().slice(2))) return; const rest = m[2];
  if (/\b(await|const|let|return)\s+[\w[{(]|=>\s*\{|\)\s*\{\s*\w/.test(rest)) { bad++; console.log(`${f}:${i + 1}: code after a // comment: ${rest.slice(0, 120)}`); }
});
console.log(bad ? `✗ ${bad} line comments swallow code` : '✓ no line comment swallows code'); process.exit(bad ? 1 : 0);

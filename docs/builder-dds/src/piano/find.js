/* Find a piano by what people know about it: maker, model, serial number, nickname, kind or size. No page in here. */
const Find = (() => {
  const P = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./core.js') : Piano;
  const plainText = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").replace(/[”“″]/g, '"').replace(/′/g, "'").trim(), squash = t => plainText(t).replace(/[^a-z0-9]/g, '');
  // first serial number of a year, a few years apart; between two of them the year is worked out, so it is always "about"
  const SERIAL = {
    Steinway: [[483, 1853], [3000, 1860], [21000, 1870], [42500, 1880], [67500, 1890], [95000, 1900], [140000, 1910], [200000, 1920], [269000, 1930], [300000, 1940], [331000, 1950], [366000, 1960], [418000, 1970], [468500, 1980], [513000, 1990], [550000, 2000], [587000, 2010], [614000, 2020], [629300, 2026]],
    Yamaha: [[2100, 1920], [4950, 1925], [10163, 1930], [19895, 1935], [31900, 1940], [38550, 1945], [44200, 1950], [63300, 1955], [122000, 1960], [368000, 1965], [978000, 1970], [1943000, 1975], [3001000, 1980], [3988000, 1985], [4811000, 1990], [5375000, 1995], [5868000, 2000], [6110000, 2005], [6280000, 2010], [6400000, 2015], [6500000, 2020]],
    Kawai: [[8350, 1935], [9600, 1940], [12000, 1945], [14200, 1950], [20590, 1955], [26000, 1960], [165178, 1965], [425121, 1970], [785568, 1975], [1126366, 1980], [1550000, 1985], [1950000, 1990], [2197503, 1995], [2380000, 2000], [2518000, 2005]],
  };
  const yearOf = (maker, n) => { const T = SERIAL[maker]; if (!T || n < T[0][0] || n > T[T.length - 1][0]) return null; let i = 0; while (i < T.length - 2 && T[i + 1][0] <= n) i++; const [a, y] = T[i], [b, z] = T[i + 1]; return Math.round(y + (z - y) * (n - a) / (b - a)); };
  // other words people use for the plain sizes and for the kinds
  const WORDS = { baby: 'baby grand small petite mini short', parlor: 'parlor parlour grand medium salon living room drawing', concert: 'concert grand large full nine foot stage hall', console: 'console upright vertical small spinet consolette apartment', full: 'full size upright vertical tall studio professional' };
  const KIND = { upright: 'upright vertical', grand: 'grand', digital: 'digital electric keyboard upright', dgrand: 'digital electric grand', stage: 'digital stage keyboard portable electric slab', small: 'upright vertical', square: 'square grand antique old' };
  const ALL = Object.keys(P.LIST).flatMap(t => P.LIST[t].filter(m => m.id !== 'console').map(m => ({ id: m.id, type: t, m, name: (m.brand + ' ' + m.name).trim(), words: plainText(`${m.brand} ${m.brand === 'Steinway' ? 'sons model' : ''} ${m.name} ${KIND[t]}`).split(/[^a-z0-9]+/).filter(Boolean), one: squash(m.name) })));
  const MAKERS = [...new Set(ALL.map(k => k.m.brand).filter(Boolean))];
  // letters apart: one slip for a word of 4 or more, two for 7 or more; swapped neighbours count as one slip
  function slip(a, b) { const n = a.length, m = b.length; if (Math.abs(n - m) > 2) return 9; const D = Array.from({ length: n + 1 }, (_, i) => [i, ...Array(m).fill(0)]); for (let j = 0; j <= m; j++) D[0][j] = j; for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1); } return D[n][m]; }
  const alike = (q, w) => /\d/.test(q) ? w === q ? 0 : w.startsWith(q) ? 1 : 9 : w === q ? 0 : w.startsWith(q) ? 1 : q.length >= 4 && w.length >= 4 && slip(q, w) <= (q.length >= 7 ? 2 : 1) ? 2 : 9;
  // 5'7  5 ft 7 in  5'  67"  170 cm  1.7 m  5-7: inches, or null
  function size(t) { const s = plainText(t).replace(/,/g, '.'); let m; if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft\.?|foot|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|''|in\.?|inch|inches)?)?$/))) return +m[1] * 12 + +(m[2] || 0); if ((m = s.match(/^(\d+(?:\.\d+)?)\s*(?:"|''|in\.?|inch|inches)$/))) return +m[1]; if ((m = s.match(/^(\d+(?:\.\d+)?)\s*cm$/))) return m[1] / 2.54; if ((m = s.match(/^(\d+(?:\.\d+)?)\s*m$/))) return m[1] / .0254; return null; }
  const acoustic = t => t === 'grand' || t === 'upright';
  // what: 'none' | 'serial' | 'size' | 'list' | 'nothing'. sizes: plain sizes, models: listed ones, makers: [{maker, year}]
  function find(q, maker) {
    const t = plainText(q), out = { what: 'none', sizes: [], models: [], makers: [] }; if (!t && !maker) return out;
    if (maker) { out.what = 'maker'; out.models = ALL.filter(k => k.m.brand === maker && acoustic(k.type)).sort((a, b) => a.type === b.type ? 0 : a.type === 'grand' ? -1 : 1); return out; }
    const n = t.replace(/^(serial|no\.?|number|#|s\/n)+[\s:#.]*/g, '').replace(/[\s,.]/g, ''); if (/^\d{4,8}$/.test(n) && !/[.]\d/.test(t.replace(/,/g, ''))) { out.what = 'serial'; out.n = +n; out.makers = Object.keys(SERIAL).map(m => ({ maker: m, year: yearOf(m, +n) })).filter(k => k.year); return out; }
    if (/^[a-z]{1,3}\s?\d{5,8}$/.test(t)) { out.what = 'serial'; out.letters = true; return out; }
    const v = size(t); if (v) { out.what = 'size'; out.v = v; if (v >= 34 && v <= 126) out.own = v < 54 ? 'upright' : 'grand'; const near = (p, k) => p === 'grand' ? Math.abs(k.d - v) : Math.abs(k.h - v); if (v >= 34 && v <= 126) { out.sizes = Object.keys(P.SIZES).filter(k => near(P.SIZES[k].type, P.SIZES[k]) <= 3).sort((a, b) => near(P.SIZES[a].type, P.SIZES[a]) - near(P.SIZES[b].type, P.SIZES[b])); out.models = ALL.filter(k => /^(grand|upright|small)$/.test(k.type) && near(k.type, k.m) <= 1.5).sort((a, b) => near(a.type, a.m) - near(b.type, b.m)); } if (!out.own) out.what = 'nothing'; return out; }
    const W = t.split(/[^a-z0-9]+/).filter(k => k && !/^(piano|the|a|and|size|model|my|type)$/.test(k)), all = squash(t); if (!W.length) return out;
    const score = (words, extra) => { let s = 0; for (const w of W) { const b = Math.min(...words.map(k => alike(w, k))); if (b === 9) return extra; s += b; } return Math.min(s, extra); };
    out.sizes = Object.keys(P.SIZES).map(k => [k, score((WORDS[k] + ' ' + plainText(P.SIZES[k].full)).split(/[^a-z0-9]+/), 99)]).filter(k => k[1] < 99).sort((a, b) => a[1] - b[1]).map(k => k[0]);
    out.models = ALL.map((k, i) => { const whole = squash(k.name), e = all.length > 1 && k.one === all ? -1 : all.length > 2 && (k.one.startsWith(all) || whole.startsWith(all)) ? 0 : 99; return [k, score(k.words, e), i]; }).filter(k => k[1] < 99).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(k => k[0]);
    const exact = ALL.filter(k => k.m.brand && all.length > 1 && (k.one === all || squash(k.name) === all)); if (exact.length) { out.models = exact; out.sizes = []; }
    out.what = out.sizes.length || out.models.length ? 'list' : 'nothing'; return out;
  }
  return { find, size, yearOf, SERIAL, MAKERS, ALL };
})();
if (typeof module !== 'undefined') module.exports = Find;

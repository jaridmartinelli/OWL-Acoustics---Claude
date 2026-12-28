/* Learns how a thumb touches: where it comes from, how it lies, how large it is and where it lands. Numbers in, numbers out.
   A screen cannot see a thumb print. It tells the place of a touch, on many phones its size, on some its angle; the bend of a slide tells the rest.
   Places are px on the page, y down. An angle points from the touched spot to where the thumb comes from: 0 is from the right, 90 degrees
   (pi / 2) from straight below, 180 degrees from the left. It is kept in radians. */
const Fit = (() => {
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MOST = 48, FADE = .94, ALL = .5, AREA = .5, OWN = .5, NEAR = 24000;   // ALL, AREA and OWN: how much what was known before still counts, in tries
  const down = a => ((a % PI) + PI) % PI, turn = a => a - PI * Math.round(a / PI);          // the lower end of an axis; the way between two axes, at most 90 degrees
  // where the base of a thumb is before anything is known: beside the lower part of the phone, a little outside of it
  const start = (hand, w, h, wide) => ({ x: hand === 'l' ? -60 : w + 60, y: wide ? h * .72 : h - 180 });

  // what a phone tells about one touch. Below a few px it tells nothing; an angle of exactly 0 or 90 means that it does not know it.
  function contact(rx, ry, deg) {
    const long = 2 * Math.max(rx, ry), short = 2 * Math.min(rx, ry); if (!(short > 8) || long > 220) return null; const e = long / short, told = e > 1.08 && Math.abs(Math.sin(deg * PI / 90)) > .03;
    return { long, short, a: told ? down((rx >= ry ? deg : deg + 90) * PI / 180) : null, w: told ? clamp((e - 1.05) / .2, .2, 1) : 0 };
  }
  /* What a slide tells. A thumb turns around its base, so a slide across it bends around that point: the middle of the bend is where the thumb
     comes from. A slide that runs off the way it should go (`want`) follows the thumb a little; a straight one tells nothing. */
  function slide(path, guess, want) {
    const n = path.length; if (n < 5) return null; const p = path[0], q = path[n - 1], c = Math.hypot(q.x - p.x, q.y - p.y); if (c < 48) return null;
    const ux = (q.x - p.x) / c, uy = (q.y - p.y) / c; let area = 0, last = [0, 0]; const off = path.map(k => [(k.x - p.x) * ux + (k.y - p.y) * uy, (k.y - p.y) * ux - (k.x - p.x) * uy]);
    for (const k of off) { area += (k[0] - last[0]) * (k[1] + last[1]) / 2; last = k; }
    const s = 1.5 * area / c, bend = Math.abs(s); let miss = 0; for (const [t, d] of off) miss += (d - s * (1 - (2 * t / c - 1) ** 2)) ** 2; if (Math.sqrt(miss / n) > 2 + .4 * bend) return null;   // not one bow
    if (bend > 2) {
      const R = c * c / (8 * bend) + bend / 2; if (R > 90 && R < 1000) { const k = Math.sign(s) * (R - bend), mx = (p.x + q.x) / 2 + uy * k, my = (p.y + q.y) / 2 - ux * k, a = Math.atan2(my - (p.y + q.y) / 2 - ux * s, mx - (p.x + q.x) / 2 + uy * s); if (Math.sin(a) > -.1 && Math.abs(turn(a - guess)) < 1.2) return { a: down(a), w: clamp((bend - 1.5) / 7, .1, .8) }; }
      return null;
    }
    if (want === null || want === undefined || Math.abs(turn(Math.atan2(uy, ux) - want)) < .1) return null; const a = Math.atan2(uy, ux), b = [a, a + PI / 2].sort((k, l) => Math.abs(turn(k - guess)) - Math.abs(turn(l - guess)))[0]; return Math.abs(turn(b - guess)) < .44 ? { a: down(b), w: .2 * clamp(c / 120, .4, 1) } : null;
  }

  /* One try: { x, y, id, a, w, long, short, dx, dy }: the place, the handle, the angle and how sure it is, the size, and how far beside the
     middle of the handle it landed. Whatever is not known is left out. */
  const r1 = v => Math.round(v * 10) / 10;
  function learn(list, t) {
    const k = { x: r1(t.x), y: r1(t.y) }; if (t.id) k.id = t.id; if (t.w > 0 && t.a !== null && t.a !== undefined) { k.a = Math.round(t.a * 1000) / 1000; k.w = Math.round(t.w * 100) / 100; } if (t.long) { k.long = r1(t.long); k.short = r1(t.short); } if (t.dx !== undefined && Math.hypot(t.dx, t.dy) < 60) { k.dx = r1(t.dx); k.dy = r1(t.dy); }
    list.push(k); if (list.length > MOST) list.splice(0, list.length - MOST); return list;
  }
  /* The thumb at one place: its angle, how much is known about that angle (`sure`, in tries), the size of its touch, and how far beside its target it lands. Every try teaches a little about the whole
     hand, more about the places close by, and most about the handle it was made with: that one gets its own fit. Old tries fade: a new grip soon wins. */
  function at(list, p0, x, y, id) {
    const to = (u, v) => Math.atan2(Math.max(p0.y - v, 12), p0.x - u), n = list.length; let G = 0, g = 0, f = 1; for (let i = n - 1; i >= 0; i--, f *= FADE) { const t = list[i]; if (t.a !== undefined) { g += f * t.w; G += f * t.w * turn(t.a - to(t.x, t.y)); } } G /= g + ALL;
    let S = 0, R = 0, S1 = 0, R1 = 0, L = 1.5 * 46, H = 1.5 * 36, W = 1.5, dx = 0, dy = 0, V = 2, q = 2 * 25, m = 2; f = 1;
    for (let i = n - 1; i >= 0; i--, f *= FADE) {
      const t = list[i], d2 = (t.x - x) ** 2 + (t.y - y) ** 2, own = id && t.id === id ? .7 : 0; if (t.a !== undefined) { const v = turn(t.a - to(t.x, t.y) - G), k = f * t.w * (own ? 1 : Math.exp(-d2 / NEAR)); if (own) { S1 += k; R1 += k * v; } else { S += k; R += k * v; } }
      if (t.long) { const k = f * Math.max(own, .35 + .65 * Math.exp(-d2 / 28800)); W += k; L += k * t.long; H += k * t.short; } if (t.dx !== undefined) { const k = f * Math.max(own, .25 + .75 * Math.exp(-d2 / 28800)); V += k; dx += k * t.dx; dy += k * t.dy; }
    }
    const area = R / (S + AREA), mine = S1 ? (R1 / S1 - area) * S1 / (S1 + OWN) : 0; dx /= V; dy /= V; for (const t of list) if (t.dx !== undefined) { m++; q += ((t.dx - dx) ** 2 + (t.dy - dy) ** 2) / 2; } const far = Math.hypot(dx, dy), k = far > 14 ? 14 / far : 1;
    return { a: clamp(to(x, y) + G + area + mine, .14, PI - .14), long: L / W, short: H / W, dx: dx * k, dy: dy * k, wide: clamp(8 + .9 * Math.sqrt(q / m), 11, 18), sure: S + S1 + g / 2 };
  }
  // the handle that suits a touch: as large as the thumb on the glass and a rim around it
  const handle = t => ({ l: clamp(t.long * 1.2 + 16, 62, 92), h: clamp(t.short * 1.2 + 8, 46, 70) });
  return { start, contact, slide, learn, at, handle, turn, MOST };
})();
if (typeof module !== 'undefined') module.exports = Fit;

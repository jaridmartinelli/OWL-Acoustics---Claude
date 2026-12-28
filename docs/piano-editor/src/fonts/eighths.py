# Adds the eighths (1/8, 3/8, 5/8, 7/8), which this cut of Figtree lacks, from its own small figures, so every fraction on the chart has one look.
import copy, sys
from fontTools.ttLib import TTFont
f = TTFont('src/figtree-latin.woff2'); g, h, v = f['glyf'], f['hmtx'], f['gvar'].variations
order = f.getGlyphOrder()
for cp, name, num, like in ((0x215b, 'oneeighth', 'one', 'onequarter'), (0x215c, 'threeeighths', 'three', 'threequarters'), (0x215d, 'fiveeighths', 'five', 'threequarters'), (0x215e, 'seveneighths', 'seven', 'threequarters')):
    gl = copy.deepcopy(g[like]); gl.components[0].glyphName = num + '.numr'; gl.components[2].glyphName = 'eight.numr'
    d = h[num + '.numr'][0] - h[('one' if num == 'one' else 'three') + '.numr'][0]
    for c in gl.components[1:]: c.x += d
    order.append(name); g.glyphs[name] = gl; h.metrics[name] = (h[like][0] + d + h['eight.numr'][0] - h['four.numr'][0], h[like][1]); v[name] = copy.deepcopy(v.get(like, []))
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[cp] = name
f.setGlyphOrder(order); f['maxp'].numGlyphs = len(order)
for n in order[-4:]: g[n].recalcBounds(g)
if 'HVAR' in f:
    H = f['HVAR'].table
    if H.AdvWidthMap: 
        for n, l in zip(order[-4:], ('onequarter', 'threequarters', 'threequarters', 'threequarters')): H.AdvWidthMap.mapping[n] = H.AdvWidthMap.mapping[l]
    else: del f['HVAR']   # the widths then come from gvar's own points
f.flavor = 'woff2'; f.save('src/figtree-eighths.woff2')
t = TTFont('src/figtree-eighths.woff2'); print([hex(c) for c in (0x215b, 0x215c, 0x215d, 0x215e) if c in t.getBestCmap()], [t['hmtx'][n] for n in order[-4:]], 'HVAR' in t)

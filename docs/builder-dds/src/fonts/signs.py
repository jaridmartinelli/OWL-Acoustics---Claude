# Draws the foot sign and the inch sign (U+2032, U+2033) in three weights: neither Proxima Nova nor Figtree has them. Our own drawing, no licence needed.
# python3 signs.py   (needs fonttools and brotli)
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
for weight, top, foot, space in ((400, 78, 44, 64), (600, 108, 58, 58), (700, 130, 70, 54)):
    high, low, lean = 677, 392, 64                                   # as high as the figures, leaning to the right
    def stroke(pen, x):
        mid = x + top / 2; pen.moveTo((round(mid - top / 2), high)); pen.lineTo((round(mid + top / 2), high)); pen.lineTo((round(mid - lean + foot / 2), low)); pen.lineTo((round(mid - lean - foot / 2), low)); pen.closePath()
    glyphs, widths, left = {}, {}, space + max(0, lean + foot / 2 - top / 2)
    for name, count in (('.notdef', 0), ('foot', 1), ('inch', 2)):
        pen = TTGlyphPen(None)
        for k in range(count): stroke(pen, left + k * (top + 62))
        glyphs[name] = pen.glyph(); widths[name] = (round(left + count * top + (count - 1) * 62 + space * .8) if count else 300, 0)
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap({0x2032: 'foot', 0x2033: 'inch'}); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics({k: (w, fb.font['glyf'][k].xMin if hasattr(fb.font['glyf'][k], 'xMin') else 0) for k, (w, _) in widths.items()})
    fb.setupHorizontalHeader(ascent=920, descent=-298); fb.setupNameTable({'familyName': 'OWL Signs', 'styleName': str(weight)}); fb.setupOS2(sTypoAscender=790, sTypoDescender=-210, usWinAscent=920, usWinDescent=298, usWeightClass=weight); fb.setupPost()
    fb.font.flavor = 'woff2'; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), f'owl-signs-{weight}.woff2'); fb.save(out); print(out, os.path.getsize(out), widths)

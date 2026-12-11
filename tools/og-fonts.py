"""Makes the static fonts that og.mjs draws the share image with.

The site serves variable WOFF2 fonts. The renderer behind og.mjs needs plain TTF files at fixed
weights, so this pins each weight and width the image uses and writes them to tools/.og-fonts.
It also draws the Kannada line as outlines, shaped with HarfBuzz the way browsers shape it,
because the image renderer joins Kannada letters wrongly.
Needs: python3 -m pip install fonttools brotli uharfbuzz
"""
import io
import pathlib
import re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib import instancer
import uharfbuzz as hb

here = pathlib.Path(__file__).parent
src = here.parent / "assets" / "fonts"
out = here / ".og-fonts"
out.mkdir(exist_ok=True)

# (file, family name in the image, axis values)
jobs = [
    ("anek-latin.woff2", "OG Anek", {"wght": w, "wdth": 100}) for w in (400, 500, 600, 700)
] + [
    ("anek-latin.woff2", "OG Anek Display", {"wght": 760, "wdth": 76}),
] + [
    ("noto-sans-kannada.woff2", "OG Noto Kannada", {"wght": 400}),  # for the rupee sign, which Anek and Public Sans lack
] + [
    ("public-sans-latin.woff2", "OG Public Sans", {"wght": w}) for w in (400, 650)
]

for file, family, loc in jobs:
    font = instancer.instantiateVariableFont(TTFont(src / file), loc)
    weight = int(loc["wght"])
    # the renderer matches weights in steps of 100, so 650 is filed as 600 and 760 as 800
    font["OS/2"].usWeightClass = int(round(weight / 100) * 100)
    style = f"W{weight}"
    name = font["name"]
    for rec in list(name.names):
        if rec.nameID in (16, 17, 21, 22, 25):
            name.removeNames(nameID=rec.nameID)
    name.setName(family, 1, 3, 1, 0x409)
    name.setName(style, 2, 3, 1, 0x409)
    name.setName(f"{family} {style}", 4, 3, 1, 0x409)
    name.setName(f"{family.replace(' ', '')}-{style}", 6, 3, 1, 0x409)
    font.flavor = None
    font.save(out / f"{family.replace(' ', '-')}-{pathlib.Path(file).stem}-{weight}.ttf")
print("fonts written to", out)

# the Kannada line over the headline, as one SVG path in pixels at 30px, origin on the baseline
html = (here.parent / "index.html").read_text(encoding="utf-8")
line = re.search(r'<p class="kn-line" lang="kn">([^<]*)</p>', html).group(1)
kn = instancer.instantiateVariableFont(TTFont(src / "noto-sans-kannada.woff2"), {"wght": 500})
kn.flavor = None
buf = io.BytesIO(); kn.save(buf)
hbfont = hb.Font(hb.Face(buf.getvalue()))
shaped = hb.Buffer(); shaped.add_str(line); shaped.guess_segment_properties(); hb.shape(hbfont, shaped)
glyphs = kn.getGlyphSet(); order = kn.getGlyphOrder(); scale = 30 / kn["head"].unitsPerEm
pen = SVGPathPen(glyphs); x = 0
for info, pos in zip(shaped.glyph_infos, shaped.glyph_positions):
    name = order[info.codepoint]
    glyphs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, (x + pos.x_offset) * scale, -pos.y_offset * scale)))
    x += pos.x_advance
(out / "kn-line.path").write_text(pen.getCommands(), encoding="utf-8")
print("Kannada line drawn,", len(shaped.glyph_infos), "glyphs")

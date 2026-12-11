"""Build Oswald Tabular: Oswald's ten digits, its plus and minus signs (both
redrawn an en dash long, oswald_plus.py) and its dollar sign, in one advance at every weight (the default weight's,
heavier masters narrowed to fit it), its comma and
period tucked in after a narrow digit (oswald_punct.py), plus a figure space that wide,
renamed so it can sit in front of Oswald in a font stack.

    python packages/theme/scripts/oswald-tabular.py

Needs fontTools with brotli (see fonts/README.md). Reads and writes in fonts/.
"""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.hvar import add_HVAR

from oswald_dollar import dollar_heavy, dollar_through
from oswald_plus import plus_from_dash
from oswald_punct import PUNCT, tuck_marks

FONTS = Path(__file__).resolve().parent.parent / "fonts"
SOURCE = FONTS / "oswald-latin-variable.woff2"
OUTPUT = FONTS / "oswald-tabular-digits.woff2"
FAMILY = "Oswald Tabular"
DIGITS = "0123456789"
# U+2212, never the hyphen: a hyphen in a date or an id stays a hyphen, and
# @weasel-js/quantity writes negatives with U+2212.
SIGNS = "+\u2212"
CURRENCY = "$"


def subset_digits(font: TTFont) -> None:
    opts = subset.Options()
    opts.layout_features = []
    opts.hinting = False
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    s = subset.Subsetter(opts)
    s.populate(unicodes=[ord(c) for c in DIGITS + SIGNS + CURRENCY + PUNCT])
    s.subset(font)


def infer_deltas(font: TTFont, names: list[str]) -> None:
    """Spell out every point's delta, so a glyph can be moved or rebuilt point by point."""
    glyf, hmtx, gvar = font["glyf"], font["hmtx"], font["gvar"].variations
    vmtx = font["vmtx"].metrics if "vmtx" in font else None
    for g in names:
        coords, ctrl = glyf._getCoordinatesAndControls(g, hmtx.metrics, vmtx)
        for t in gvar[g]:
            t.calcInferredDeltas(coords, ctrl.endPts)


def minus_from_plus(font: TTFont) -> None:
    """Rebuild the minus as the plus's crossbar, which `plus_from_dash` has made an
    en dash long. Oswald draws its minus shorter (299 units to 479 at the default
    weight), so a column of signed figures would show two bar lengths. The arm's four corners carry their own
    deltas, so the bar matches the plus at every weight."""
    cmap = font.getBestCmap()
    plus, minus = cmap[ord("+")], cmap[0x2212]
    glyf, hmtx, gvar = font["glyf"], font["hmtx"], font["gvar"].variations
    src = glyf[plus]
    xs = [x for x, _ in src.coordinates]
    lo, hi = min(xs), max(xs)
    # The arm's ends: the two points at each horizontal extreme, bottom first.
    left = sorted((i for i, (x, _) in enumerate(src.coordinates) if x == lo), key=lambda i: src.coordinates[i][1])
    right = sorted((i for i, (x, _) in enumerate(src.coordinates) if x == hi), key=lambda i: src.coordinates[i][1])
    if len(left) != 2 or len(right) != 2:
        raise SystemExit("plus no longer has a two-point arm end on each side")
    order = [left[0], left[1], right[1], right[0]]
    n = len(src.coordinates)

    from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates

    bar = Glyph()
    bar.numberOfContours = 1
    bar.coordinates = GlyphCoordinates([src.coordinates[i] for i in order])
    bar.endPtsOfContours = [3]
    bar.flags = bytearray([1, 1, 1, 1])
    bar.program = src.program
    glyf[minus] = bar
    bar.recalcBounds(glyf)
    hmtx[minus] = hmtx[plus]
    gvar[minus] = [
        type(t)(dict(t.axes), [t.coordinates[i] for i in order] + list(t.coordinates[n:]))
        for t in gvar[plus]
    ]


def tabulate(font: TTFont) -> None:
    """Give every digit and sign one advance at every weight: the widest digit's at the
    default weight, which sits mid-axis. At a master whose widest digit is wider than that,
    every outline is narrowed about its center by one factor so the widest fits; at one
    whose digits are narrower, each is centered with more room either side. So a figure
    never widens with its weight, heavy figures set a little compressed and light ones a
    little spread out."""
    cmap = font.getBestCmap()
    digits = [cmap[ord(c)] for c in DIGITS]
    names = digits + [cmap[ord(c)] for c in SIGNS + CURRENCY]
    glyf, hmtx, gvar = font["glyf"], font["hmtx"], font["gvar"].variations

    target = max(hmtx[g][0] for g in digits)
    # Widest digit advance at each master.
    widest: dict[tuple, int] = {}
    for g in digits:
        for t in gvar[g]:
            key = tuple(sorted(t.axes.items()))
            n = len(t.coordinates)
            at_master = hmtx[g][0] + t.coordinates[n - 3][0] - t.coordinates[n - 4][0]
            widest[key] = max(widest.get(key, at_master), at_master)

    for g in names:
        glyph = glyf[g]
        adv, lsb = hmtx[g]
        dx = (target - adv) // 2
        before = list(glyph.coordinates)
        glyph.coordinates.translate((dx, 0))
        glyph.recalcBounds(glyf)
        hmtx[g] = (target, lsb + dx)
        for t in gvar[g]:
            coords = t.coordinates
            n = len(coords)
            left, right = coords[n - 4][0], coords[n - 3][0]
            # The glyph's box at this master, and the factor that fits the widest digit's in the target.
            box_left, box_right = left, adv + right
            center = (box_left + box_right) / 2
            scale = min(1.0, target / widest[tuple(sorted(t.axes.items()))])
            moved = []
            for (x0, _), (ddx, ddy) in zip(before, coords[: n - 4]):
                at = target / 2 + (x0 + ddx - center) * scale
                moved.append((at - (x0 + dx), ddy))
            t.coordinates = moved + [(0, coords[n - 4][1]), (0, coords[n - 3][1])] + coords[n - 2 :]
            t.roundDeltas()

    add_figure_space(font, target, {key: 0 for key in widest})


def add_figure_space(font: TTFont, target: int, regions: dict[tuple, int]) -> None:
    """U+2007, a blank one digit wide at every weight. Oswald has none, so padding
    a readout with it would otherwise take the width of whatever face supplies it."""
    from fontTools.ttLib.tables._g_l_y_f import Glyph
    from fontTools.ttLib.tables.TupleVariation import TupleVariation

    name = "uni2007"
    font.setGlyphOrder(font.getGlyphOrder() + [name])
    font["glyf"].glyphs[name] = Glyph()
    font["glyf"].glyphOrder = font.getGlyphOrder()
    font["hmtx"][name] = (target, 0)
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[0x2007] = name
    font["gvar"].variations[name] = [
        TupleVariation(dict(key), [(0, 0), (delta, 0), (0, 0), (0, 0)])
        for key, delta in regions.items()
    ]
    font["maxp"].numGlyphs = len(font.getGlyphOrder())


def rename(font: TTFont) -> None:
    table = font["name"]
    ps = FAMILY.replace(" ", "")
    for rec in table.names:
        if rec.nameID in (1, 16):
            rec.string = FAMILY
        elif rec.nameID == 4:
            rec.string = str(rec).replace("Oswald", FAMILY, 1)
        elif rec.nameID == 6:
            rec.string = str(rec).replace("Oswald", ps, 1)
        elif rec.nameID == 25:
            rec.string = ps


def main() -> None:
    font = TTFont(SOURCE)
    subset_digits(font)
    cmap = font.getBestCmap()
    infer_deltas(font, [cmap[ord(c)] for c in DIGITS + SIGNS + CURRENCY])
    plus_from_dash(font, TTFont(SOURCE))
    minus_from_plus(font)
    dollar_through(font)
    tabulate(font)
    dollar_heavy(font)
    if "HVAR" in font:
        del font["HVAR"]
        add_HVAR(font)
    tuck_marks(font, DIGITS)
    rename(font)
    font.flavor = "woff2"
    font.save(OUTPUT)
    print(f"wrote {OUTPUT.name} ({OUTPUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()

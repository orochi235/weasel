"""Oswald Tabular's comma and period, for oswald-tabular.py.

A tabular digit is centered in the widest digit's advance, so a narrow one (`1`,
`7`, `4`) leaves a gap on its right that a following comma or period sits past.
After such a digit the mark is drawn further left by TUCK of the gap it leaves
at the baseline beyond the `0`'s: a placement shift with no change to any advance, so
everything after the mark stays where a column puts it.
"""

from fontTools.ttLib import TTFont

from oswald_outline import right_edge_in

PUNCT = ",."
# The band above the baseline the marks sit beside, in font units.
BAND = (0, 180)
# How much of that gap the mark moves into: the rest opens after it, since no advance changes.
TUCK = 0.5
# A digit whose gap beyond the `0`'s is smaller than this keeps the mark where it is.
MIN_GAP = 30


def _gaps_at(font: TTFont, weight: float, digits: str) -> dict[str, int]:
    """Each digit's extra space at the baseline beyond the `0`'s, at `weight`."""
    from fontTools.varLib.instancer import instantiateVariableFont

    shape = instantiateVariableFont(font, {"wght": weight})
    glyph_set, cmap = shape.getGlyphSet(), shape.getBestCmap()
    edge = lambda c: right_edge_in(glyph_set, cmap[ord(c)], *BAND)
    zero = edge("0")
    return {d: round(zero - edge(d)) for d in digits}


def tuck_marks(font: TTFont, digits: str) -> None:
    """Add a `kern` feature shifting each mark of PUNCT left after every digit of
    `digits` whose baseline gap passes MIN_GAP at the default weight, by that gap
    at the lightest, the default and the heaviest weight."""
    from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

    axis = next(a for a in font["fvar"].axes if a.axisTag == "wght")
    weights = (axis.minValue, axis.defaultValue, axis.maxValue)
    gaps = {w: _gaps_at(font, w, digits) for w in weights}
    cmap = font.getBestCmap()
    rules = []
    for d in digits:
        if gaps[axis.defaultValue][d] < MIN_GAP:
            continue
        shift = " ".join(f"wght={w:g}:{-round(TUCK * max(gaps[w][d], 0))}" for w in weights)
        for mark in PUNCT:
            rules.append(f"  pos {cmap[ord(d)]} <0 0 0 0> {cmap[ord(mark)]} <({shift}) 0 0 0>;")
    if not rules:
        return
    addOpenTypeFeaturesFromString(font, "languagesystem DFLT dflt;\nfeature kern {\n" + "\n".join(rules) + "\n} kern;\n")

"""Oswald Tabular's plus sign, for oswald-tabular.py.

Oswald's plus is narrower than its en dash (365 units to 479 at the default weight)
and taller than it is wide, so beside a dash or in a `+n` readout it reads small.
This redraws it as a square cross: both arms as long as the en dash at each weight,
as thick as Oswald's own crossbar, centered where Oswald's plus is. The minus is
rebuilt from this crossbar afterward, so the two signs stay one length.
"""

from fontTools.ttLib import TTFont


def _bar_of(coords, plus: bool):
    """(center x, center y, stroke, half length) of a plus's crossbar or a dash, from its points."""
    pts = coords[:12] if plus else coords[:4]
    xs, ys = [x for x, _ in pts], [y for _, y in pts]
    lo, hi = min(xs), max(xs)
    if plus:
        # The crossbar's height: the left arm end's two points.
        end = sorted(y for x, y in pts if x == lo)
        return (lo + hi) / 2, (end[0] + end[1]) / 2, end[1] - end[0], (hi - lo) / 2
    return (lo + hi) / 2, (min(ys) + max(ys)) / 2, max(ys) - min(ys), (hi - lo) / 2


def _cross(cx: float, cy: float, stroke: float, half: float) -> list[tuple[int, int]]:
    """A square cross, its points in Oswald's plus order: up from the bottom stem's left
    edge, clockwise, so the left and right arm ends are each two points."""
    h = stroke / 2
    pts = [(-h, -half), (-h, -h), (-half, -h), (-half, h), (-h, h), (-h, half),
           (h, half), (h, h), (half, h), (half, -h), (h, -h), (h, -half)]
    return [(round(cx + x), round(cy + y)) for x, y in pts]


def plus_from_dash(font: TTFont, source: TTFont) -> None:
    """Redraw `font`'s plus as a cross with arms the en dash's length in `source`
    (the font before subsetting, which still has U+2013). Each master's outline is
    built from that master's plus and dash, so the deltas follow both across `wght`.
    Wants the plus's deltas spelled out (`infer_deltas`)."""
    plus = font.getBestCmap()[ord("+")]
    dash = source.getBestCmap()[0x2013]
    glyf, hmtx, gvar = font["glyf"], font["hmtx"], font["gvar"].variations
    glyph = glyf[plus]
    if glyph.numberOfContours != 1 or len(glyph.coordinates) != 12:
        raise SystemExit("plus is no longer one 12-point cross")
    sglyf = source["glyf"]
    dcoords, dctrl = sglyf._getCoordinatesAndControls(dash, source["hmtx"].metrics, None)
    dtuples = source["gvar"].variations[dash]
    for t in dtuples:
        t.calcInferredDeltas(dcoords, dctrl.endPts)
    if len(dcoords) - 4 != 4:
        raise SystemExit("en dash is no longer one 4-point bar")
    by_axes = lambda t: tuple(sorted(t.axes.items()))
    dash_at = {by_axes(t): t for t in dtuples}

    pcoords = list(glyph.coordinates)
    base = _cross(*_bar_of(pcoords, True)[:3], _bar_of(list(dcoords), False)[3])
    tuples = []
    for t in gvar[plus]:
        d = dash_at.get(by_axes(t))
        if d is None:
            raise SystemExit(f"en dash has no variation at {t.axes}, the plus does")
        at = lambda coords, deltas: [(x + dx, y + dy) for (x, y), (dx, dy) in zip(coords, deltas)]
        cx, cy, stroke, _ = _bar_of(at(pcoords, t.coordinates), True)
        half = _bar_of(at(list(dcoords), d.coordinates), False)[3]
        master = _cross(cx, cy, stroke, half)
        deltas = [(mx - bx, my - by) for (mx, my), (bx, by) in zip(master, base)]
        tuples.append(type(t)(dict(t.axes), deltas + list(t.coordinates[12:])))

    from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

    glyph.coordinates = GlyphCoordinates(base)
    glyph.recalcBounds(glyf)
    hmtx[plus] = (hmtx[plus][0], glyph.xMin)
    gvar[plus] = tuples

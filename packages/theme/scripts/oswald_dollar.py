"""Oswald Tabular's dollar sign, for oswald-tabular.py.

Oswald draws the dollar as one contour: an S with a narrow stub above and below.
This adds two bars over it, BAR_STUBS times as wide as Oswald's stubs. Up to BAR_FULL they
meet in the middle as one stroke running the S's full height; from BAR_GONE each
has drawn back into its stub, widened to STUB_STROKE times the S's stroke, reaching STUB_DEPTH into the S so the join stays
under ink. A heavier S's counters are too small to take a bar.
"""

from fontTools.ttLib import TTFont

BAR_FULL, BAR_GONE = 400, 500
# A heavy stub's width, as a share of the S's top arc measured through the top stub.
STUB_STROKE = 1.0
# The full bar's width, as a multiple of Oswald's top stub; None makes it as thick as a heavy stub's rule above.
BAR_STUBS = 2.0
STUB_DEPTH = 40
# How far each half bar runs past the middle, so the two overlap rather than meet.
OVERLAP = 0.05


def _stubs(pts: list, n: int) -> tuple[list[int], list[int]]:
    """The S's two-point stub ends, top and bottom, each left to right."""
    top, bottom = max(y for _, y in pts[:n]), min(y for _, y in pts[:n])
    ends = lambda y: sorted((i for i in range(n) if pts[i][1] == y), key=lambda i: pts[i][0])
    up, down = ends(top), ends(bottom)
    if len(up) != 2 or len(down) != 2:
        raise SystemExit("dollar no longer ends in a two-point stub at top and bottom")
    return up, down


def _top_arc(font: TTFont, name: str, weight: float) -> float:
    """The S's top arc, measured down through the top stub's center at `weight`."""
    from fontTools.varLib.instancer import instantiateVariableFont

    shape = instantiateVariableFont(font, {"wght": weight})
    pts = list(shape["glyf"][name].coordinates)
    up, _ = _stubs(pts, len(pts))
    (lx, ly), (rx, _) = pts[up[0]], pts[up[1]]
    base_y = max(y for x, y in pts if x == lx and y < ly)
    return STUB_STROKE * _arc_through(shape.getGlyphSet(), name, (lx + rx) / 2, base_y)


def dollar_through(font: TTFont) -> None:
    """Add the two half bars, each running from its stub's center line to just past
    the middle of the line joining the stubs, BAR_STUBS times the top stub's width
    (or the S's stroke) at the lightest and the default weight; past the default the stroke is left to
    `dollar_heavy`. Corners take the stubs' interpolated deltas, so the bar follows
    both stubs at every weight."""
    from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates

    name = font.getBestCmap()[ord("$")]
    glyf, gvar = font["glyf"], font["gvar"].variations
    glyph = glyf[name]
    if glyph.numberOfContours != 1:
        raise SystemExit("dollar is no longer one contour")
    axis = next(a for a in font["fvar"].axes if a.axisTag == "wght")
    light = next(t for t in gvar[name] if t.axes["wght"][1] == -1.0)
    pts = list(glyph.coordinates)
    n = len(pts)
    up, down = _stubs(pts, n)
    if BAR_STUBS is None:
        stroke = _top_arc(font, name, axis.defaultValue)
        widths = {None: stroke, id(light): _top_arc(font, name, axis.minValue) - stroke}
    else:
        stub = lambda xy: BAR_STUBS * (xy[up[1]][0] - xy[up[0]][0])
        stroke = stub(pts)
        widths = {None: stroke, id(light): stub(light.coordinates)}
    lerp = lambda a, b, f: (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
    # Each corner as (left or right side, share of the way from top stub to bottom).
    corners = [(0, 0.5 + OVERLAP), (0, 0.0), (1, 0.0), (1, 0.5 + OVERLAP),
               (0, 1.0), (0, 0.5 - OVERLAP), (1, 0.5 - OVERLAP), (1, 1.0)]

    def at(xy, side, f, width):
        # On the stubs' center line, then half the bar's width to its side: linear in
        # the points, so the same expression gives a corner's position and its deltas.
        left, right = lerp(xy[up[0]], xy[down[0]], f), lerp(xy[up[1]], xy[down[1]], f)
        return ((left[0] + right[0]) / 2 + (width / 2 if side else -width / 2), (left[1] + right[1]) / 2)

    # Clockwise, as the S runs: up the left side, across the top, down the right.
    glyph.coordinates = GlyphCoordinates(pts + [tuple(round(v) for v in at(pts, s, f, stroke)) for s, f in corners])
    glyph.endPtsOfContours = [n - 1, n + 3, n + 7]
    glyph.numberOfContours = 3
    glyph.flags = bytearray(glyph.flags) + bytearray([1] * 8)
    glyph.recalcBounds(glyf)
    gvar[name] = [
        type(t)(dict(t.axes), t.coordinates[:n] + [at(t.coordinates, s, f, widths.get(id(t), 0)) for s, f in corners] + t.coordinates[n:])
        for t in gvar[name]
    ]


def _arc_through(glyph_set, name: str, x: float, from_y: float) -> float:
    """How thick the S's ink is straight down from `from_y` at `x`: the run of ink
    the stub joins, its top arc's or its bottom arc's, measured from the stub's base."""
    from fontTools.pens.basePen import BasePen

    class Flat(BasePen):
        def __init__(self, gs):
            super().__init__(gs)
            self.polys, self.cur = [], []

        def _moveTo(self, p):
            self.cur = [p]

        def _lineTo(self, p):
            self.cur.append(p)

        def _qCurveToOne(self, p1, p2):
            p0 = self.cur[-1]
            for i in range(1, 17):
                t = i / 16
                self.cur.append(tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2)))

        def _closePath(self):
            self.polys.append(self.cur)
            self.cur = []

    pen = Flat(glyph_set)
    glyph_set[name].draw(pen)
    ys = sorted(
        a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0])
        for poly in pen.polys[:1]
        for a, b in zip(poly, poly[1:] + poly[:1])
        if (a[0] - x) * (b[0] - x) < 0
    )
    # The crossing nearest the stub's base on the S's far side of it is where the arc ends.
    inside = [y for y in ys if y < from_y] if from_y > 0 else [y for y in ys if y > from_y]
    return abs(from_y - (max(inside) if from_y > 0 else min(inside)))


def dollar_heavy(font: TTFont) -> None:
    """Draw each half bar back into its stub between BAR_FULL and BAR_GONE, and widen
    it to STUB_STROKE times the arc it joins. Two tents over `wght` (one rising
    from BAR_FULL to BAR_GONE and falling to the maximum, one rising from BAR_GONE
    to the maximum) carry each corner from where the bar would be to where the stub
    should be; both ends are linear past the default, so the tents land exactly at
    every weight from BAR_GONE up. Runs after `tabulate`, on the final outline."""
    from fontTools.ttLib.tables.TupleVariation import TupleVariation
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.varLib.models import normalizeValue, piecewiseLinearMap

    axis = next(a for a in font["fvar"].axes if a.axisTag == "wght")
    segments = font["avar"].segments.get("wght", {}) if "avar" in font else {}
    # Through avar too: Oswald's weights are not evenly spaced along the axis.
    norm = lambda w: piecewiseLinearMap(normalizeValue(w, (axis.minValue, axis.defaultValue, axis.maxValue)), segments)
    full, gone = norm(BAR_FULL), norm(BAR_GONE)
    if not 0 <= full < gone < 1:
        raise SystemExit("BAR_FULL and BAR_GONE must sit from the default weight up, below the maximum")

    name = font.getBestCmap()[ord("$")]
    glyph = font["glyf"][name]
    gvar = font["gvar"].variations[name]
    pts = list(glyph.coordinates)
    n = glyph.endPtsOfContours[0] + 1
    up, down = _stubs(pts, n)
    bold = next(t for t in gvar if t.axes["wght"][1] == 1.0)
    at = lambda i, t: (pts[i][0] + t * bold.coordinates[i][0], pts[i][1] + t * bold.coordinates[i][1])
    # Each stub's base: the S's points straight below the top stub's corners, above the bottom's.
    base = lambda i, sign: min(
        (j for j in range(n) if pts[j][0] == pts[i][0] and sign * (pts[j][1] - pts[i][1]) > 0),
        key=lambda j: abs(pts[j][1] - pts[i][1]),
    )

    def wanted(t: float, weight: int) -> list[tuple[float, float]]:
        shape = instantiateVariableFont(font, {"wght": weight})
        corners = []
        for ends, sign in ((up, -1), (down, 1)):
            (lx, ty), (rx, _) = at(ends[0], t), at(ends[1], t)
            base_y = at(base(ends[0], sign), t)[1]
            cx = (lx + rx) / 2
            arc = _arc_through(shape.getGlyphSet(), name, cx, base_y)
            half = max(rx - lx, STUB_STROKE * arc) / 2
            inner = base_y + sign * STUB_DEPTH
            box = [(cx - half, inner), (cx - half, ty), (cx + half, ty), (cx + half, inner)]
            # The lower bar runs bottom-left, top-left, top-right, bottom-right too.
            corners += box if sign < 0 else [box[1], box[0], box[3], box[2]]
        return corners

    def tent(axes: tuple, t: float, weight: int) -> TupleVariation:
        deltas = [(0, 0)] * len(bold.coordinates)
        for k, (x, y) in enumerate(wanted(t, weight)):
            px, py = at(n + k, t)
            deltas[n + k] = (round(x - px), round(y - py))
        return TupleVariation({"wght": axes}, deltas)

    heavy = [tent((full, gone, 1.0), gone, BAR_GONE), tent((gone, 1.0, 1.0), 1.0, int(axis.maxValue))]
    gvar.extend(heavy)

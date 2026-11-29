"""Outline measurements shared by the Oswald Tabular build scripts."""

from fontTools.pens.basePen import BasePen


class _Flat(BasePen):
    """A glyph's contours as polygons, each quadratic curve cut into 16 segments."""

    def __init__(self, glyph_set):
        super().__init__(glyph_set)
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


def polygons_of(glyph_set, name: str) -> list[list[tuple[float, float]]]:
    """`name`'s contours in `glyph_set`, flattened to polygons."""
    pen = _Flat(glyph_set)
    glyph_set[name].draw(pen)
    return pen.polys


def crossings_at(polygon, x: float) -> list[float]:
    """Where a vertical line at `x` crosses `polygon`, as heights, lowest first."""
    return sorted(
        a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0])
        for a, b in zip(polygon, polygon[1:] + polygon[:1])
        if (a[0] - x) * (b[0] - x) < 0
    )


def right_edge_in(glyph_set, name: str, low: float, high: float) -> float | None:
    """How far right `name`'s ink reaches between heights `low` and `high`, from
    its points there (dense enough once flattened); None when no point falls in."""
    xs = [x for poly in polygons_of(glyph_set, name) for x, y in poly if low <= y <= high]
    return max(xs) if xs else None

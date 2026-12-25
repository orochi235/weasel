import { describe, expect, it } from 'vitest';
import { PathBuilder, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { cornerOf, nearestStrokeEdge } from './strokeEdge';

const LINE = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
const stroke: Stroke = { paint: { color: '#000' }, width: 4 };

describe('nearestStrokeEdge', () => {
  it('finds the edge on the side of the path a point is on', () => {
    const below = nearestStrokeEdge(LINE, stroke, 30, 3)!;
    expect(below.side).toBe('right');
    expect(below.x).toBeCloseTo(30, 6);
    expect(below.y).toBeCloseTo(0, 6);
    expect(below.ny).toBeCloseTo(1, 6);
    expect(below.right).toBeCloseTo(2, 6);
    expect(below.gap).toBeCloseTo(1, 6);
    const above = nearestStrokeEdge(LINE, stroke, 30, -1.5)!;
    expect(above.side).toBe('left');
    expect(above.ny).toBeCloseTo(-1, 6);
    expect(above.gap).toBeCloseTo(-0.5, 6);
  });

  it('reads each side of a pair, interpolated, with the nib applied', () => {
    const sided: Stroke = { ...stroke, vertexWidths: [{ left: 2, right: 10 }, { left: 2, right: 2 }] };
    const mid = nearestStrokeEdge(LINE, sided, 50, 9)!;
    expect(mid.right).toBeCloseTo(6, 5);
    expect(mid.left).toBeCloseTo(2, 5);
    expect(nearestStrokeEdge(LINE, sided, 50, -9)!.side).toBe('left');
    const nib = nearestStrokeEdge(LINE, { ...sided, nib: { angle: 0, ratio: 0.5 } }, 50, 9)!;
    expect(nib.right).toBeCloseTo(3, 5);
    expect(nib.factor).toBeCloseTo(0.5, 5);
  });

  it('measures a point past a round-capped end by its straight distance', () => {
    const far = nearestStrokeEdge(LINE, { ...stroke, cap: 'round' }, 300, 1)!;
    expect(far.gap).toBeCloseTo(Math.hypot(200, 1) - 2, 6);
  });

  it('measures a point past a butt-capped end to the end of the nearer edge', () => {
    const wide: Stroke = { ...stroke, width: 40 };
    expect(nearestStrokeEdge(LINE, wide, 120, 0)!.gap).toBeCloseTo(Math.hypot(20, 20), 6);
    expect(nearestStrokeEdge(LINE, wide, -3, 24)!.gap).toBeCloseTo(5, 6);
  });

  it('measures a point beside a square cap to the edge it carries past the end', () => {
    const wide: Stroke = { ...stroke, width: 40, cap: 'square' };
    expect(nearestStrokeEdge(LINE, wide, 110, 24)!.gap).toBeCloseTo(4, 6);
    expect(nearestStrokeEdge(LINE, wide, 123, 24)!.gap).toBeCloseTo(5, 6);
  });

  it('caps an open end at its first and last spans of any length, however many times its end vertex repeats', () => {
    const wide: Stroke = { ...stroke, width: 10 };
    const starts = new PathBuilder().moveTo(0, 0).lineTo(0, 0).lineTo(20, 0).build();
    const ends = new PathBuilder().moveTo(0, 0).lineTo(20, 0).lineTo(20, 0).lineTo(20, 0).build();
    for (const [path, x] of [[starts, -3], [ends, 23]] as const) {
      expect(nearestStrokeEdge(path, { ...wide, cap: 'butt' }, x, 0)!.gap).toBeCloseTo(Math.hypot(3, 5), 6);
      expect(nearestStrokeEdge(path, { ...wide, cap: 'square' }, x, 0)!.gap).toBeCloseTo(-5, 6);
      expect(nearestStrokeEdge(path, { ...wide, cap: 'round' }, x < 0 ? x - 4 : x + 4, 0)!.gap).toBeCloseTo(2, 6);
    }
  });

  it('takes the side a point is on beside a corner and in the wedge outside it', () => {
    const corner = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).build();
    const wide: Stroke = { ...stroke, width: 20 };
    // Just inside the outer edge, nearer it than the inner edge the corner's other side carries.
    for (const [x, y] of [[98, -9.6], [109.6, 2], [106, -6]]) expect(nearestStrokeEdge(corner, wide, x, y)!.side).toBe('left');
    expect(nearestStrokeEdge(corner, wide, 88, 9.6)!.side).toBe('right');
    // Ahead of a near-reversal's tip, on the first side's right but still outside the turn.
    const hairpin = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(0, 10).build();
    expect(nearestStrokeEdge(hairpin, wide, 108, 0.2)!.side).toBe('left');
  });

  it('names the point of the outline it measured to, on a cap past an open end', () => {
    const at = (cap: Stroke['cap'], x: number, y: number, more: Partial<Stroke> = {}) => {
      const hit = nearestStrokeEdge(LINE, { ...stroke, width: 40, cap, ...more }, x, y)!;
      expect(Math.hypot(x - hit.outline.x, y - hit.outline.y)).toBeCloseTo(Math.abs(hit.gap), 6);
      return [hit.outline.x, hit.outline.y].map((v) => Math.round(v * 1e4) / 1e4);
    };
    expect(at('butt', 30, 23)).toEqual([30, 20]);
    expect(at('round', 125, 0)).toEqual([120, 0]);
    expect(at('round', -15, 20)).toEqual([-12, 16]);
    expect(at('butt', 120, 1)).toEqual([100, 20]);
    expect(at('square', 110, 24)).toEqual([110, 20]);
    expect(at('square', -30, -24)).toEqual([-20, -20]);
    // A cap between unlike edges is centered between them: here about (100, 4), 6 around.
    expect(at('round', 110, 4, { vertexWidths: [NaN, { left: 2, right: 10 }] })).toEqual([106, 4]);
  });

  it('measures past a round cap between unlike edges from the middle of the two, naming the side of it a point is on', () => {
    const sided: Stroke = { ...stroke, cap: 'round', vertexWidths: [{ left: 2, right: 8 }, { left: 2, right: 8 }] };
    // The caps are 5 around (0, 3) and (100, 3).
    for (const x of [-7, 107]) {
      expect(nearestStrokeEdge(LINE, sided, x, 3)!.gap).toBeCloseTo(2, 6);
      const above = nearestStrokeEdge(LINE, sided, x, 1)!;
      expect(above.side).toBe('left');
      expect(above.gap).toBeCloseTo(Math.hypot(7, 2) - 5, 6);
      expect(nearestStrokeEdge(LINE, sided, x, 5)!.side).toBe('right');
    }
  });

  describe('an aligned stroke', () => {
    // Clockwise on screen (y down): the right of each edge is inside.
    const SQUARE = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
    const RECT = { kind: 'rect' as const, x: 0, y: 0, width: 100, height: 100 };

    it('measures an inner stroke to the edge it draws inside the fill', () => {
      for (const path of [SQUARE, RECT]) {
        const hit = nearestStrokeEdge(path, { ...stroke, align: 'inner' }, 50, 3)!;
        expect(hit.side).toBe('right');
        expect(hit.ny).toBeCloseTo(1, 6);
        expect(hit.right).toBeCloseTo(4, 6);
        expect(hit.left).toBe(0);
        expect(hit.gap).toBeCloseTo(-1, 6);
        expect(hit.factor).toBeCloseTo(2, 6);
      }
    });

    it('measures a point outside an inner stroke across the ink', () => {
      const hit = nearestStrokeEdge(SQUARE, { ...stroke, align: 'inner' }, 50, -1)!;
      expect(hit.side).toBe('right');
      expect(hit.gap).toBeCloseTo(5, 6);
      expect(hit.outline.x).toBeCloseTo(50, 6);
      expect(hit.outline.y).toBeCloseTo(4, 6);
    });

    it('measures an outer stroke to the edge it draws outside the fill', () => {
      const hit = nearestStrokeEdge(SQUARE, { ...stroke, align: 'outer' }, 50, -3)!;
      expect(hit.side).toBe('left');
      expect(hit.ny).toBeCloseTo(-1, 6);
      expect(hit.left).toBeCloseTo(4, 6);
      expect(hit.right).toBe(0);
      expect(hit.gap).toBeCloseTo(-1, 6);
    });
  });

  it('takes the nearer edge of the two, not the edge on the side of the path a point is on', () => {
    const sided: Stroke = { ...stroke, vertexWidths: [{ left: 1, right: 9 }, { left: 1, right: 9 }] };
    const hit = nearestStrokeEdge(LINE, sided, 50, 0.5)!;
    expect(hit.side).toBe('left');
    expect(hit.gap).toBeCloseTo(-1.5, 6);
    expect(hit.outline.y).toBeCloseTo(-1, 6);
  });

  describe('an aligned stroke, inked side by side where the point is', () => {
    const inner: Stroke = { ...stroke, align: 'inner' };

    it('inks the side of a self-crossing contour\'s segment its fill lies on, on each side of the crossing', () => {
      const bowTie = new PathBuilder().moveTo(0, 0).lineTo(100, 100).lineTo(0, 100).lineTo(100, 0).close().build();
      // Before the crossing the fill is above the first diagonal (y < x), after it below.
      const before = nearestStrokeEdge(bowTie, inner, 25, 23)!;
      expect(before.side).toBe('left');
      expect(before.gap).toBeCloseTo(Math.SQRT2 - 4, 6);
      const after = nearestStrokeEdge(bowTie, inner, 75, 77)!;
      expect(after.side).toBe('right');
      expect(after.gap).toBeCloseTo(Math.SQRT2 - 4, 6);
      // Beside the bare side after the crossing, measured across the ink.
      expect(nearestStrokeEdge(bowTie, inner, 75, 73)!.gap).toBeCloseTo(Math.SQRT2 + 4, 6);
    });

    it('inks both sides of an edge buried in an overlap, and neither for an outer stroke', () => {
      const rect = (x0: number, x1: number) => [[x0, 0], [x1, 0], [x1, 100], [x0, 100]] as const;
      const b = new PathBuilder();
      for (const pts of [rect(0, 60), rect(40, 100)]) {
        b.moveTo(pts[0][0], pts[0][1]);
        for (const [px, py] of pts.slice(1)) b.lineTo(px, py);
        b.close();
      }
      const overlap = b.build();
      for (const [x, side] of [[58, 'right'], [62, 'left']] as const) {
        const hit = nearestStrokeEdge(overlap, inner, x, 50)!;
        expect(hit.x).toBeCloseTo(60, 6);
        expect(hit.side).toBe(side);
        expect(hit.left).toBeCloseTo(4, 6);
        expect(hit.right).toBeCloseTo(4, 6);
        expect(hit.gap).toBeCloseTo(-2, 6);
      }
      // Buried, the edges at x 40 and 60 ink nothing outside the fill: the nearest edge is on its outline.
      const outer = nearestStrokeEdge(overlap, { ...stroke, align: 'outer' }, 62, 50)!;
      expect(outer.x === 0 || outer.x === 100 || outer.y === 0 || outer.y === 100).toBe(true);
    });

    it('reads the side on the flattening it draws, however coarsely a curve is flattened, either way round', () => {
      const k = 50 * 0.5523;
      const circle = (cw: boolean) => {
        const pts = [[50, 0], [0, 50], [-50, 0], [0, -50]];
        const order = cw ? pts : [pts[0], pts[3], pts[2], pts[1]];
        const b = new PathBuilder().moveTo(50, 0);
        for (let q = 0; q < 4; q++) {
          const [ax, ay] = order[q], [bx, by] = order[(q + 1) % 4];
          // Tangents at each end run along the circle, a quarter turn from the radius.
          const t = cw ? 1 : -1;
          b.curveTo(ax - (ay / 50) * k * t, ay + (ax / 50) * k * t, bx + (by / 50) * k * t, by - (bx / 50) * k * t, bx, by);
        }
        return b.close().build();
      };
      const qx = 55 * Math.SQRT1_2, qy = -55 * Math.SQRT1_2;
      for (const cw of [true, false]) {
        const hit = nearestStrokeEdge(circle(cw), { ...stroke, align: 'outer' }, qx, qy, { flattenTolerance: 5 })!;
        // Outward, toward the point: the bare side is the circle's inside.
        expect(hit.nx * qx + hit.ny * qy).toBeGreaterThan(0);
        expect(hit.gap).toBeLessThan(7);
      }
    });
  });

  describe('an aligned stroke wider than its fill leaves room for', () => {
    it('ends an inner stroke\'s edge at the far side of a thin shape', () => {
      const thin = { kind: 'rect' as const, x: 0, y: 0, width: 100, height: 8 };
      const inner: Stroke = { ...stroke, width: 12, align: 'inner' };
      // Nearer the bottom, whose ink reaches the top 8 away rather than 12.
      const hit = nearestStrokeEdge(thin, inner, 50, 2)!;
      expect(hit.y).toBeCloseTo(8, 6);
      expect(Math.max(hit.left, hit.right)).toBeCloseTo(8, 6);
      expect(hit.outline.y).toBeCloseTo(0, 6);
      expect(hit.gap).toBeCloseTo(-2, 6);
      // Just outside the top, the nearest drawn edge is the bottom's ink, which the fill ends there.
      const outside = nearestStrokeEdge(thin, inner, 50, -1)!;
      expect(outside.y).toBeCloseTo(8, 6);
      expect(outside.outline.y).toBeCloseTo(0, 6);
      expect(outside.gap).toBeCloseTo(1, 6);
    });

    it('ends an outer stroke\'s edge at the far wall of a narrow notch', () => {
      const notched = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(52, 100).lineTo(52, 20)
        .lineTo(48, 20).lineTo(48, 100).lineTo(0, 100).close().build();
      const hit = nearestStrokeEdge(notched, { ...stroke, width: 6, align: 'outer' }, 49.5, 60)!;
      expect(hit.x).toBeCloseTo(52, 6);
      expect(hit.outline.x).toBeCloseTo(48, 6);
      expect(hit.gap).toBeCloseTo(-1.5, 6);
    });
  });

  it('finds no edge in a gap between dashes, and caps each dash\'s ends', () => {
    const dashed: Stroke = { ...stroke, dash: [10, 10] };
    // The gap from 10 to 20 is bare: the nearest edges are the corners of the dashes either side.
    for (const more of [{}, { trim: { start: 0.05 } }] as const) {
      const hit = nearestStrokeEdge(LINE, { ...dashed, ...more }, 15, 1)!;
      expect(hit.gap).toBeCloseTo(Math.hypot(5, 1), 6);
      expect([10, 20]).toContain(Math.round(hit.outline.x));
    }
    expect(nearestStrokeEdge(LINE, { ...dashed, cap: 'round' }, 13, 0)!.gap).toBeCloseTo(1, 6);
    expect(nearestStrokeEdge(LINE, { ...dashed, dashOffset: 10 }, 15, 1)!.gap).toBeCloseTo(-1, 6);
  });

  it('answers null for a stroke of no width, which draws nothing whatever its per-vertex widths', () => {
    expect(nearestStrokeEdge(LINE, { ...stroke, width: 0, vertexWidths: [4, 4] }, 30, 3)).toBeNull();
    expect(nearestStrokeEdge(LINE, { ...stroke, width: { px: 0 }, vertexWidths: [4, 4] }, 30, 3)).toBeNull();
  });

  it('answers null for a path with no segments', () => {
    expect(nearestStrokeEdge(new PathBuilder().moveTo(5, 5).build(), stroke, 5, 5)).toBeNull();
  });
});

describe('nearestStrokeEdge on a path with cut corners', () => {
  it('reads each anchor\'s width where the ribbon does, past a rounded corner', () => {
    const square = {
      ...new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build(),
      corners: [null, { shape: 'round', radius: 20 }, null, null],
    } as Path;
    const widths: Stroke = { ...stroke, vertexWidths: [2, 2, 10, 10] };
    // Halfway down the bottom edge, from anchor 2 to anchor 3: both 10 wide.
    const hit = nearestStrokeEdge(square, widths, 50, 110)!;
    expect(hit.y).toBeCloseTo(100, 6);
    expect(hit.right + hit.left).toBeCloseTo(10, 5);
  });

  it('says which anchors the hit lies between, and how far along the drawn stretch', () => {
    const square = {
      ...new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build(),
      corners: [null, { shape: 'round', radius: 20 }, null, null],
    } as Path;
    const at = (path: Path, x: number, y: number, more: Partial<Stroke> = {}) => {
      const { from, to, t } = nearestStrokeEdge(path, { ...stroke, ...more }, x, y)!.segment;
      return [from, to, Math.round(t * 1e4) / 1e4];
    };
    // The top edge is drawn from 0 to 80, and the right one from 20 to 100.
    expect(at(square, 40, -3)).toEqual([0, 1, 0.5]);
    expect(at(square, 103, 40)).toEqual([1, 2, 0.25]);
    expect(at(square, -3, 75)).toEqual([3, 0, 0.25]);
    expect(at(square, 97, 3).slice(0, 2)).toEqual([1, 1]);
    expect(at(square, -3, 75, { trim: { start: 0.1, end: 0.99 } }).slice(0, 2)).toEqual([3, 0]);
    // A curve that closes its subpath ends at an anchor of its own number.
    const leaf = new PathBuilder().moveTo(0, 0).curveTo(30, -20, 70, -20, 100, 0).curveTo(70, 20, 30, 20, 0, 0).close().build();
    expect(at(leaf, 50, -18)).toEqual([0, 1, 0.5]);
    expect(at(leaf, 50, 18)).toEqual([1, 2, 0.5]);
    expect(at(leaf, 50, 18, { nib: { angle: 0, ratio: 0.5 }, vertexWidths: [4, 8, 6] })).toEqual([1, 2, 0.5]);
    expect(at(LINE, 75, 1, { trim: { start: 0.5 } })).toEqual([0, 1, 0.75]);
  });

  it('finds no edge where a trim leaves the line undrawn', () => {
    const trimmed: Stroke = { ...stroke, trim: { start: 0.5 } };
    const hit = nearestStrokeEdge(LINE, trimmed, 20, 1)!;
    expect(hit.x).toBeCloseTo(50, 6);
    expect(hit.gap).toBeCloseTo(Math.hypot(30, 1), 6);
    expect(nearestStrokeEdge(LINE, { ...stroke, trim: { start: 0.6, end: 0.4 } }, 50, 1)).toBeNull();
  });
});

describe('cornerOf', () => {
  it('reads a polyline without anchor arrays as each point its own anchor', () => {
    // Points 1 and 2 both came from source anchor 7: the segment between them is that corner's cut.
    const sources = Uint32Array.from([3, 7, 7, 9]);
    const pl = { points: new Float32Array([0, 0, 10, 0, 12, 2, 12, 12]), closed: false };
    expect(cornerOf(pl as never, sources, 1, 2)).toBe(7);
    expect(cornerOf(pl as never, sources, 0, 1)).toBeUndefined();
  });
});

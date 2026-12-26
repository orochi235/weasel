import { describe, it, expect } from 'vitest';
import {
  PATH_L, PATH_M, PATH_Z, boundsOfPath, pathContainsPoint, pathSignedArea, PathBuilder, resolveCorners, withCorner,
  type Path, type PolygonPath,
} from '@weasel-js/geom';
import { registerMarker } from './strokeMarkers';
import { strokeToPath } from './strokeToPath';

const line = (x0: number, y0: number, x1: number, y1: number) =>
  new PathBuilder().moveTo(x0, y0).lineTo(x1, y1).build();
const SQUARE: Path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();
const area = (p: Path): number => Math.abs(pathSignedArea(p));
const PAINT = { color: '#000' };

describe('strokeToPath', () => {
  it('outlines a butt-capped line as its rectangle', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 10 });
    expect(boundsOfPath(out)).toMatchObject({ x: 0, y: -5, width: 100, height: 10 });
    expect(area(out)).toBeCloseTo(1000, 3);
  });

  it('outlines a stroke drawn in a stretched frame as that frame stretches it', () => {
    // A 10-unit square drawn four times as wide: the stroke is 8 thick on its
    // upright sides and 2 on the level ones.
    const drawn: Path = new PathBuilder().moveTo(0, 0).lineTo(40, 0).lineTo(40, 10).lineTo(0, 10).close().build();
    const out = strokeToPath(drawn, { paint: PAINT, width: 2 }, { frame: [4, 0, 0, 1, 0, 0] });
    const b = boundsOfPath(out);
    expect(b.x).toBeCloseTo(-4);
    expect(b.y).toBeCloseTo(-1);
    expect(b.width).toBeCloseTo(48);
    expect(b.height).toBeCloseTo(12);
    expect(pathContainsPoint(out, 3, 5)).toBe(true);
    expect(pathContainsPoint(out, 5, 5)).toBe(false);
    expect(pathContainsPoint(out, 20, 0.9)).toBe(true);
    expect(pathContainsPoint(out, 20, 1.5)).toBe(false);
  });

  it('holds a { px } width on screen under a view that scales each axis apart', () => {
    // Two pixels wide at 4 by 1: half a world unit across x, two across y.
    const screen = { frame: [1 / 4, 0, 0, 1, 0, 0] as const };
    const out = strokeToPath(line(0, 0, 0, 100), { paint: PAINT, width: { px: 2 } }, screen);
    expect(boundsOfPath(out).width).toBeCloseTo(0.5);
    const level = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: { px: 2 } }, screen);
    expect(boundsOfPath(level).height).toBeCloseTo(2);
  });

  it('flattens curves in a scaled frame to the tolerance in the path\'s units', () => {
    const k = 0.5523 * 100;
    const circle = new PathBuilder().moveTo(100, 0).curveTo(100, k, k, 100, 0, 100).curveTo(-k, 100, -100, k, -100, 0)
      .curveTo(-100, -k, -k, -100, 0, -100).curveTo(k, -100, 100, -k, 100, 0).close().build();
    const framed = strokeToPath(
      circle, { paint: PAINT, width: 0.2 }, { frame: [10, 0, 0, 10, 0, 0], flattenTolerance: 0.25 },
    );
    const plain = strokeToPath(circle, { paint: PAINT, width: 2 }, { flattenTolerance: 0.25 });
    expect(framed.coords.length).toBe(plain.coords.length);
  });

  it('answers an empty path for a frame that flattens everything', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 10 }, { frame: [0, 0, 0, 0, 0, 0] });
    expect(out.commands.length).toBe(0);
  });

  it('carries the cap', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 10, cap: 'square' });
    expect(boundsOfPath(out)).toMatchObject({ x: -5, width: 110 });
  });

  it('outlines a closed path as a ring with a hole', () => {
    const out = strokeToPath(SQUARE, { paint: PAINT, width: 10 });
    expect(area(out)).toBeCloseTo(110 * 110 - 90 * 90, 2);
    expect(pathContainsPoint(out, 0, 50)).toBe(true);
    expect(pathContainsPoint(out, 50, 50)).toBe(false);
  });

  it('counts a crossing once', () => {
    const cross = new PathBuilder().moveTo(0, 50).lineTo(100, 50).moveTo(50, 0).lineTo(50, 100).build();
    expect(area(strokeToPath(cross, { paint: PAINT, width: 10 }))).toBeCloseTo(1900, 2);
  });

  it('keeps an inner stroke inside the path and an outer one outside it', () => {
    const inner = strokeToPath(SQUARE, { paint: PAINT, width: 10, align: 'inner' });
    expect(boundsOfPath(inner)).toMatchObject({ x: 0, y: 0, width: 100, height: 100 });
    expect(area(inner)).toBeCloseTo(100 * 100 - 80 * 80, 2);
    const outer = strokeToPath(SQUARE, { paint: PAINT, width: 10, align: 'outer' });
    expect(area(outer)).toBeCloseTo(120 * 120 - 100 * 100, 2);
    expect(pathContainsPoint(outer, 5, 50)).toBe(false);
  });

  it('breaks a dashed stroke into its dashes', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 10, dash: [20, 20] });
    expect(area(out)).toBeCloseTo(3 * 200, 2);
    expect(pathContainsPoint(out, 30, 0)).toBe(false);
  });

  it('reads a screen width at the scale it is given', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: { px: 10 } }, { scale: 2 });
    expect(boundsOfPath(out)).toMatchObject({ y: -2.5, height: 5 });
  });

  it('keeps an inner or outer stroke on its side of a rect drawn with a negative width or height', () => {
    const flipped = { kind: 'rect' as const, x: 10, y: 10, width: -10, height: -10 };
    const outer = strokeToPath(flipped, { paint: PAINT, width: 2, align: 'outer' });
    expect(boundsOfPath(outer)).toMatchObject({ x: -2, y: -2, width: 14, height: 14 });
    const inner = strokeToPath(flipped, { paint: PAINT, width: 2, align: 'inner' });
    expect(boundsOfPath(inner)).toMatchObject({ x: 0, y: 0, width: 10, height: 10 });
  });

  it('fills a rect with an inner stroke at least as wide as its narrower side, as it does the same polygon', () => {
    const rect = { kind: 'rect' as const, x: 0, y: 0, width: 10, height: 20 };
    const polygon = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 20).lineTo(0, 20).close().build();
    for (const width of [10, 16, 30]) {
      const inner = strokeToPath(rect, { paint: PAINT, width, align: 'inner' });
      expect(boundsOfPath(inner)).toMatchObject({ x: 0, y: 0, width: 10, height: 20 });
      expect(area(inner)).toBeCloseTo(area(strokeToPath(polygon, { paint: PAINT, width, align: 'inner' })), 3);
      expect(area(inner)).toBeCloseTo(200, 3);
    }
  });

  it('reads the dashes of a screen-width stroke as screen pixels at the scale it is given', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: { px: 2 }, dash: [10, 10] }, { scale: 2 });
    expect(pathContainsPoint(out, 2, 0)).toBe(true);
    expect(pathContainsPoint(out, 7, 0)).toBe(false);
    expect(pathContainsPoint(out, 12, 0)).toBe(true);
  });

  it('reads a screen marker size at the scale it is given, for the head and the line it stops', () => {
    const stroke = { paint: PAINT, width: 1, markerEnd: { key: 'arrow', size: { px: 4 } } };
    const out = strokeToPath(line(0, 0, 100, 0), stroke, { scale: 2 });
    // 2 world units per marker unit: the arrow reaches 3 to either side.
    expect(boundsOfPath(out)).toMatchObject({ y: -3, height: 6 });
    expect(pathContainsPoint(out, 50, 0)).toBe(true);
  });

  it('includes a marker head, and stops the line under it', () => {
    const plain = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 4 });
    const headed = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 4, markerEnd: 'diamond-hollow' });
    expect(boundsOfPath(headed).height).toBeGreaterThan(boundsOfPath(plain).height);
    expect(pathContainsPoint(headed, 50, 0)).toBe(true);
    expect(pathContainsPoint(headed, 92, 0)).toBe(false);
  });

  it('holds only the head parts painted in the line\'s paint when asked for those', () => {
    const own = registerMarker({
      id: 'test-own-fill-line-ring', inset: 2, fill: { color: '#f00' }, outline: { width: 0.5 },
      path: ({ size }) => new PathBuilder().moveTo(0, 0).lineTo(-4 * size, -2 * size).lineTo(-4 * size, 2 * size).close().build(),
    });
    try {
      const stroke = { paint: PAINT, width: 4, markerEnd: 'test-own-fill-line-ring' };
      const all = strokeToPath(line(0, 0, 100, 0), stroke);
      const lineOnly = strokeToPath(line(0, 0, 100, 0), stroke, { markers: 'line' });
      // The head's middle is its own fill, which only the full outline holds; its ring is the line's.
      expect(pathContainsPoint(all, 95, 0)).toBe(true);
      expect(pathContainsPoint(lineOnly, 95, 0)).toBe(false);
      expect(pathContainsPoint(lineOnly, 100, 0)).toBe(true);
    } finally {
      own();
    }
  });

  it('resolves round joins and caps on a curve that doubles back', () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(120, 0, -20, 80, 100, 80).lineTo(0, 0).build();
    const out = strokeToPath(loop, { paint: PAINT, width: 12, join: 'round', cap: 'round' });
    const b = boundsOfPath(out);
    expect(b.x).toBeCloseTo(-6, 1);
    expect(b.y).toBeCloseTo(-6, 1);
    expect(pathContainsPoint(out, 100, 80)).toBe(true);
  });

  it.each([['round', undefined], ['bevel', undefined], ['miter', 1], ['miter', 1.5]] as const)('draws the corners of an aligned rect with a %s join as the same rectangle drawn as a polygon', (join, miterLimit) => {
    const rect: Path = { kind: 'rect', x: 0, y: 0, width: 40, height: 30 };
    const polygon = new PathBuilder().moveTo(0, 0).lineTo(40, 0).lineTo(40, 30).lineTo(0, 30).close().build();
    for (const align of ['inner', 'outer'] as const) {
      const stroke = { paint: PAINT, width: 8, align, join, miterLimit };
      const drawn = strokeToPath(rect, stroke), want = strokeToPath(polygon, stroke);
      expect(area(drawn), align).toBeCloseTo(area(want), 3);
      for (let x = -7.95; x < 8; x += 0.5) {
        for (let y = -7.95; y < 8; y += 0.5) {
          expect(pathContainsPoint(drawn, x, y), `${align} ${x},${y}`).toBe(pathContainsPoint(want, x, y));
        }
      }
    }
    expect(pathContainsPoint(strokeToPath(rect, { paint: PAINT, width: 8, align: 'inner', join, miterLimit }), 0.1, 0.1)).toBe(true);
  });

  it('outlines a vertexWidths pair at each edge\'s own distance, aligned or not', () => {
    const sided = { paint: PAINT, width: 4, vertexWidths: [{ left: 1, right: 5 }, { left: 1, right: 5 }] };
    expect(boundsOfPath(strokeToPath(line(0, 0, 100, 0), sided))).toMatchObject({ y: -1, height: 6 });
    const outer = strokeToPath(SQUARE, { ...sided, vertexWidths: [{ left: 1, right: 5 }, { left: 1, right: 5 }, { left: 1, right: 5 }, { left: 1, right: 5 }], align: 'outer' as const });
    // The square runs clockwise on screen, so its left side is outside.
    expect(boundsOfPath(outer).x).toBeCloseTo(-2, 3);
  });

  it('outlines a long wavy curve whose ribbon overlaps itself', () => {
    // 300 humps, each rising 30 and falling back over 10: wider than the gap between
    // its own flanks, so the ribbon overlaps itself all along.
    const b = new PathBuilder().moveTo(0, 0);
    for (let i = 0; i < 300; i++) b.curveTo(i * 10 + 3, 40, i * 10 + 7, 40, i * 10 + 10, 0);
    const out = strokeToPath(b.build(), { paint: PAINT, width: 6, join: 'round' }, { flattenTolerance: 0.05 });
    const box = boundsOfPath(out);
    expect(box.x).toBeCloseTo(-3, 0);
    expect(box.width).toBeCloseTo(3006, 0);
    expect(pathContainsPoint(out, 1505, 30)).toBe(true);
    expect(pathContainsPoint(out, 1505, 40)).toBe(false);
    expect(pathContainsPoint(out, 1505, -10)).toBe(false);
    // 300 humps is the size that overran the old union's segment limit, and it takes
    // about 2.5 s alone, so a loaded worker pushes it past the default 5 s.
  }, 20_000);

  it('answers an empty path for a stroke with no width', () => {
    expect(strokeToPath(SQUARE, { paint: PAINT, width: 0 }).commands.length).toBe(0);
  });

  it('answers an empty path for an infinite width, heads included', () => {
    const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: Infinity, markerEnd: 'arrow' });
    expect(out.commands.length).toBe(0);
  });

  it('reads a null vertexWidths entry on an aligned stroke as the stroke width', () => {
    const tri = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(50, 80).close().build();
    const widths = [4, null, 6] as unknown as number[];
    const holed = strokeToPath(tri, { paint: PAINT, width: 10, align: 'inner', vertexWidths: widths });
    const filled = strokeToPath(tri, { paint: PAINT, width: 10, align: 'inner', vertexWidths: [4, 10, 6] });
    expect(area(holed)).toBeCloseTo(area(filled), 3);
  });

  it('keeps a rect\'s aligned stroke of per-vertex or nib widths on its side, flush with the edge', () => {
    const rect: Path = { kind: 'rect', x: 0, y: 0, width: 100, height: 50 };
    const widths = strokeToPath(rect, { paint: PAINT, width: 4, align: 'inner', vertexWidths: [2, 20, 2, 20] });
    expect(boundsOfPath(widths)).toMatchObject({ x: 0, y: 0, width: 100, height: 50 });
    const nib = strokeToPath(rect, { paint: PAINT, width: 4, align: 'inner', nib: { angle: 0, ratio: 0.2 } });
    expect(boundsOfPath(nib)).toMatchObject({ x: 0, y: 0, width: 100, height: 50 });
  });

  it('keeps an outline\'s own origin under the path\'s, adding the two', () => {
    const far: PolygonPath = {
      kind: 'polygon', commands: Uint8Array.of(PATH_M, PATH_L), coords: Float32Array.of(0, 0, 20000, 0),
      fillRule: 'nonzero', origin: { x: 100000, y: 0 },
    };
    const b = boundsOfPath(strokeToPath(far, { paint: PAINT, width: 10 }));
    expect(b.x).toBeCloseTo(100000, 0);
    expect(b.x + b.width).toBeCloseTo(120000, 0);
  });

  describe('a bare metric builds the ribbon in it and every head in the path\'s units', () => {
    const metric = { p: 2, q: 0, r: 0.5 };
    /** How far `out` runs along y = `y` between x = `from` and `to`. */
    const spanAt = (out: Path, y: number, from: number, to: number): number => {
      let lo = Infinity, hi = -Infinity;
      for (let x = from; x <= to; x += 0.05) {
        if (pathContainsPoint(out, x, y)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      }
      return hi - lo;
    };

    it('keeps a bar head\'s outline as thick as the head is sized', () => {
      const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 10, markerEnd: 'bar' }, { metric });
      expect(spanAt(out, 12, 80, 120)).toBeCloseTo(10, 0);
    });

    it('stops the line at a world head\'s rear bar, measured in the head\'s own space', () => {
      const stroke = { paint: PAINT, width: 10, markerEnd: 'triangle-hollow' };
      const out = strokeToPath(line(0, 0, 100, 0), stroke, { metric });
      expect(pathContainsPoint(out, 55, 0)).toBe(true);
      expect(pathContainsPoint(out, 70, 0)).toBe(false);
    });
  });

  describe('booleans read operands flattened as the renderer fills them', () => {
    const onlyLines = (out: PolygonPath) => [...out.commands].every((c) => c === PATH_M || c === PATH_L || c === PATH_Z);

    it('answers only M/L/Z for a head drawn in curves', () => {
      const off = registerMarker({
        id: 'test-curved-head', inset: 2,
        path: () => new PathBuilder().moveTo(0, 0).quadTo(-1, 2, -2, 0).quadTo(-1, -2, 0, 0).close().build(),
      });
      try {
        const out = strokeToPath(line(0, 0, 100, 0), { paint: PAINT, width: 1, markerEnd: 'test-curved-head' });
        expect(onlyLines(out)).toBe(true);
        expect(pathContainsPoint(out, 99, 0.3)).toBe(true);
      } finally {
        off();
      }
    });

    it('cuts an aligned stroke at the fill\'s chords, and answers only M/L/Z', () => {
      const arched = new PathBuilder().moveTo(0, 0).quadTo(5, -2, 10, 0).lineTo(10, 10).lineTo(0, 10).close().build();
      const out = strokeToPath(arched, { paint: PAINT, width: 0.4, align: 'inner' }, { flattenTolerance: 3 });
      expect(onlyLines(out)).toBe(true);
      expect(pathContainsPoint(out, 5, -0.2)).toBe(false);
      expect(pathContainsPoint(out, 5, 0.2)).toBe(true);
    });
  });

  describe('a frame keeps what the stroke reads on the anchors it was authored on', () => {
    const STRETCH = { frame: [4, 0, 0, 1, 0, 0] as const };
    const elbow = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).build() as PolygonPath;
    const cornered = withCorner(elbow, 1, { shape: 'round', radius: 4 });
    const curved = resolveCorners(cornered);

    it('draws a live corner as the curve it stands for, under a frame that stretches one way', () => {
      const live = strokeToPath(cornered, { paint: PAINT, width: 1 }, STRETCH);
      const drawn = strokeToPath(curved, { paint: PAINT, width: 1 }, STRETCH);
      expect(area(live)).toBeCloseTo(area(drawn), 3);
      const a = boundsOfPath(live), b = boundsOfPath(drawn);
      for (const k of ['x', 'y', 'width', 'height'] as const) expect(a[k]).toBeCloseTo(b[k], 3);
    });

    it('moves vertex widths with the cut corner', () => {
      const live = strokeToPath(cornered, { paint: PAINT, width: 1, vertexWidths: [1, 1, 6] }, STRETCH);
      const drawn = strokeToPath(curved, { paint: PAINT, width: 1, vertexWidths: [1, 1, 1, 6] }, STRETCH);
      expect(area(live)).toBeCloseTo(area(drawn), 3);
    });

    it('puts one mid head on the cut corner, not one on each end of its cut', () => {
      const out = strokeToPath(cornered, { paint: PAINT, width: 1, markerMid: 'dot' }, STRETCH);
      expect(pathContainsPoint(out, 6, -0.9)).toBe(false);
      expect(pathContainsPoint(out, 8.8, 2.2)).toBe(true);
    });

    it('trims by authored anchor on a cut corner', () => {
      const trim = { end: { anchor: 1 } };
      const out = strokeToPath(cornered, { paint: PAINT, width: 1, trim }, STRETCH);
      // Anchor 1 sits halfway round the corner's arc.
      expect(pathContainsPoint(out, 7, 0)).toBe(true);
      expect(pathContainsPoint(out, 10, 6)).toBe(false);
    });

    const square: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
    for (const [name, frame] of [
      ['x', [-1, 0, 0, 1, 0, 0]], ['y', [1, 0, 0, -1, 0, 0]], ['both', [-1, 0, 0, -1, 0, 0]],
    ] as const) {
      it(`keeps a rect's first corner first when the frame mirrors it in ${name}`, () => {
        const out = strokeToPath(square, { paint: PAINT, width: 2, vertexWidths: [20, 2, 2, 2] }, { frame });
        expect(pathContainsPoint(out, 0, -8)).toBe(true);
        expect(pathContainsPoint(out, 10, -8)).toBe(false);
        expect(pathContainsPoint(out, 10, 18)).toBe(false);
        const dashed = strokeToPath(square, { paint: PAINT, width: 2, dash: [5, 100] }, { frame });
        expect(pathContainsPoint(dashed, 2.5, 0)).toBe(true);
        expect(pathContainsPoint(dashed, 7.5, 0)).toBe(false);
      });
    }
  });
});

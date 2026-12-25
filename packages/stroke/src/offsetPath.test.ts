import { describe, expect, it } from 'vitest';
import {
  boundsOfPath, cubicPointAt, pathContainsPoint, pathToAnchors, PathBuilder, resolveCorners, withCorner, type CornerSpec, type Path,
  type PolygonPath,
} from '@weasel-js/geom';
import { pathToMultiPolygon } from '@weasel-js/geom/booleans';
import { offsetPath, type OffsetPathOptions } from './offsetPath';

const SQUARE: Path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();

/** Points along every subpath of what `p` draws: its anchors and samples between them. */
function samples(p: PolygonPath): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const sub of pathToAnchors(resolveCorners(p)).anchors) {
    for (let i = 0; i < sub.length; i++) {
      const a = sub[i]!, b = sub[(i + 1) % sub.length]!;
      for (let k = 0; k < 8; k++) out.push(cubicPointAt(a, a.outHandle ?? a, b.inHandle ?? b, b, k / 8));
    }
  }
  return out;
}

/** How far `pt` is from the outline of the region `p` draws. */
function distanceToOutline(p: Path, pt: { x: number; y: number }): number {
  let best = Infinity;
  for (const poly of pathToMultiPolygon(p, { flattenTolerance: 0.001 })) {
    for (const ring of poly) {
      for (let i = 0; i + 1 < ring.length; i++) {
        const [ax, ay] = ring[i]!, [bx, by] = ring[i + 1]!;
        const dx = bx - ax, dy = by - ay;
        const t = Math.max(0, Math.min(1, ((pt.x - ax) * dx + (pt.y - ay) * dy) / (dx * dx + dy * dy || 1)));
        best = Math.min(best, Math.hypot(pt.x - ax - t * dx, pt.y - ay - t * dy));
      }
    }
  }
  return best;
}

const bounds = (p: Path) => {
  const b = boundsOfPath(p);
  return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 100) / 100);
};

describe('offsetPath', () => {
  it('grows a square by the distance, keeping its mitered corners', () => {
    const out = offsetPath(SQUARE, 10);
    expect(bounds(out)).toEqual([-10, -10, 120, 120]);
    expect(pathToAnchors(out).anchors[0]).toHaveLength(4);
  });

  it('rounds the corners with a round join, as curves rather than a polygon', () => {
    const out = offsetPath(SQUARE, 10, { join: 'round' });
    const sub = pathToAnchors(out).anchors[0];
    // Four flats and four quarter arcs.
    expect(sub).toHaveLength(8);
    const radii: number[] = [];
    for (let i = 0; i < sub.length; i++) {
      const a = sub[i], b = sub[(i + 1) % sub.length];
      for (let k = 0; k <= 20; k++) {
        const p = cubicPointAt(a, a.outHandle ?? a, b.inHandle ?? b, b, k / 20);
        if (p.x < 0 && p.y < 0) radii.push(Math.hypot(p.x, p.y));
      }
    }
    expect(Math.min(...radii)).toBeGreaterThan(9.8);
    expect(Math.max(...radii)).toBeLessThan(10.2);
  });

  it('shrinks with a negative distance, and leaves nothing past the middle', () => {
    expect(bounds(offsetPath(SQUARE, -10))).toEqual([10, 10, 80, 80]);
    expect(offsetPath(SQUARE, -60).commands).toHaveLength(0);
  });

  it('treats an open path as the region it fills', () => {
    const open = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).build();
    const out = offsetPath(open, -5, { join: 'bevel' });
    expect(pathContainsPoint(out, 90, 20)).toBe(true);
    expect(pathContainsPoint(out, 10, 20)).toBe(false);
    expect(pathToAnchors(out as PolygonPath).closed.every(Boolean)).toBe(true);
  });

  describe('offsets the region a path fills, not each contour it authors', () => {
    const contours = (rings: readonly (readonly [number, number])[][], rule: 'nonzero' | 'evenodd' = 'nonzero') => {
      const b = new PathBuilder().setFillRule(rule);
      for (const ring of rings) {
        b.moveTo(ring[0][0], ring[0][1]);
        for (const [x, y] of ring.slice(1)) b.lineTo(x, y);
        b.close();
      }
      return b.build();
    };
    const rect = (x0: number, y0: number, x1: number, y1: number) =>
      [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as [number, number][];

    it('shrinks two overlapping contours of one winding as the one region they fill', () => {
      const out = offsetPath(contours([rect(0, 0, 60, 100), rect(40, 0, 100, 100)]), -5);
      expect(bounds(out)).toEqual([5, 5, 90, 90]);
      // No groove where either contour's inner edge runs.
      for (const x of [38, 40, 42, 50, 58, 60, 62]) expect(pathContainsPoint(out, x, 50)).toBe(true);
    });

    it('shrinks a contour that crosses itself by its fill rule', () => {
      // A five-pointed star, point up: the middle pentagon's top edge runs along y ≈ −30.9.
      const star = Array.from({ length: 5 }, (_, k) => {
        const a = ((-90 + k * 144) * Math.PI) / 180;
        return [100 * Math.cos(a), 100 * Math.sin(a)] as [number, number];
      });
      const nonzero = offsetPath(contours([star]), -2);
      for (const y of [-29, -33, 0]) expect(pathContainsPoint(nonzero, 0, y)).toBe(true);
      const evenodd = offsetPath(contours([star], 'evenodd'), -2);
      for (const y of [-29, -32, 0]) expect(pathContainsPoint(evenodd, 0, y)).toBe(false);
      expect(pathContainsPoint(evenodd, 0, -34)).toBe(true);
    });

    it('keeps a hole, grown with the shrink', () => {
      const out = offsetPath(contours([rect(0, 0, 100, 100), rect(30, 30, 70, 70).reverse()]), -5);
      expect(pathContainsPoint(out, 20, 50)).toBe(true);
      for (const x of [27, 50, 73]) expect(pathContainsPoint(out, x, 50)).toBe(false);
    });
  });

  it('answers the region itself at distance zero', () => {
    const rect = offsetPath({ kind: 'rect', x: 0, y: 0, width: 10, height: 20 }, 0);
    expect(bounds(rect)).toEqual([0, 0, 10, 20]);
  });

  describe('corner specs', () => {
    const cornered = (spec: CornerSpec) => withCorner(SQUARE as PolygonPath, 1, spec);
    const specsOf = (p: PolygonPath) => pathToAnchors(p).anchors.flat()
      .flatMap((a) => (a.corner ? [{ x: Math.round(a.x * 100) / 100, y: Math.round(a.y * 100) / 100, ...a.corner }] : []));

    it('keeps a round corner, grown by the distance about the same center', () => {
      const out = offsetPath(cornered({ shape: 'round', radius: 20 }), 10);
      const [spec] = specsOf(out);
      expect(spec).toMatchObject({ x: 110, y: -10, shape: 'round' });
      expect(spec!.radius).toBeCloseTo(30, 1);
    });

    it('keeps a round corner shrunk with the region', () => {
      const out = offsetPath(cornered({ shape: 'round', radius: 10 }), -5);
      const [spec] = specsOf(out);
      expect(spec).toMatchObject({ x: 95, y: 5, shape: 'round' });
      expect(spec!.radius).toBeCloseTo(5, 1);
    });

    it('keeps a bevel under miter joins, its chord moved out by the distance', () => {
      const [spec] = specsOf(offsetPath(cornered({ shape: 'bevel', radius: 10 }), 10));
      expect(spec).toMatchObject({ x: 110, y: -10, shape: 'bevel' });
      // Setback 10 + 10 (1 - sin 45°) / (sin 45° cos 45°).
      expect(spec!.radius).toBeCloseTo(10 + 20 * (1 - Math.SQRT1_2), 6);
    });

    it('expands a corner whose offset is no longer its shape', () => {
      const out = offsetPath(cornered({ shape: 'bevel', radius: 10 }), 10, { join: 'round' });
      expect(specsOf(out)).toEqual([]);
    });

    it('keeps every corner at distance zero', () => {
      expect(specsOf(offsetPath(cornered({ shape: 'bevel', radius: 10 }), 0))).toEqual([{ x: 100, y: 0, shape: 'bevel', radius: 10 }]);
    });
  });

  describe('one clean outline at the distance', () => {
    const rounded = withCorner(SQUARE as PolygonPath, 1, { shape: 'round', radius: 20 });
    const subpaths = (p: PolygonPath) => pathToAnchors(p).anchors.length;
    const offsetsOf = (source: Path, distance: number, opts?: OffsetPathOptions) => {
      const out = offsetPath(source, distance, opts);
      return { out, distances: samples(out).map((pt) => distanceToOutline(source, pt)) };
    };

    for (const distance of [10, 20]) {
      it(`grows a round corner by ${distance} as one outline, nowhere nearer than the distance`, () => {
        const { out, distances } = offsetsOf(rounded, distance);
        expect(subpaths(out)).toBe(1);
        expect(Math.min(...distances)).toBeGreaterThan(distance - 0.2);
        for (const pt of samples(out)) expect(pathContainsPoint(rounded, pt.x, pt.y)).toBe(false);
      });

      it(`grows a round corner by ${distance} with round joins, everywhere at the distance`, () => {
        const { out, distances } = offsetsOf(rounded, distance, { join: 'round' });
        expect(subpaths(out)).toBe(1);
        expect(Math.min(...distances)).toBeGreaterThan(distance - 0.2);
        expect(Math.max(...distances)).toBeLessThan(distance + 0.2);
      });
    }

    it('shrinks a round corner as one outline, everywhere at the distance', () => {
      const { out, distances } = offsetsOf(rounded, -10);
      expect(subpaths(out)).toBe(1);
      expect(Math.min(...distances)).toBeGreaterThan(9.8);
      expect(Math.max(...distances)).toBeLessThan(10.2);
      for (const pt of samples(out)) expect(pathContainsPoint(rounded, pt.x, pt.y)).toBe(true);
    });

    it('grows a polygon of lines with round joins, everywhere at the distance', () => {
      const tri: Path = new PathBuilder().moveTo(0, 0).lineTo(100, 10).lineTo(30, 90).close().build();
      const { out, distances } = offsetsOf(tri, 10, { join: 'round' });
      expect(subpaths(out)).toBe(1);
      expect(Math.min(...distances)).toBeGreaterThan(9.8);
      expect(Math.max(...distances)).toBeLessThan(10.2);
    });
  });
});

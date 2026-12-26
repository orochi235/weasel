import { describe, expect, it } from 'vitest';
import { pathToAnchors } from './anchors';
import { polygonFromPoints } from './builder';
import { cornerSpecAt, withCorner, type CornerSpec } from './cornerSpec';
import { resolveCorners } from './corners';
import { kneadPath, kneadPathTracked } from './kneadPath';
import { remapAnchorValues } from './anchorValues';
import { countPathAnchors } from './anchors';

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);
const anchors = (p: ReturnType<typeof square>) => pathToAnchors(p).anchors[0];

describe('kneadPath', () => {
  it('answers the path itself when nothing is under the brush', () => {
    const p = square();
    expect(kneadPath(p, { center: { x: 50, y: 50 }, delta: { x: 0, y: 10 }, radius: 10 })).toBe(p);
    expect(kneadPath(p, { center: { x: 50, y: 0 }, delta: { x: 0, y: 0 }, radius: 10 })).toBe(p);
  });

  it('adds anchors where a long edge passes under the brush, and moves them along the drag', () => {
    const out = anchors(kneadPath(square(), { center: { x: 50, y: 0 }, delta: { x: 0, y: -10 }, radius: 20 }));
    expect(out.length).toBeGreaterThan(4);
    const middle = out.find((a) => Math.abs(a.x - 50) < 1e-6);
    expect(middle?.y).toBeCloseTo(-10);
    // The corners are outside the brush and stay put.
    expect(out[0]).toMatchObject({ x: 0, y: 0 });
    expect(out.find((a) => a.x === 100 && a.y === 0)).toBeDefined();
  });

  it('bends a long edge the brush meets between where samples along it would land', () => {
    const line = polygonFromPoints([{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 1000 }]);
    const out = pathToAnchors(kneadPath(line, { center: { x: 560, y: 0 }, delta: { x: 0, y: 10 }, radius: 30 })).anchors[0];
    expect(out.find((a) => Math.abs(a.x - 560) < 5)?.y).toBeGreaterThan(5);
  });

  it('moves an edge grazed between subdivisions even when neither bounding anchor is touched', () => {
    const path = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }]);
    const moved = kneadPath(path, { center: { x: 50.09765625, y: 0.999 }, delta: { x: 0, y: 10 }, radius: 1 });
    expect(anchors(moved).some((a) => a.y > 0)).toBe(true);
  });

  it('bends the closing segment of a closed subpath too', () => {
    const out = anchors(kneadPath(square(), { center: { x: 0, y: 50 }, delta: { x: -10, y: 0 }, radius: 20 }));
    expect(out.length).toBeGreaterThan(4);
    expect(out.find((a) => Math.abs(a.y - 50) < 1e-6)?.x).toBeCloseTo(-10);
    expect(out.slice(0, 4)).toMatchObject([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);
  });

  it('moves a point less the farther it is from the brush center, and scales by strength', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 10, y: 0 }]);
    const push = (strength: number) => anchors(kneadPath(p, {
      center: { x: 0, y: 0 }, delta: { x: 0, y: 10 }, radius: 10, strength, detail: Infinity,
    }));
    const full = push(1);
    expect(full[0].y).toBeCloseTo(10);
    expect(full[1].y).toBeCloseTo(10 * (1 - 0.25) ** 2);
    expect(full[2].y).toBe(0);
    expect(push(0.5)[0].y).toBeCloseTo(5);
  });

  it('reaches `radius` along x and `radiusY` along y', () => {
    const p = polygonFromPoints([{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 0, y: 8 }]);
    const out = anchors(kneadPath(p, {
      center: { x: 0, y: 0 }, delta: { x: 1, y: 1 }, radius: 4, radiusY: 16, detail: Infinity,
    }));
    expect(out[1]).toMatchObject({ x: 8, y: 0 });
    expect(out[2].y).toBeCloseTo(8 + (1 - 0.25) ** 2);
  });

  it('carries handles with their anchor, so a curve stays smooth', () => {
    const p = { kind: 'polygon' as const, fillRule: 'nonzero' as const,
      commands: new Uint8Array([0, 2, 2]), coords: new Float32Array([0, 0, 10, 0, 20, 10, 30, 10, 40, 10, 50, 0, 60, 0]) };
    const before = anchors(p)[1];
    const after = anchors(kneadPath(p, { center: { x: 30, y: 10 }, delta: { x: 0, y: 4 }, radius: 3, detail: Infinity }))[1];
    expect(after.y - before.y).toBeCloseTo(4);
    expect(after.inHandle!.y - before.inHandle!.y).toBeCloseTo(4);
    expect(after.outHandle!.y - before.outHandle!.y).toBeCloseTo(4);
  });

  describe('on a path with corner specs', () => {
    const ROUND: CornerSpec = { shape: 'round', radius: 10 };
    const rounded = () => [0, 1, 2, 3].reduce((p, i) => withCorner(p, i, ROUND), square());
    const cornersAt = (p: ReturnType<typeof square>) => anchors(p).filter((a) => a.corner).map((a) => [a.x, a.y]);
    const far = [[100, 0], [100, 100], [0, 100]];
    // The middle of the arc at (0, 0).
    const onArc = 10 - 10 * Math.SQRT1_2;

    it('answers the path itself when the brush covers only the sharp point a corner cuts off', () => {
      const p = rounded();
      expect(kneadPath(p, { center: { x: 0, y: 0 }, delta: { x: -5, y: -5 }, radius: 1 })).toBe(p);
    });

    it('pushes the rounded outline, leaving that corner as plain curves and the rest live', () => {
      const out = kneadPath(rounded(), { center: { x: onArc, y: onArc }, delta: { x: -1, y: -1 }, radius: 2 });
      expect(cornersAt(out)).toEqual(far);
      expect(anchors(resolveCorners(out)).some((a) => Math.hypot(a.x - onArc + 1, a.y - onArc + 1) < 0.2)).toBe(true);
    });

    it('expands a corner however little the brush moves it', () => {
      const out = kneadPath(rounded(), { center: { x: onArc, y: onArc }, delta: { x: 1e-4, y: 0 }, radius: 2 });
      expect(cornersAt(out)).toEqual(far);
    });

    it('keeps every corner a stroke misses, dab after dab', () => {
      let p = rounded();
      for (let i = 0; i < 50; i++) p = kneadPath(p, { center: { x: 50, y: -i * 0.1 }, delta: { x: 0, y: -0.1 }, radius: 20 });
      expect(cornersAt(p)).toEqual([[0, 0], ...far]);
      expect(anchors(p).length).toBeGreaterThan(4);
      p = kneadPath(p, { center: { x: onArc, y: onArc }, delta: { x: -1, y: -1 }, radius: 2 });
      p = kneadPath(p, { center: { x: 50, y: 100 }, delta: { x: 0, y: 5 }, radius: 20 });
      expect(cornersAt(p)).toEqual(far);
    });

    it('keeps a spec that cuts nothing on an anchor the brush misses', () => {
      const line = polygonFromPoints([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
      const p = withCorner(withCorner(line, 1, ROUND), 2, ROUND);
      const out = kneadPath(p, { center: { x: 100, y: 60 }, delta: { x: 5, y: 0 }, radius: 10 });
      expect(cornerSpecAt(out, 1)).toEqual(ROUND);
      expect(cornerSpecAt(out, 2)).toEqual(ROUND);
    });
  });

  describe('tracked', () => {
    const ROUND: CornerSpec = { shape: 'round', radius: 10 };
    const CORNERS: [number, number, number][] = [[0, 0, 1], [100, 0, 2], [100, 100, 3], [0, 100, 4]];
    /** Each anchor of `p` with the width `remapAnchorValues` carries to it from one per corner of the square. */
    const widthsOn = (before: ReturnType<typeof square>, step: (p: ReturnType<typeof square>) => ReturnType<typeof kneadPathTracked>) => {
      const { path, origins } = step(before);
      const widths = remapAnchorValues([1, 2, 3, 4], 1, before, path, origins);
      expect(widths).toHaveLength(countPathAnchors(path));
      return { path, at: anchors(path).map((a, i) => ({ x: a.x, y: a.y, w: widths[i]! })) };
    };

    for (const [name, make] of [['sharp', square], ['rounded', () => [0, 1, 2, 3].reduce((p, i) => withCorner(p, i, ROUND), square())]] as const) {
      it(`keeps each anchor's own value and blends the ones it adds, on a ${name} square`, () => {
        const { path, at } = widthsOn(make(), (p) => kneadPathTracked(p, { center: { x: 50, y: 0 }, delta: { x: 0, y: -5 }, radius: 20 }));
        expect(countPathAnchors(path)).toBeGreaterThan(4);
        for (const [x, y, w] of CORNERS) expect(at.find((a) => a.x === x && a.y === y)?.w).toBe(w);
        const added = at.filter((a) => !CORNERS.some(([x, y]) => a.x === x && a.y === y));
        expect(added.length).toBeGreaterThan(0);
        for (const a of added) {
          expect(a.w).toBeGreaterThan(1);
          expect(a.w).toBeLessThan(2);
        }
      });
    }

    it('names every point of the path itself where nothing moves', () => {
      const p = square();
      const { path, origins } = kneadPathTracked(p, { center: { x: 50, y: 50 }, delta: { x: 0, y: 10 }, radius: 10 });
      expect(path).toBe(p);
      expect(origins).toEqual([0, 1, 2, 3].map((a) => ({ a, b: a, t: 0 })));
    });
  });
});

import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { anchorsToPath, pathToAnchors } from './anchors';
import { boundsOfPath } from './bounds';
import { linePath, polygonFromPoints, rectPath } from './builder';
import { puckerBloatPath } from './puckerBloatPath';
import { roughenPath, type RoughenPathOptions } from './roughenPath';
import { zigzagPath } from './zigzagPath';
import { pathFromD } from './pathFromD';

const square = (): PolygonPath => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);
const anchorsOf = (p: unknown) => pathToAnchors(p as PolygonPath).anchors;
const points = (p: unknown) => anchorsOf(p).flat();
const distFromCenter = (a: { x: number; y: number }) => Math.hypot(a.x - 50, a.y - 50);

describe('roughenPath', () => {
  const roughen = (opts: Partial<RoughenPathOptions>) => roughenPath(square(), { size: 6, detail: 3, ...opts }) as PolygonPath;

  it('answers the path itself at no size', () => {
    const p = square();
    expect(roughenPath(p, { size: 0 })).toBe(p);
  });

  it('adds detail points to each segment and moves every point by at most size on each axis', () => {
    const out = points(roughen({ seed: 1 }));
    expect(out).toHaveLength(4 * 4);
    const along = points(roughen({ size: 1e-9 }));
    out.forEach((p, i) => {
      expect(Math.abs(p.x - along[i]!.x)).toBeLessThanOrEqual(6);
      expect(Math.abs(p.y - along[i]!.y)).toBeLessThanOrEqual(6);
    });
  });

  it('roughens the same way for the same seed, and differently for another', () => {
    expect(Array.from(roughen({ seed: 7 }).coords)).toEqual(Array.from(roughen({ seed: 7 }).coords));
    expect(Array.from(roughen({ seed: 7 }).coords)).not.toEqual(Array.from(roughen({ seed: 8 }).coords));
  });

  it('reads a rect as its four corners', () => {
    expect(points(roughenPath(rectPath(0, 0, 100, 100), { size: 2, detail: 0 }))).toHaveLength(4);
  });
});

describe('roughenPath spacing', () => {
  it('spaces the added points evenly along a segment whose parameter runs unevenly', () => {
    const out = points(roughenPath(pathFromD('M0 0 C0 0 0 0 100 0'), { size: 0.01, detail: 3 }));
    expect(out.slice(1, 4).map((p) => p.x)).toEqual([25, 50, 75].map((x) => expect.closeTo(x, 1)));
  });
});

describe('zigzagPath', () => {
  it('samples a closed contour equally with its closing marker spelled or implicit', () => {
    const implicit = pathFromD('M0 0 L20 0 L20 20 C8 20 0 12 0 0 Z');
    const spelled = anchorsToPath([[
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 20, outHandle: { x: 8, y: 20 } },
      { x: 0, y: 0, inHandle: { x: 0, y: 12 } },
    ]], [true]);
    const options = { size: 2, ridges: 1 };
    expect(points(zigzagPath(spelled, options))).toEqual(points(zigzagPath(implicit, options)));
  });

  it('pushes the points alternately to either side of the outline', () => {
    const out = points(zigzagPath(square(), { size: 5, ridges: 1 }));
    // The top edge runs left to right, so its normal points down.
    expect(out.slice(0, 2)).toEqual([{ x: 0, y: 5 }, { x: 50, y: -5 }]);
    expect(out).toHaveLength(8);
  });

  it('alternates sides across a closed contour\'s seam when its sample count would be odd', () => {
    const tri = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }]);
    const out = points(zigzagPath(tri, { size: 5 }));
    expect(out).toHaveLength(16);
    type P = { x: number; y: number };
    const side = (p: P, a: P, b: P) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
    const inward = (p: P, a: P, b: P) => side(p, a, b) === side({ x: 50, y: 80 / 3 }, a, b);
    // The first point is pushed off the first edge, the last off the closing one.
    expect(inward(out[0]!, { x: 0, y: 0 }, { x: 100, y: 0 })).not.toBe(inward(out.at(-1)!, { x: 50, y: 80 }, { x: 0, y: 0 }));
  });

  it('runs a curve through the points when smooth', () => {
    const [anchors] = anchorsOf(zigzagPath(square(), { size: 5, ridges: 2, smooth: true }));
    expect(anchors).toHaveLength(12);
    expect(anchors!.every((a) => a.inHandle && a.outHandle)).toBe(true);
  });

  it('spaces the added points evenly along a segment whose parameter runs unevenly', () => {
    const out = points(zigzagPath(pathFromD('M0 0 C0 0 0 0 100 0'), { size: 1, ridges: 3 }));
    expect(out.slice(1, 4).map((p) => p.x)).toEqual([25, 50, 75].map((x) => expect.closeTo(x, 3)));
  });

  it('pushes the points of a leading segment of no length off the first edge that has a direction', () => {
    // A first curve with every control on one point: its samples have no direction of their own.
    const out = points(zigzagPath(pathFromD('M0 0 C0 0 0 0 0 0 L10 0 L10 10 Z'), { size: 1, ridges: 1 }));
    expect(out.slice(0, 2).map((p) => Math.abs(p.y))).toEqual([1, 1]);
  });

  it('alternates over a repeated anchor as over any other', () => {
    const out = points(zigzagPath(pathFromD('M0 0 L10 0 L10 0 L20 0'), { size: 2, ridges: 0 }));
    expect(out).toEqual([{ x: 0, y: 2 }, { x: 10, y: -2 }, { x: 10, y: 2 }, { x: 20, y: -2 }]);
  });

  it('keeps a lone M where it was, as roughen and pucker do', () => {
    const d = pathFromD('M0 0 L100 0 M200 200');
    for (const out of [zigzagPath(d, { size: 5, ridges: 1 }), roughenPath(d, { size: 5 }), puckerBloatPath(d, { amount: 0.5 })]) {
      expect(anchorsOf(out).at(-1)).toEqual([{ x: 200, y: 200 }]);
    }
    expect(anchorsOf(zigzagPath(d, { size: 5, ridges: 1 })).map((sub) => sub.length)).toEqual([3, 1]);
  });

  it('ends an open path on its last point', () => {
    const out = points(zigzagPath(linePath({ x: 0, y: 0 }, { x: 100, y: 0 }), { size: 5, ridges: 1 }));
    expect(out).toEqual([{ x: 0, y: 5 }, { x: 50, y: -5 }, { x: 100, y: 5 }]);
  });
});

describe('puckerBloatPath', () => {
  it('bloats: anchors move toward the center and handles away from it', () => {
    const [out] = anchorsOf(puckerBloatPath(square(), { amount: 0.5 }));
    expect(distFromCenter(out![0]!)).toBeCloseTo(Math.hypot(50, 50) * 0.75);
    expect(distFromCenter(out![0]!.outHandle!)).toBeGreaterThan(distFromCenter({ x: 100 / 3, y: 0 }));
  });

  it('puckers: anchors move away from the center and handles toward it', () => {
    const out = puckerBloatPath(square(), { amount: -0.5 });
    const [anchors] = anchorsOf(out);
    expect(distFromCenter(anchors![0]!)).toBeCloseTo(Math.hypot(50, 50) * 1.25);
    expect(distFromCenter(anchors![0]!.outHandle!)).toBeLessThan(distFromCenter({ x: 100 / 3, y: 0 }));
    expect(boundsOfPath(out).width).toBeGreaterThan(100);
  });

  it('reads a rect as its four corners', () => {
    expect(anchorsOf(puckerBloatPath(rectPath(0, 0, 100, 100), { amount: 0.5 }))[0]).toHaveLength(4);
  });
});

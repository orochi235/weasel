import { describe, expect, it } from 'vitest';
import type { PolygonPath } from '../path';
import { pathToCubicContours } from './cubicContours';
import { pathFromD } from './pathFromD';
import { puckerBloatPath } from './puckerBloatPath';
import { roughenPath } from './roughenPath';
import { worldCoords } from './pathOrigin';

describe('pathToCubicContours with keepDots', () => {
  it('keeps a subpath that draws only at its start as one segment of no length', () => {
    for (const d of ['M5 5 L5 5', 'M5 5 Z']) {
      expect(pathToCubicContours(pathFromD(d))).toEqual([]);
      const [dot] = pathToCubicContours(pathFromD(d), { keepDots: true });
      expect(dot!.segs).toHaveLength(1);
      expect(dot!.segs[0]!.c).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
    }
  });

  it('still leaves out a lone moveto', () => {
    expect(pathToCubicContours(pathFromD('M5 5 M10 10 L20 10'), { keepDots: true })).toHaveLength(1);
  });

  it('lets pucker and bloat keep a dot', () => {
    const out = puckerBloatPath(pathFromD('M5 5 L5 5'), { amount: 0.5 }) as PolygonPath;
    expect(out.commands.length).toBeGreaterThan(0);
  });
});

describe('a dot under pucker, bloat, and roughen', () => {
  const points = (p: PolygonPath): number[][] => {
    const xy = Array.from(worldCoords(p));
    return Array.from({ length: xy.length / 2 }, (_, i) => [xy[2 * i]!, xy[2 * i + 1]!]);
  };

  it('moves a dot as one anchor under pucker and bloat, not into a stroke', () => {
    const out = puckerBloatPath(pathFromD('M0 0 L0 0 M100 0 L110 0'), { amount: 0.5 }) as PolygonPath;
    const [dot] = pathToCubicContours(out, { keepDots: true });
    // The bounds' center is (55, 0); an anchor moves a quarter of the way to it.
    expect(dot!.segs.map((s) => s.c)).toEqual([[13.75, 0, 13.75, 0, 13.75, 0, 13.75, 0]]);
  });

  it('roughens a dot into one displaced dot, not a zigzag', () => {
    const out = roughenPath(pathFromD('M5 5 L5 5'), { size: 1 }) as PolygonPath;
    const pts = points(out);
    expect(new Set(pts.map((p) => p.join(','))).size).toBe(1);
    expect(pts[0]).not.toEqual([5, 5]);
  });
});

describe('pathToCubicContours on a rect of no size', () => {
  const rect = (width: number, height: number) => ({ kind: 'rect' as const, x: 5, y: 5, width, height });

  it('drops its sides of no length, as a polygon\'s are', () => {
    expect(pathToCubicContours(rect(0, 30))[0]!.segs).toHaveLength(2);
    expect(pathToCubicContours(rect(0, 0))).toEqual([]);
    expect(pathToCubicContours(rect(0, 0), { keepDots: true })[0]!.segs[0]!.c).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
  });
});

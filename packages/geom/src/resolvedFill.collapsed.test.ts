import { describe, expect, it } from 'vitest';
import type { PolygonPath } from './path';
import { pathFromD } from './paths/pathFromD';
import { pathIntersectsRect, polygonContainsPath } from './pathHitTest';
import { fillComponents, fillRings } from './resolvedFill';
import { pathToMultiPolygon, ringsToMultiPolygon } from './booleans/adapter';

const rules = ['nonzero', 'evenodd'] as const;
const at = (d: string, fillRule: PolygonPath['fillRule']): PolygonPath => ({ ...(pathFromD(d) as PolygonPath), fillRule });
const square = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 },
];

describe.each(rules)('a contour bounding no area, under %s', (rule) => {
  it('a collinear triangle has no fill, so a marquee across its line misses', () => {
    const path = at('M 0 0 L 10 0 L 20 0 Z', rule);
    expect(fillRings(path, {})).toEqual([]);
    expect(pathIntersectsRect(path, { x: 8, y: -2, width: 4, height: 4 })).toBe(false);
    expect(pathToMultiPolygon(path)).toEqual([]);
  });

  it('a collinear contour of more points has no fill', () => {
    const path = at('M 0 0 L 10 0 L 20 0 L 5 0 L 15 0 Z', rule);
    expect(fillRings(path, {})).toEqual([]);
    expect(pathIntersectsRect(path, { x: 6, y: -1, width: 2, height: 2 })).toBe(false);
  });

  it('a ring whose points all coincide resolves to nothing', () => {
    expect(ringsToMultiPolygon([[[5, 5], [5, 5], [5, 5], [5, 5]]], rule)).toEqual([]);
    expect(ringsToMultiPolygon([[[5, 5], [5, 5], [5, 5], [5, 5]], [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]], rule))
      .toHaveLength(1);
  });

  it('a zero-width spike on a ring with area adds no fill', () => {
    const path = at('M0 0 L10 0 L10 10 L10 20 L10 10 L0 10 Z', rule);
    expect(pathIntersectsRect(path, { x: 9, y: 14, width: 2, height: 2 })).toBe(false);
    expect(pathIntersectsRect(path, { x: 4, y: 4, width: 2, height: 2 })).toBe(true);
    expect(fillComponents(path, {})).toHaveLength(1);
  });

  it('a collapsed contour beside a real one leaves only the real one', () => {
    const path = at('M 0 0 L 10 0 L 20 0 Z M 30 0 L 40 0 L 40 10 L 30 10 Z', rule);
    expect(fillComponents(path, {})).toHaveLength(1);
    expect(pathIntersectsRect(path, { x: 8, y: -2, width: 4, height: 4 })).toBe(false);
    expect(pathIntersectsRect(path, { x: 34, y: 4, width: 2, height: 2 })).toBe(true);
  });

  it('a lasso contains a collapsed path only where it encloses its outline', () => {
    const path = at('M 0 0 L 10 0 L 20 0 Z', rule);
    expect(polygonContainsPath(square(-5, -5, 25, 5), path)).toBe(true);
    expect(polygonContainsPath(square(100, 100, 110, 110), path)).toBe(false);
    expect(polygonContainsPath(square(-5, -5, 15, 5), path)).toBe(false);
  });
});

describe('coincident squares under evenodd', () => {
  const path = at('M0 0 L10 0 L10 10 L0 10 Z M0 0 L10 0 L10 10 L0 10 Z', 'evenodd');

  it('resolve to no fill, and a lasso contains them only around their outline', () => {
    expect(fillComponents(path, {})).toEqual([]);
    expect(polygonContainsPath(square(-5, -5, 15, 15), path)).toBe(true);
    expect(polygonContainsPath(square(100, 100, 110, 110), path)).toBe(false);
    expect(polygonContainsPath(square(-5, -5, 5, 15), path)).toBe(false);
  });
});

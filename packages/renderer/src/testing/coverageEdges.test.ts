import { expect, it } from 'vitest';
import { coverageEdges } from './coverageEdges';

/** A 20 by 10 quad as two triangles, split from (0, 0) to (20, 10). */
const QUAD = [[0, 0, 20, 0, 20, 10], [0, 0, 20, 10, 0, 10]];

/** How far (x, y) lies from the nearest of `edges`. */
function distance(edges: number[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < edges.length; i += 4) {
    const [ax, ay, bx, by] = edges.slice(i, i + 4);
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return best;
}

it('keeps a quad’s outline and not its diagonal, whichever way its triangles wind', () => {
  const reversed = QUAD.map(([ax, ay, bx, by, cx, cy]) => [cx, cy, bx, by, ax, ay]);
  for (const polygons of [QUAD, reversed]) {
    const edges = coverageEdges(polygons);
    expect(distance(edges, 10, 5)).toBeCloseTo(5);
    for (const [x, y] of [[10, 0], [20, 5], [10, 10], [0, 5]]) expect(distance(edges, x, y)).toBeCloseTo(0);
  }
});

it('drops only the stretch of an edge that another triangle covers', () => {
  const edges = coverageEdges([...QUAD, [5, -5, 15, -5, 10, 5]]);
  expect(distance(edges, 10, 0)).toBeGreaterThan(2);
  expect(distance(edges, 3, 0)).toBeCloseTo(0);
  expect(distance(edges, 17, 0)).toBeCloseTo(0);
});

it('closes a crack no wider than float32 rounding', () => {
  const edges = coverageEdges([[0, 0, 10, 0, 10, 10, 0, 10], [10.00001, 0, 20, 0, 20, 10, 10.00001, 10]]);
  expect(distance(edges, 10, 5)).toBeCloseTo(5);
});

it('gives a polygon that covers nothing no edges, whichever way it winds', () => {
  for (const line of [[0, 0, 5, 0, 10, 0], [10, 0, 5, 0, 0, 0]]) expect(coverageEdges([line])).toEqual([]);
  expect(coverageEdges([[3, 3, 3, 3, 3, 3]])).toEqual([]);
});

it('keeps the edge a point-sized polygon lies beside', () => {
  const point = [10, -1 / 256, 10, -1 / 256, 10, -1 / 256];
  const reversed = QUAD.map(([ax, ay, bx, by, cx, cy]) => [cx, cy, bx, by, ax, ay]);
  for (const polygons of [QUAD, reversed]) {
    const edges = coverageEdges([...polygons, point]);
    expect(distance(edges, 10, 0)).toBeCloseTo(0);
    expect(edges).toEqual(coverageEdges(polygons));
  }
});

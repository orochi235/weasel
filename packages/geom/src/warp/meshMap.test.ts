import { describe, expect, it } from 'vitest';
import { cloughTocherMap } from './cloughTocher';
import { restFrames } from './cloughTocherOrdinates';
import { meshLocator } from './meshMap';

describe('meshLocator', () => {
  it('gives a point off the mesh the nearest triangle, not the one it is least outside in weight terms', () => {
    const mesh = {
      vertices: Float64Array.from([0, 0, 1, 0, 0, 1, 10, 0, 110, 0, 10, 100]),
      triangles: Uint32Array.from([0, 1, 2, 3, 4, 5]),
    };
    expect(meshLocator(mesh)(-1, 0.2)[0].tri).toBe(0);
  });

  it('shares a point off the mesh among the outline edges near it, more to the nearer, and 1 in all', () => {
    const mesh = {
      vertices: Float64Array.from([0, 0, 1, 0, 0, 1, 3, 0, 4, 0, 4, 1]),
      triangles: Uint32Array.from([0, 1, 2, 3, 4, 5]),
    };
    const locate = meshLocator(mesh);
    const shareOf = (x: number, tri: number) => locate(x, 0).reduce((sum, s) => sum + (s.tri === tri ? s.share : 0), 0);
    expect(shareOf(1.25, 0)).toBe(1);
    expect(shareOf(2, 0)).toBeCloseTo(0.5, 12);
    expect(shareOf(2.75, 1)).toBe(1);
    for (let x = 1.05; x < 2.9; x += 0.1) {
      expect(shareOf(x, 0) + shareOf(x, 1)).toBeCloseTo(1, 12);
      expect(shareOf(x + 0.05, 0)).toBeLessThanOrEqual(shareOf(x, 0));
    }
  });

  it('answers no spot for a mesh with no triangles', () => {
    expect(meshLocator({ vertices: new Float64Array(0), triangles: new Uint32Array(0) })(1, 2)).toEqual([]);
  });
});

it('extends a curved edge along the tangent at its closest point', () => {
  const mesh = {
    vertices: Float64Array.from([0, 0, 10, 0, 0, 10, 10, 10]),
    triangles: Uint32Array.from([0, 1, 2, 1, 3, 2]),
  };
  const locate = meshLocator(mesh);
  const map = cloughTocherMap(mesh, restFrames(mesh), Float64Array.from([0, 0, 10, 0, 0, 10, 15, 15]));
  const boundary = map(locate(5, 0)[0]);
  const delta = 1e-5;
  const inside = map(locate(5, delta)[0]);
  const outside = map(locate(5, -5)[0]);
  expect(outside.x).toBeCloseTo(boundary.x - 5 * (inside.x - boundary.x) / delta, 4);
  expect(outside.y).toBeCloseTo(boundary.y - 5 * (inside.y - boundary.y) / delta, 4);
});

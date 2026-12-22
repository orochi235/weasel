import { describe, expect, it } from 'vitest';
import { cloughTocherMap, restFrames } from './cloughTocher';
import { meshLocator } from './meshMap';

describe('meshLocator', () => {
  it('gives a point off the mesh the nearest triangle, not the one it is least outside in weight terms', () => {
    const mesh = {
      vertices: Float64Array.from([0, 0, 1, 0, 0, 1, 10, 0, 110, 0, 10, 100]),
      triangles: Uint32Array.from([0, 1, 2, 3, 4, 5]),
    };
    expect(meshLocator(mesh)(-1, 0.2)?.tri).toBe(0);
  });

});

it('extends a curved edge along the tangent at its closest point', () => {
  const mesh = {
    vertices: Float64Array.from([0, 0, 10, 0, 0, 10, 10, 10]),
    triangles: Uint32Array.from([0, 1, 2, 1, 3, 2]),
  };
  const locate = meshLocator(mesh);
  const map = cloughTocherMap(mesh, restFrames(mesh), Float64Array.from([0, 0, 10, 0, 0, 10, 15, 15]));
  const boundary = map(locate(5, 0)!);
  const delta = 1e-5;
  const inside = map(locate(5, delta)!);
  const outside = map(locate(5, -5)!);
  expect(outside.x).toBeCloseTo(boundary.x - 5 * (inside.x - boundary.x) / delta, 4);
  expect(outside.y).toBeCloseTo(boundary.y - 5 * (inside.y - boundary.y) / delta, 4);
});

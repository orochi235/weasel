import { describe, it, expect } from 'vitest';
import type { PolygonPath } from '../path';
import { PATH_M, PATH_L, PATH_Z } from '../commands';
import { tessellate } from './tessellate';

const poly = (commands: number[], coords: number[], fillRule: 'nonzero' | 'evenodd' = 'nonzero'): PolygonPath => ({
  kind: 'polygon', commands: new Uint8Array(commands), coords: new Float32Array(coords), fillRule,
});

/** The anchors every triangle of `mesh` reads, as a set. */
const anchorsDrawn = (mesh: ReturnType<typeof tessellate>): Set<number> => {
  const out = new Set<number>();
  for (const i of mesh.indices) out.add(mesh.anchorA![i]).add(mesh.anchorB![i]);
  return out;
};

describe('tessellate — anchors a fill draws', () => {
  it('leaves a contour of one bare move out of a nonzero fill', () => {
    const mesh = tessellate(poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z, PATH_M], [0, 0, 10, 0, 10, 10, 0, 10, 5, 5]));
    expect([...anchorsDrawn(mesh)].sort()).toEqual([0, 1, 2, 3]);
  });
});

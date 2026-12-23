import { describe, it, expect } from 'vitest';
import type { PolygonPath } from '../path';
import { PATH_M, PATH_L, PATH_Z } from '../commands';
import { polygonFromPoints } from '../paths/builder';
import { resolveCornersWithSources } from '../paths/corners';
import { withCorner } from '../paths/cornerSpec';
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

  it('numbers a path with cut corners by its authored anchors', () => {
    let path = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]);
    path = withCorner(withCorner(path, 1, { shape: 'round', radius: 20 }), 3, { shape: 'bevel', radius: 10 });
    const mesh = tessellate(path);
    expect([...anchorsDrawn(mesh)].sort()).toEqual([0, 1, 2, 3]);
    const { path: cut, anchorSources } = resolveCornersWithSources(path);
    const byCut = tessellate(cut);
    expect(mesh.vertices).toEqual(byCut.vertices);
    mesh.anchorA!.forEach((a, i) => {
      const b = mesh.anchorB![i];
      expect([a, b]).toEqual([anchorSources![byCut.anchorA![i]], anchorSources![byCut.anchorB![i]]]);
      expect(mesh.anchorT![i]).toBe(a === b ? 0 : byCut.anchorT![i]);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import { tessellateStroke } from './stroke';

/** Each triangle's signed area: positive where it winds as a segment's quad does. */
function signedAreas(vertices: ArrayLike<number>, indices: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const p = indices[i] * 2, q = indices[i + 1] * 2, r = indices[i + 2] * 2;
    out.push(((vertices[q] - vertices[p]) * (vertices[r + 1] - vertices[p + 1])
      - (vertices[r] - vertices[p]) * (vertices[q + 1] - vertices[p + 1])) / 2);
  }
  return out;
}

describe('every piece of a ribbon winds the same way', () => {
  const paths = {
    'a straight line': 'M0 0 L50 0',
    'a left turn': 'M0 0 L50 0 L50 50',
    'a right turn': 'M0 0 L50 0 L50 -50',
    'a closed square': 'M0 0 L50 0 L50 50 L0 50 Z',
    'a dot': 'M5 5 L5 5',
    'a curve': 'M 0 50 C 30 0 60 100 100 50',
  };
  for (const [name, d] of Object.entries(paths)) {
    for (const cap of ['square', 'round'] as const) {
      for (const join of ['miter', 'round', 'bevel'] as const) {
        it(`${name}, ${cap} caps, ${join} joins`, () => {
          const mesh = tessellateStroke(pathFromD(d), { width: 10, cap, join }, { flattenTolerance: 0.5 });
          const areas = signedAreas(mesh.vertices, mesh.indices);
          expect(areas.length).toBeGreaterThan(0);
          expect(Math.min(...areas)).toBeGreaterThan(-1e-6);
          expect(Math.max(...areas)).toBeGreaterThan(0);
        });
      }
    }
  }
});

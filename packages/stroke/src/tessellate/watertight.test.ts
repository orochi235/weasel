import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import type { Mesh } from '@weasel-js/geom/tessellate';
import { CLIP_CUT, CLIP_OPEN, CLIP_WHOLE, clipRibbon, type ClipRibbon } from '../trim/clipRibbon';
import { clipWindow } from '../trim/clipWindow';
import { tessellateStroke } from './stroke';

/** The points of `among` partway along a triangle's edge, which snapping moves
 *  off it. */
function openJunctions({ vertices: v, indices }: Mesh, among: readonly [number, number][]): string[] {
  const out = new Set<string>();
  for (let t = 0; t < indices.length; t++) {
    const i = indices[t], j = indices[t % 3 === 2 ? t - 2 : t + 1];
    const ax = v[i * 2], ay = v[i * 2 + 1], dx = v[j * 2] - ax, dy = v[j * 2 + 1] - ay;
    const length = Math.hypot(dx, dy);
    if (length === 0) continue;
    for (const [x, y] of among) {
      const along = ((x - ax) * dx + (y - ay) * dy) / length;
      const off = Math.abs((x - ax) * dy - (y - ay) * dx) / length;
      if (along > 1e-3 && along < length - 1e-3 && off < 1e-5) out.add(`${x},${y}`);
    }
  }
  return [...out];
}

/** Every vertex of `mesh` that some triangle uses. */
function vertexPoints({ vertices: v, indices }: Mesh): [number, number][] {
  return Array.from(new Set(indices), (i): [number, number] => [v[i * 2], v[i * 2 + 1]]);
}

/** A clip ribbon's triangles by which build of its subpath they belong to, as only one of them ever shows. */
function builds({ mesh, trim }: ClipRibbon): Mesh[] {
  return [CLIP_OPEN, CLIP_WHOLE, CLIP_CUT].map((kind) => ({
    ...mesh, indices: mesh.indices.filter((_, k) => trim[mesh.indices[k - (k % 3)] * 3 + 2] === kind),
  }));
}

const SHAPES = {
  curve: 'M 12 140 C 40 -20 90 -20 100 80 S 170 180 190 20',
  zigzag: 'M 10.3 112.6 L 14.8 40.2 L 19.2 112.6 L 23.7 40.2',
  loop: 'M 100 8 L 118.2 58.9 L 172.4 59.2 L 129.3 91.8 Z',
};

describe("no piece of a ribbon ends partway along another's edge", () => {
  for (const [name, d] of Object.entries(SHAPES)) {
    for (const join of ['miter', 'round', 'bevel'] as const) {
      it(`${name}, ${join}`, () => {
        const path = pathFromD(d);
        const stroke = { width: 9, join, cap: 'round' as const, paint: { color: '#000' } };
        const ribbon = clipRibbon(path, stroke, { flattenTolerance: 0.25 });
        const { ends } = clipWindow(ribbon, path, { start: 0.31, end: 0.67 }, 1)!;
        const rebuilt = tessellateStroke(path, stroke, { flattenTolerance: 0.25 });
        for (const mesh of [...builds(ribbon), ends!, rebuilt]) {
          expect(openJunctions(mesh, vertexPoints(mesh))).toEqual([]);
        }
      });
    }
  }
});

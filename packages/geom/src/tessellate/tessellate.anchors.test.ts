import { describe, it, expect } from 'vitest';
import type { PolygonPath } from '../path';
import { PATH_M, PATH_L, PATH_Z } from '../commands';
import { polygonFromPoints } from '../paths/builder';
import { resolveCornersWithSources } from '../paths/corners';
import { withCorner } from '../paths/cornerSpec';
import { lerp } from '../scalar';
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

describe('tessellate — colors along a rebuilt boundary', () => {
  /** The value of a mesh's anchors at each vertex, given one per path anchor. */
  const valuesOf = (mesh: ReturnType<typeof tessellate>, perAnchor: number[]): number[] =>
    Array.from(mesh.anchorT!, (t, i) => lerp(perAnchor[mesh.anchorA![i]], perAnchor[mesh.anchorB![i]], t));

  /** What the boundary side of `mesh` holding (x, y) draws there: a side no second triangle shares by position. */
  const drawnAt = (mesh: ReturnType<typeof tessellate>, values: number[], x: number, y: number): number => {
    const { vertices: v, indices: ix } = mesh;
    const at = (i: number) => `${v[i * 2]},${v[i * 2 + 1]}`;
    const sides = Array.from(ix, (a, k) => [a, k % 3 === 2 ? ix[k - 2] : ix[k + 1]]);
    const uses = new Map<string, number>();
    for (const [a, b] of sides) for (const k of [`${at(a)}>${at(b)}`, `${at(b)}>${at(a)}`]) uses.set(k, (uses.get(k) ?? 0) + 1);
    for (const [a, b] of sides) {
      if (uses.get(`${at(a)}>${at(b)}`) !== 1) continue;
      const dx = v[b * 2] - v[a * 2], dy = v[b * 2 + 1] - v[a * 2 + 1];
      const px = x - v[a * 2], py = y - v[a * 2 + 1];
      const t = (px * dx + py * dy) / (dx * dx + dy * dy);
      if (Math.abs(px * dy - py * dx) < 1e-6 && t > 0 && t < 1) return lerp(values[a], values[b], t);
    }
    return NaN;
  };

  /** The signed area of `mesh`'s triangles, every one turned the same way. */
  const areaOf = ({ vertices: v, indices: ix }: ReturnType<typeof tessellate>): number => {
    let sum = 0;
    for (let k = 0; k < ix.length; k += 3) {
      const [a, b, c] = [ix[k] * 2, ix[k + 1] * 2, ix[k + 2] * 2];
      sum += Math.abs((v[b] - v[a]) * (v[c + 1] - v[a + 1]) - (v[c] - v[a]) * (v[b + 1] - v[a + 1])) / 2;
    }
    return sum;
  };

  it.each(['nonzero', 'evenodd'] as const)('keeps two overlapping squares\' colors apart up to the corner they meet at, %s', (rule) => {
    const mesh = tessellate(poly(
      [PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z, PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z],
      [0, 0, 10, 0, 10, 10, 0, 10, 5, 5, 15, 5, 15, 15, 5, 15], rule,
    ));
    const values = valuesOf(mesh, [0, 0, 0, 0, 1, 1, 1, 1]);
    // They cross at (10, 5) and (5, 10); each of these points is just short of one, on one square's own edge.
    for (const [x, y] of [[10, 4.9], [4.9, 10], [9, 0], [0, 9]]) expect(drawnAt(mesh, values, x, y)).toBeCloseTo(0, 6);
    for (const [x, y] of [[10.1, 5], [5, 10.1], [14, 15]]) expect(drawnAt(mesh, values, x, y)).toBeCloseTo(1, 6);
    expect(areaOf(mesh)).toBeCloseTo(rule === 'nonzero' ? 175 : 150, 6);
  });

  it('blends each edge of a bow tie along its whole length', () => {
    const corners = [0, 0, 10, 10, 10, 0, 0, 10];
    const mesh = tessellate(poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], corners, 'evenodd'));
    const colors = [0, 1, 4, 9];
    const values = valuesOf(mesh, colors);
    for (const t of [0.1, 0.4, 0.49, 0.51, 0.6, 0.9]) {
      expect(drawnAt(mesh, values, 10 * t, 10 * t)).toBeCloseTo(lerp(0, 1, t), 6);
      expect(drawnAt(mesh, values, 10 - 10 * t, 10 * t)).toBeCloseTo(lerp(4, 9, t), 6);
    }
    expect(areaOf(mesh)).toBeCloseTo(50, 6);
  });

  it.each(['nonzero', 'evenodd'] as const)('ends the closing edge on the color of a last point that repeats the first, %s', (rule) => {
    const mesh = tessellate(poly(
      [PATH_M, PATH_L, PATH_L, PATH_L, PATH_L, PATH_Z], [0, 0, 10, 0, 10, 10, 0, 10, 0, 0], rule,
    ));
    const values = valuesOf(mesh, [0, 1, 2, 3, 8]);
    for (const t of [0.1, 0.5, 0.9]) {
      expect(drawnAt(mesh, values, 10 * t, 0)).toBeCloseTo(lerp(0, 1, t), 6);
      expect(drawnAt(mesh, values, 0, 10 - 10 * t)).toBeCloseTo(lerp(3, 8, t), 6);
    }
    expect(areaOf(mesh)).toBeCloseTo(100, 6);
  });

  it('keeps both colors of a point repeated midway', () => {
    const mesh = tessellate(poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_L, PATH_Z], [0, 0, 10, 0, 10, 0, 10, 10, 0, 10]));
    const values = valuesOf(mesh, [0, 1, 5, 3, 2]);
    expect(drawnAt(mesh, values, 5, 0)).toBeCloseTo(0.5, 6);
    expect(drawnAt(mesh, values, 10, 5)).toBeCloseTo(4, 6);
  });

  it('gives an outline no two edges of which meet one vertex a corner', () => {
    const mesh = tessellate(poly([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z], [0, 0, 10, 0, 10, 10, 0, 10]));
    expect(mesh.vertices).toHaveLength(8);
    expect(mesh.indices).toHaveLength(6);
  });
});

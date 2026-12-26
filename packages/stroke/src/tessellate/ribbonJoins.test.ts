import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { tessellateStroke } from './stroke';
import { expandPolyline, type RibbonOut, type RibbonStyle } from './expandPolyline';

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

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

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

describe('a round join whose outer edge reaches the path', () => {
  it('still sweeps from the joint out to the other side\'s edge', () => {
    // A horizontal nib of ratio 0 draws the eastward segment 0 wide and the upward one 20 wide.
    const path = pathFromD('M0 0 L20 0 L20 -20');
    const stroke: Stroke = { width: 20, cap: 'butt', nib: { angle: 0, ratio: 0 } };
    const covered = (join: 'round' | 'bevel') => {
      const mesh = tessellateStroke(path, { ...stroke, join });
      return sum(signedAreas(mesh.vertices, mesh.indices));
    };
    // A spiral from radius 0 to 10 through a quarter turn covers 50·(π/2)/3 ≈ 26.2.
    expect(covered('round') - covered('bevel')).toBeGreaterThan(24);
    expect(covered('round') - covered('bevel')).toBeLessThan(26.2);
  });
});

/** The ribbon of a polyline of two segments meeting at the origin, each its own constant width. */
function corner(points: number[], widths: number[], join: RibbonStyle['join']): RibbonOut {
  const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [] };
  const style: RibbonStyle = { width: 1, join, cap: 'butt', miterLimit: 4, varyingThreshold: 1.5 };
  expandPolyline({ points, closed: false, widths: Float32Array.from(widths) }, style, out);
  return out;
}

/** `points` (flat x, y pairs) run backward, or mirrored across the x axis. */
const reversedPoints = (p: number[]) => p.flatMap((_, k) => (k % 2 === 0 ? [p[p.length - 2 - k], p[p.length - 1 - k]] : []));
const mirrored = (p: number[]) => p.map((v, k) => (k % 2 === 1 ? -v : v));

const hasVertexAt = (verts: ArrayLike<number>, x: number, y: number) => {
  for (let i = 0; i < verts.length; i += 2) {
    if (Math.abs(verts[i] - x) < 1e-4 && Math.abs(verts[i + 1] - y) < 1e-4) return true;
  }
  return false;
};

describe('a miter tip', () => {
  const c30 = Math.cos(Math.PI / 6), s30 = Math.sin(Math.PI / 6);

  it('bevels where a width jump puts the crossing of the outer edges behind the corner', () => {
    // Width 2 heading east, then width 6 turning 30° toward +y: the outer edges' lines cross 3.2 along the
    // outgoing edge, ahead of its start, so no miter joins them.
    const points = [-10, 0, 0, 0, 0, 0, 10 * c30, 10 * s30];
    const widths = [2, 2, 6, 6];
    for (const [name, p, w] of [
      ['as drawn', points, widths], ['reversed', reversedPoints(points), [...widths].reverse()],
      ['mirrored', mirrored(points), widths], ['mirrored and reversed', reversedPoints(mirrored(points)), [...widths].reverse()],
    ] as const) {
      const miter = corner([...p], [...w], 'miter'), bevel = corner([...p], [...w], 'bevel');
      expect(miter.verts, name).toEqual(bevel.verts);
      expect(miter.idx, name).toEqual(bevel.idx);
    }
  });

  it('lies on the outer edges a taper under the threshold tilts', () => {
    // The incoming outer edge runs from (0, -1) to (10, -1.5); extended to the outgoing edge at x = 11.5 it reaches
    // y = -1.575, not the -1.5 its segment's direction would give.
    const stroke: Stroke = { width: 1, join: 'miter', cap: 'butt' };
    for (const [d, widths, y] of [
      ['M0 0 L10 0 L10 10', [2, 3, 3], -1.575], ['M10 10 L10 0 L0 0', [3, 3, 2], -1.575],
      ['M0 0 L10 0 L10 -10', [2, 3, 3], 1.575], ['M10 -10 L10 0 L0 0', [3, 3, 2], 1.575],
    ] as const) {
      const mesh = tessellateStroke(pathFromD(d), { ...stroke, vertexWidths: [...widths] });
      expect(hasVertexAt(mesh.vertices, 11.5, y), d).toBe(true);
    }
  });

  it('of a uniform stroke stays at the corner of its edges', () => {
    const mesh = tessellateStroke(pathFromD('M0 0 L10 0 L10 10'), { width: 2, join: 'miter', cap: 'butt' });
    expect(hasVertexAt(mesh.vertices, 11, -1)).toBe(true);
    const flipped = tessellateStroke(pathFromD('M0 0 L10 0 L10 -10'), { width: 2, join: 'miter', cap: 'butt' });
    expect(hasVertexAt(flipped.vertices, 11, 1)).toBe(true);
  });
});

describe('a cap after a coincident point', () => {
  it('takes the params of the point its segment starts at, not the coincident one before it', () => {
    const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [] };
    const style: RibbonStyle = { width: 10, join: 'miter', cap: 'square', miterLimit: 4, varyingThreshold: 0.1 };
    expandPolyline({ points: [0, 0, 0, 0, 30, 0], closed: false }, style, out);
    expect(out.verts.length).toBeGreaterThan(8);
    expect(new Set(out.anchorA)).toEqual(new Set([1, 2]));
    expect(new Set(out.anchorB)).toEqual(new Set([1, 2]));
  });
});

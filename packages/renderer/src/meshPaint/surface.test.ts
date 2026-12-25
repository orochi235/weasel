import { describe, it, expect } from 'vitest';
import {
  bicubicNet, cornerWeights, evalPatch, isTensorPatch, isValidPatch, patchBounds, patchCorner, patchPoints,
  type MeshPatch, type MeshPatchPoints, type MeshPoint,
} from './surface';

/** A unit square as a patch: straight edges, controls at the thirds. */
function squarePatch(): MeshPatch {
  const corners: MeshPoint[] = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 },
  ];
  const points: MeshPoint[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    points.push(
      a,
      { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 },
      { x: a.x + (2 * (b.x - a.x)) / 3, y: a.y + (2 * (b.y - a.y)) / 3 },
    );
  }
  return { points: patchPoints(points), colors: ['#f00', '#0f0', '#00f', '#ff0'] };
}

/** The same square as a tensor patch, its interior points where a flat
 *  bicubic puts them. */
function squareTensor(): MeshPatch {
  const coons = squarePatch();
  return {
    ...coons,
    points: patchPoints([
      ...coons.points,
      { x: 1 / 3, y: 1 / 3 }, { x: 2 / 3, y: 1 / 3 },
      { x: 2 / 3, y: 2 / 3 }, { x: 1 / 3, y: 2 / 3 },
    ]),
  };
}

describe('patch shape', () => {
  it('reads twelve points as Coons and sixteen as tensor', () => {
    expect(isTensorPatch(squarePatch())).toBe(false);
    expect(isTensorPatch(squareTensor())).toBe(true);
    expect(isValidPatch(squarePatch())).toBe(true);
    expect(isValidPatch(squareTensor())).toBe(true);
  });

  it('rejects a point count that is neither', () => {
    expect(isValidPatch({ points: [], colors: ['#000', '#000', '#000', '#000'] })).toBe(false);
    expect(isValidPatch({
      points: new Array(13).fill({ x: 0, y: 0 }),
      colors: ['#000', '#000', '#000', '#000'],
    })).toBe(false);
  });

  it('reads only exactly sixteen points as tensor, whatever a document holds', () => {
    const twenty = { ...squarePatch(), points: new Array(20).fill({ x: 0, y: 0 }) } as unknown as MeshPatch;
    expect(isTensorPatch(twenty)).toBe(false);
    expect(isValidPatch(twenty)).toBe(false);
  });

  it('takes anything, not only a patch-shaped value', () => {
    for (const value of [null, undefined, 3, 'patch', [], { points: 'x', colors: [] }]) {
      expect(isValidPatch(value)).toBe(false);
    }
  });

  it('builds points only from twelve or sixteen', () => {
    expect(patchPoints(squarePatch().points)).toHaveLength(12);
    expect(patchPoints(squareTensor().points)).toHaveLength(16);
    for (const n of [0, 3, 11, 13, 15, 17]) {
      expect(() => patchPoints(new Array(n).fill({ x: 0, y: 0 }))).toThrow(RangeError);
    }
  });

  it('types points as twelve or sixteen and no other count, checked by the typecheck', () => {
    const p: MeshPoint = { x: 0, y: 0 };
    const ok: MeshPatchPoints[] = [
      [p, p, p, p, p, p, p, p, p, p, p, p],
      [p, p, p, p, p, p, p, p, p, p, p, p, p, p, p, p],
    ];
    // @ts-expect-error eleven points is no patch
    const eleven: MeshPatchPoints = [p, p, p, p, p, p, p, p, p, p, p];
    // @ts-expect-error thirteen points is no patch
    const thirteen: MeshPatchPoints = [p, p, p, p, p, p, p, p, p, p, p, p, p];
    // @ts-expect-error fifteen points is no patch
    const fifteen: MeshPatchPoints = [p, p, p, p, p, p, p, p, p, p, p, p, p, p, p];
    // @ts-expect-error a list of unknown length is not either tuple
    const unsized: MeshPatchPoints = new Array<MeshPoint>(12).fill(p);
    expect(ok.map((q) => q.length)).toEqual([12, 16]);
    expect([eleven, thirteen, fifteen, unsized].map((q) => q.length)).toEqual([11, 13, 15, 12]);
  });

  it('puts every third point at a corner', () => {
    const p = squarePatch();
    expect(patchCorner(p, 0)).toEqual({ x: 0, y: 0 });
    expect(patchCorner(p, 1)).toEqual({ x: 1, y: 0 });
    expect(patchCorner(p, 2)).toEqual({ x: 1, y: 1 });
    expect(patchCorner(p, 3)).toEqual({ x: 0, y: 1 });
  });
});

describe('evalPatch', () => {
  it('lands the four corners of the unit square at (u,v) 0 and 1', () => {
    const p = squarePatch();
    expect(evalPatch(p, 0, 0).x).toBeCloseTo(0, 10);
    expect(evalPatch(p, 0, 0).y).toBeCloseTo(0, 10);
    expect(evalPatch(p, 1, 0)).toMatchObject({ x: expect.closeTo(1, 10), y: expect.closeTo(0, 10) });
    expect(evalPatch(p, 1, 1)).toMatchObject({ x: expect.closeTo(1, 10), y: expect.closeTo(1, 10) });
    expect(evalPatch(p, 0, 1)).toMatchObject({ x: expect.closeTo(0, 10), y: expect.closeTo(1, 10) });
  });

  it('is the identity map on a square, so the interior is not warped', () => {
    const p = squarePatch();
    for (const [u, v] of [[0.5, 0.5], [0.25, 0.75], [0.1, 0.9]] as const) {
      const at = evalPatch(p, u, v);
      expect(at.x).toBeCloseTo(u, 6);
      expect(at.y).toBeCloseTo(v, 6);
    }
  });

  it('agrees with the tensor form when the interior points are where a flat patch puts them', () => {
    const coons = squarePatch();
    const tensor = squareTensor();
    for (const [u, v] of [[0.3, 0.2], [0.5, 0.5], [0.8, 0.9]] as const) {
      const a = evalPatch(coons, u, v);
      const b = evalPatch(tensor, u, v);
      expect(b.x).toBeCloseTo(a.x, 6);
      expect(b.y).toBeCloseTo(a.y, 6);
    }
  });

  // PDF reads the sixteen points as p00 p01 p02 p03 p13 p23 p33 p32 p31 p30
  // p20 p10 p11 p12 p22 p21, and a tensor patch whose interior is the one
  // PDF derives from a Coons patch's boundary draws that Coons patch.
  it('reads the interior points in PDF\'s order', () => {
    const coons: MeshPatch = {
      ...squarePatch(),
      points: patchPoints(squarePatch().points.map((pt, i) => ({ x: pt.x + [0, 0.2, -0.1, 0, 0.3, 0, 0, 0.1, 0, 0, -0.2, 0.4][i], y: pt.y + [0, -0.3, 0.1, 0.2, 0, 0.5, 0, 0, -0.2, 0, 0, 0.1][i] }))),
    };
    const order = ['00', '01', '02', '03', '13', '23', '33', '32', '31', '30', '20', '10'];
    const P = (i: number, j: number): MeshPoint => coons.points[order.indexOf(`${i}${j}`)];
    // Coons-equivalent interior point (i, j), from the corner it sits beside.
    const interior = (i: number, j: number): MeshPoint => {
      const r = (k: number) => (i === 1 ? k : 3 - k), c = (k: number) => (j === 1 ? k : 3 - k);
      const q = (a: number, b: number) => P(r(a), c(b));
      const f = (k: 'x' | 'y') => (-4 * q(0, 0)[k] + 6 * (q(0, 1)[k] + q(1, 0)[k]) - 2 * (q(0, 3)[k] + q(3, 0)[k])
        + 3 * (q(3, 1)[k] + q(1, 3)[k]) - q(3, 3)[k]) / 9;
      return { x: f('x'), y: f('y') };
    };
    const tensor: MeshPatch = { ...coons, points: patchPoints([...coons.points, interior(1, 1), interior(1, 2), interior(2, 2), interior(2, 1)]) };
    for (const [u, v] of [[0.3, 0.2], [0.5, 0.5], [0.8, 0.1], [0.15, 0.9]] as const) {
      const a = evalPatch(coons, u, v);
      const b = evalPatch(tensor, u, v);
      expect(b.x).toBeCloseTo(a.x, 9);
      expect(b.y).toBeCloseTo(a.y, 9);
    }
  });

  it('follows a bowed edge into the interior', () => {
    const p = squarePatch();
    const bowed: MeshPatch = {
      ...p,
      // Pull the two controls of the first edge (corner 0 → 1) downward.
      points: patchPoints(p.points.map((pt, i) => (i === 1 || i === 2 ? { x: pt.x, y: -0.5 } : pt))),
    };
    // The edge itself bows away from the square…
    expect(evalPatch(bowed, 0.5, 0).y).toBeLessThan(-0.3);
    // …and the interior follows, weighted toward that edge.
    expect(evalPatch(bowed, 0.5, 0.25).y).toBeLessThan(evalPatch(p, 0.5, 0.25).y);
    // The opposite edge is untouched.
    expect(evalPatch(bowed, 0.5, 1).y).toBeCloseTo(1, 6);
  });

  it('moves a tensor patch interior without moving its boundary', () => {
    const flat = squareTensor();
    const pinched: MeshPatch = {
      ...flat,
      points: patchPoints(flat.points.map((pt, i) => (i === 14 ? { x: 0.9, y: 0.9 } : pt))),
    };
    for (const [u, v] of [[0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1]] as const) {
      const a = evalPatch(flat, u, v);
      const b = evalPatch(pinched, u, v);
      expect(b.x).toBeCloseTo(a.x, 6);
      expect(b.y).toBeCloseTo(a.y, 6);
    }
    expect(evalPatch(pinched, 0.5, 0.5)).not.toEqual(evalPatch(flat, 0.5, 0.5));
  });
});

describe('cornerWeights', () => {
  it('gives a corner all the weight at its own (u,v)', () => {
    expect(cornerWeights(0, 0)).toEqual([1, 0, 0, 0]);
    expect(cornerWeights(1, 0)).toEqual([0, 1, 0, 0]);
    expect(cornerWeights(1, 1)).toEqual([0, 0, 1, 0]);
    expect(cornerWeights(0, 1)).toEqual([0, 0, 0, 1]);
  });

  it('sums to one everywhere, so a blend cannot gain or lose light', () => {
    for (const [u, v] of [[0.3, 0.7], [0.5, 0.5], [0.12, 0.34]] as const) {
      const sum = cornerWeights(u, v).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 12);
    }
  });
});

describe('patchBounds', () => {
  it('bounds the square tightly', () => {
    expect(patchBounds(squarePatch())).toMatchObject({
      x: expect.closeTo(0, 6), y: expect.closeTo(0, 6),
      width: expect.closeTo(1, 6), height: expect.closeTo(1, 6),
    });
  });

  it('follows the surface past a control point rather than out to it', () => {
    const p = squarePatch();
    const bowed: MeshPatch = {
      ...p,
      points: patchPoints(p.points.map((pt, i) => (i === 1 || i === 2 ? { x: pt.x, y: -1 } : pt))),
    };
    const box = patchBounds(bowed);
    // The control points sit at y = -1; the curve only reaches three quarters
    // of the way there, which is the whole reason this samples.
    expect(box.y).toBeGreaterThan(-1);
    expect(box.y).toBeLessThan(-0.6);
  });

  it('encloses a bowed edge whose extreme falls between grid samples', () => {
    const p = squarePatch();
    const points = p.points.map((pt) => ({ x: pt.x * 900, y: pt.y * 900 }));
    points[1] = { x: 300, y: -1000 };
    points[2] = { x: 600, y: 0 };
    const box = patchBounds({ ...p, points: patchPoints(points) });
    // y(t) = -3000 (1 - t)² t, lowest at t = 1/3.
    expect(box.y).toBeLessThanOrEqual(-4000 / 9);
    expect(box.y).toBeGreaterThan(-4000 / 9 - 5);
  });
});

describe('bicubicNet', () => {
  it('gives a Coons patch the interior that evaluates as the same surface', () => {
    const p = squarePatch();
    const points = p.points.map((pt, i) => ({ x: pt.x + 0.3 * Math.sin(i * 1.7), y: pt.y + 0.3 * Math.cos(i * 2.3) }));
    const coons: MeshPatch = { ...p, points: patchPoints(points) };
    const n = bicubicNet(coons);
    const tensor: MeshPatch = { ...p, points: patchPoints([...points, n[1][1], n[2][1], n[2][2], n[1][2]]) };
    for (const [u, v] of [[0.2, 0.7], [0.5, 0.5], [0.9, 0.1]]) {
      const a = evalPatch(coons, u, v), b = evalPatch(tensor, u, v);
      expect(b.x).toBeCloseTo(a.x, 9);
      expect(b.y).toBeCloseTo(a.y, 9);
    }
  });
});

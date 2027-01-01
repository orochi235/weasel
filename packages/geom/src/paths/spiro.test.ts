import { describe, expect, it } from 'vitest';
import {
  eulerAngleAt, eulerCurvatureAt, eulerPointAt, fitEulerSegment, placeEulerSegment,
} from './eulerSpiral';
import { solveSpiro, type SpiroKind, type SpiroPoint } from './spiro';

const pts = (kinds: SpiroKind | SpiroKind[], ...xy: [number, number][]): SpiroPoint[] =>
  xy.map(([x, y], i) => ({ x, y, kind: Array.isArray(kinds) ? kinds[i] : kinds }));

const TAU = Math.PI * 2;
const angleGap = (a: number, b: number) => Math.abs(a - b - TAU * Math.round((a - b) / TAU));

describe('fitEulerSegment', () => {
  it('fits a circular arc when the end angles mirror each other', () => {
    const fit = fitEulerSegment(0.4, -0.4);
    expect(fit.k1).toBeCloseTo(0, 9);
    expect(fit.k0).toBeCloseTo(-0.8, 12);
  });

  it('fits a circular arc turning nearly all the way round at the angles asked for', () => {
    const at = (175 * Math.PI) / 180;
    const seg = placeEulerSegment(fitEulerSegment(-at, at), { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(eulerAngleAt(seg, 0)).toBeCloseTo(-at, 6);
    expect(eulerAngleAt(seg, 1)).toBeCloseTo(at, 6);
    expect(eulerPointAt(seg, 1).x).toBeCloseTo(10, 6);
  });

  it('meets the tangents of a backward direction however its angles are written', () => {
    const pi = Math.PI;
    for (const [a, b] of [[-pi, pi], [pi, -pi], [pi, pi], [-pi, -pi], [-3.1, 3.12], [-3, pi]] as const) {
      const seg = placeEulerSegment(fitEulerSegment(a, b), { x: 0, y: 0 }, { x: 10, y: 0 });
      expect(angleGap(eulerAngleAt(seg, 0), a)).toBeLessThan(1e-6);
      expect(angleGap(eulerAngleAt(seg, 1), b)).toBeLessThan(1e-6);
      expect(eulerPointAt(seg, 1).x).toBeCloseTo(10, 6);
    }
  });

  it('reaches the far end when the arc is far longer than its chord', () => {
    const at = Math.PI - 1e-9;
    const seg = placeEulerSegment(fitEulerSegment(-at, at), { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(eulerPointAt(seg, 1).x).toBeCloseTo(10, 6);
  });

  it('leaves and arrives at the angles it was asked for', () => {
    const seg = placeEulerSegment(fitEulerSegment(0.7, 0.2), { x: 0, y: 0 }, { x: 100, y: 0 });
    expect(eulerAngleAt(seg, 0)).toBeCloseTo(0.7, 6);
    expect(eulerAngleAt(seg, 1)).toBeCloseTo(0.2, 6);
    const end = eulerPointAt(seg, 1);
    expect(end.x).toBeCloseTo(100, 6);
    expect(end.y).toBeCloseTo(0, 6);
  });
});

describe('solveSpiro', () => {
  it('lets a curve beside a point snapped onto its neighbor keep its own direction', () => {
    const segs = solveSpiro(pts('smooth', [0, -20], [0, -10], [0, 0], [0, 0], [0, 10]), false);
    expect(angleGap(eulerAngleAt(segs[1].spiral!, 1), Math.PI / 2)).toBeLessThan(1e-6);
    expect(angleGap(eulerAngleAt(segs[3].spiral!, 0), Math.PI / 2)).toBeLessThan(1e-6);
  });

  it('runs four smooth points of a square round a circle', () => {
    const segs = solveSpiro(pts('smooth', [100, 0], [0, 100], [-100, 0], [0, -100]), true);
    expect(segs).toHaveLength(4);
    for (const seg of segs) {
      for (let i = 0; i <= 10; i++) {
        const p = eulerPointAt(seg.spiral!, i / 10);
        expect(Math.hypot(p.x, p.y)).toBeCloseTo(100, 4);
      }
    }
  });

  it('carries tangent and curvature through every smooth point of an open curve', () => {
    const segs = solveSpiro(pts('smooth', [0, 0], [80, 60], [170, 20], [260, 90], [300, 200]), false);
    for (let i = 0; i + 1 < segs.length; i++) {
      const a = segs[i].spiral!;
      const b = segs[i + 1].spiral!;
      expect(angleGap(eulerAngleAt(a, 1), eulerAngleAt(b, 0))).toBeLessThan(1e-7);
      expect(Math.abs(eulerCurvatureAt(a, 1) - eulerCurvatureAt(b, 0))).toBeLessThan(1e-8);
    }
    // The free ends straighten out.
    expect(Math.abs(eulerCurvatureAt(segs[0].spiral!, 0))).toBeLessThan(1e-8);
    expect(Math.abs(eulerCurvatureAt(segs.at(-1)!.spiral!, 1))).toBeLessThan(1e-8);
  });

  it('lets a corner break the tangent', () => {
    const segs = solveSpiro(pts(['smooth', 'smooth', 'corner', 'smooth', 'smooth'],
      [0, 0], [60, 50], [120, 0], [180, 50], [240, 0]), false);
    expect(angleGap(eulerAngleAt(segs[1].spiral!, 1), eulerAngleAt(segs[2].spiral!, 0))).toBeGreaterThan(0.5);
    expect(Math.abs(eulerCurvatureAt(segs[1].spiral!, 1))).toBeLessThan(1e-8);
    expect(Math.abs(eulerCurvatureAt(segs[2].spiral!, 0))).toBeLessThan(1e-8);
  });

  it('draws collinear points as a straight line', () => {
    const segs = solveSpiro(pts('smooth', [0, 0], [50, 50], [100, 100]), false);
    for (const seg of segs) {
      expect(Math.abs(seg.spiral!.k0)).toBeLessThan(1e-9);
      expect(Math.abs(seg.spiral!.k1)).toBeLessThan(1e-9);
    }
  });

  it('runs a straight segment into a left point and leaves along its line', () => {
    const segs = solveSpiro(pts(['corner', 'left', 'smooth', 'smooth'], [0, 0], [100, 0], [180, 60], [200, 160]), false);
    expect(segs[0].spiral).toBeNull();
    expect(angleGap(eulerAngleAt(segs[1].spiral!, 0), 0)).toBeLessThan(1e-7);
  });

  it('runs the curve arriving at a right point into the straight segment leaving it', () => {
    const segs = solveSpiro(pts(['smooth', 'smooth', 'right', 'corner'], [0, 160], [20, 60], [100, 0], [200, 0]), false);
    expect(segs[2].spiral).toBeNull();
    expect(angleGap(eulerAngleAt(segs[1].spiral!, 1), 0)).toBeLessThan(1e-7);
  });

  it('closes two points with the segment back to the first', () => {
    const segs = solveSpiro(pts(['left', 'right'], [0, 0], [100, 0]), true);
    expect(segs).toHaveLength(2);
    expect(segs[1]).toMatchObject({ from: { x: 100, y: 0 }, to: { x: 0, y: 0 }, spiral: null });
    expect(angleGap(eulerAngleAt(segs[0].spiral!, 1), Math.PI)).toBeLessThan(1e-7);
  });
});


it('continues through coincident smooth points in open contours and across a closed seam', () => {
  for (const [points, closed, into, zero, out] of [
    [pts('smooth', [0, 0], [100, 0], [100, 0], [100, 100]), false, 0, 1, 2],
    [pts('smooth', [0, 0], [100, 0], [0, 100], [0, 0]), true, 2, 3, 0],
  ] as const) {
    const segments = solveSpiro(points, closed);
    const a = segments[into].spiral!, b = segments[out].spiral!;
    expect(segments[zero].spiral).toBeNull();
    expect(angleGap(eulerAngleAt(a, 1), eulerAngleAt(b, 0))).toBeLessThan(1e-6);
    expect(eulerCurvatureAt(a, 1)).toBeCloseTo(eulerCurvatureAt(b, 0), 6);
  }
  expect(solveSpiro(pts('smooth', [1, 2], [1, 2], [1, 2]), true).map(({ spiral }) => spiral))
    .toEqual([null, null, null]);
});

it('keeps straight-side constraints across coincident points', () => {
  const middle = { x: 10, y: 0, kind: 'right' } as const;
  const duplicate = { ...middle, kind: 'smooth' } as const;
  const head = { x: 0, y: 0, kind: 'smooth' } as const;
  const tail = [{ x: 20, y: 10, kind: 'smooth' }, { x: 30, y: 10, kind: 'smooth' }] as const;
  for (const join of [[middle, duplicate], [duplicate, middle]]) {
    const solved = solveSpiro([head, ...join, ...tail], false);
    expect(solved[1].spiral).toBeNull();
    expect(solved[2].spiral).toBeNull();
  }
});

it('keeps G4 continuity when a smooth point shares the join', () => {
  const head = { x: 0, y: 0, kind: 'smooth' } as const;
  const join = { x: 100, y: 100, kind: 'g4' } as const;
  const tail = { x: 200, y: 0, kind: 'smooth' } as const;
  const expected = solveSpiro([head, join, tail], false);
  const smooth = { ...join, kind: 'smooth' } as const;
  for (const pair of [[join, smooth], [smooth, join]]) {
    const solved = solveSpiro([head, ...pair, tail], false);
    expect(solved[0].spiral?.k3).toBeCloseTo(expected[0].spiral!.k3, 8);
    expect(solved[2].spiral?.k3).toBeCloseTo(expected[1].spiral!.k3, 8);
  }
});

it('keeps the authored angle between two forced straight sides', () => {
  const solved = solveSpiro([
    { x: 0, y: 0, kind: 'right' }, { x: 100, y: 0, kind: 'smooth' }, { x: 100, y: 100, kind: 'left' },
  ], false);
  expect(solved.map(({ spiral }) => spiral)).toEqual([null, null]);
});

it('composes every pair of coincident kinds in either order and across a closed seam', () => {
  const kinds = ['smooth', 'g4', 'corner', 'left', 'right'] as const;
  const a = { x: 0, y: 0, kind: 'smooth' } as const;
  const b = { x: 100, y: 0, kind: 'smooth' } as const;
  const c = { x: 50, y: -60, kind: 'smooth' } as const;
  const p = { x: 50, y: 60 } as const;
  const solve = (first: SpiroKind, second: SpiroKind, placement: 'open' | 'closed' | 'seam') => {
    const one = { ...p, kind: first }, two = { ...p, kind: second };
    const points = placement === 'seam' ? [one, b, c, a, two] : [a, one, two, b, c];
    return solveSpiro(points, placement !== 'open').filter(({ from, to }) => from.x !== to.x || from.y !== to.y);
  };
  for (const left of kinds) for (const right of kinds) {
    for (const placement of ['open', 'closed', 'seam'] as const) {
      const joined = solve(left, right, placement);
      const swapped = solve(right, left, placement);
      for (const [i, { from, to, spiral }] of joined.entries()) {
        if ((left === 'left' || right === 'left') && to.y === p.y) expect(spiral).toBeNull();
        if ((left === 'right' || right === 'right') && from.y === p.y) expect(spiral).toBeNull();
        const other = swapped[i].spiral;
        expect(spiral && [spiral.k0, spiral.k1, spiral.k2, spiral.k3])
          .toEqual(other && [other.k0, other.k1, other.k2, other.k3]);
      }
    }
  }
});

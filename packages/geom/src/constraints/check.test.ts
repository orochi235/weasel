import { describe, expect, it } from 'vitest';
import { collapsedBy, unsatisfiedConstraints } from './check';
import { conflictingPathConstraints } from './pathsCheck';
import { pathFromD } from '../paths/pathFromD';
import { constraintApplies } from './points';
import type { ConstraintPoint } from './points';
import type { ConstraintProjection } from './projection';
import { solveConstraints } from './solve';
import type { PathConstraint } from './types';

const P = (x: number, y: number): ConstraintPoint => ({ x, y });

describe('collapsedBy, through solveConstraints', () => {
  it('exempts anchors joined through a chain of coincident constraints', () => {
    const constraints: PathConstraint[] = [
      { kind: 'coincident', anchors: [0, 1] },
      { kind: 'coincident', anchors: [1, 2] },
      { kind: 'horizontal', segment: [0, 2] },
    ];
    const r = solveConstraints([P(0, 0), P(5, 3), P(10, 7)], constraints);
    expect(r.unsatisfied).toEqual([]);
    expect(r.converged).toBe(true);
  });

  it('does not exempt a pair joined only by a skipped coincident', () => {
    const constraints: PathConstraint[] = [
      { kind: 'coincident', anchors: [0, 1] },
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    const r = solveConstraints([P(0, 0), P(10, 7)], constraints, { skip: [0] });
    expect(r.unsatisfied).toEqual(expect.arrayContaining([1, 2]));
    expect(r.converged).toBe(false);
  });
});

describe('non-finite values', () => {
  it('reports a NaN length as unsatisfied and still solves the rest', () => {
    const constraints: PathConstraint[] = [
      { kind: 'length', segment: [0, 1], length: NaN },
      { kind: 'horizontal', segment: [1, 2] },
    ];
    const r = solveConstraints([P(0, 0), P(10, 5), P(20, 0)], constraints);
    expect(r.unsatisfied).toEqual([0]);
    expect(r.points[1].y).toBeCloseTo(r.points[2].y, 6);
  });
});

describe('held anchors', () => {
  it('stay put when the only constraint failing is one that cannot apply', () => {
    const constraints: PathConstraint[] = [
      { kind: 'tangent', anchor: 2 },
      { kind: 'horizontal', segment: [0, 1] },
    ];
    const r = solveConstraints([P(0, 10), P(100, 0), P(50, 50)], constraints, { held: [0] });
    expect(r.converged).toBe(false);
    expect(r.unsatisfied).toEqual([0]);
    expect(r.points[0]).toEqual(P(0, 10));
    expect(r.points[1].y).toBeCloseTo(10, 6);
  });
});

describe('unsatisfiedConstraints with float32', () => {
  const pts = [P(100000, 100000), P(100030, 100040)];
  const off = (by: number): PathConstraint[] => [{ kind: 'length', segment: [0, 1], length: 50 + by }];

  it('allows the rounding float32 storage puts into a residual', () => {
    expect(unsatisfiedConstraints(pts, off(0.003))).toEqual([0]);
    expect(unsatisfiedConstraints(pts, off(0.003), { float32: true })).toEqual([]);
  });

  it('still reports a constraint off by more than storage can explain', () => {
    expect(unsatisfiedConstraints(pts, off(0.1), { float32: true })).toEqual([0]);
  });

  it('allows no rounding that cancels, as an anchor read through two views of its path does', () => {
    // The length between two views of one anchor is the views' offset, 10, however its x was rounded.
    const views = [[null, { scale: { x: 1, y: 1 }, offset: { x: 10, y: 0 } }]];
    const at = (length: number): PathConstraint[] => [{ kind: 'length', segment: [0, 0], length }];
    expect(unsatisfiedConstraints([P(40000, 0)], at(10.002), { float32: true, projections: views })).toEqual([0]);
    expect(unsatisfiedConstraints([P(40000, 0)], at(10), { float32: true, projections: views })).toEqual([]);
  });
});

describe('collapsedBy over long chains', () => {
  it('checks a satisfied drawing joined by a very long coincident chain without overflowing', () => {
    const n = 50000;
    const points = Array.from({ length: n }, () => P(0, 0));
    const constraints: PathConstraint[] = Array.from({ length: n - 1 }, (_, i) => ({ kind: 'coincident', anchors: [i, i + 1] }));
    constraints.push({ kind: 'horizontal', segment: [0, 1] });
    const r = solveConstraints(points, constraints);
    expect(r.converged).toBe(true);
  });
});

describe('collapsedBy on short segments', () => {
  it('reports a segment longer than the tolerance that horizontal and vertical collapsed', () => {
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    const r = solveConstraints([P(0, 0), P(0.005, 0)], constraints);
    expect(r.converged).toBe(false);
  });
});

describe('constraintApplies', () => {
  it('refuses a negative length, and does not count it as joining its anchors', () => {
    const negative: PathConstraint = { kind: 'length', segment: [0, 1], length: -5 };
    expect(constraintApplies(negative, [P(0, 0), P(10, 7)])).toBe(false);
    const r = solveConstraints([P(0, 0), P(10, 7)], [
      negative,
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ]);
    expect(r.unsatisfied).toEqual([0, 1, 2]);
  });
});

describe('a point array with a missing slot', () => {
  const sparse = (): ConstraintPoint[] => {
    const points: ConstraintPoint[] = [];
    points[1] = P(10, 0);
    return points;
  };
  const coincident: PathConstraint = { kind: 'coincident', anchors: [0, 1] };

  it('reports a constraint naming the missing anchor as one that cannot apply', () => {
    expect(constraintApplies(coincident, sparse())).toBe(false);
    expect(unsatisfiedConstraints(sparse(), [coincident])).toEqual([0]);
    expect(solveConstraints(sparse(), [coincident]).unsatisfied).toEqual([0]);
  });
});

describe('a two-row residual', () => {
  it('is judged by its length, as a fixed anchor is', () => {
    const points = [P(0, 0), P(0.0009, 0.0009)];
    expect(unsatisfiedConstraints(points, [{ kind: 'coincident', anchors: [0, 1] }])).toEqual([0]);
    expect(unsatisfiedConstraints(points, [{ kind: 'fixed', anchor: 1 }], { reference: [undefined, P(0, 0)] })).toEqual([0]);
    expect(unsatisfiedConstraints([P(-0.0009, 0.0009), P(-10, -10), P(10, 10)], [
      { kind: 'onPath', anchor: 0, segment: [1, 2] },
    ])).toEqual([0]);
  });
});

describe('collapsedBy on a curved segment', () => {
  it('lets an onPath hold on a cubic whose ends met but whose handles still give it extent', () => {
    const points: ConstraintPoint[] = [
      { x: 0, y: 0, outHandle: { x: 0, y: 10 } },
      { x: 10, y: 0, inHandle: { x: 10, y: 10 } },
      P(5, 7.5),
    ];
    const r = solveConstraints(points, [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'onPath', anchor: 2, segment: [0, 1] },
    ], { reference: [P(0, 0), P(0, 0)] });
    expect(r.unsatisfied).toEqual([]);
    expect(r.converged).toBe(true);
  });
});

describe('constraints read through a reference frame', () => {
  const at = (sx: number, sy: number, ox: number, oy: number): ConstraintProjection => ({ scale: { x: sx, y: sy }, offset: { x: ox, y: oy } });
  it('takes a coincidence through maps that move nothing as one without maps', () => {
    const constraints: PathConstraint[] = [{ kind: 'horizontal', segment: [0, 1] }, { kind: 'coincident', anchors: [0, 1] }];
    const same = at(2, 3, 5, 7);
    for (const maps of [[], [null, null], [at(1, 1, 0, 0), at(1, 1, 0, 0)], [same, same]]) {
      const r = solveConstraints([P(0, 0), P(100, 10)], constraints, { projections: [undefined, maps] });
      expect(r.unsatisfied).toEqual([]);
    }
  });

  it('still counts a world collapse when the anchors were only meant to meet through different maps', () => {
    // Met in the frame, the anchors are 10 apart in the world; `vertical` and `horizontal` shrink that to nothing.
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] }, { kind: 'vertical', segment: [0, 1] }, { kind: 'coincident', anchors: [0, 1] },
    ];
    const r = solveConstraints([P(0, 0), P(10, 0)], constraints, { projections: [undefined, undefined, [null, at(1, 1, -10, 0)]] });
    expect(r.converged).toBe(false);
  });

  it('measures every kind of segment in the frame, and solves it there', () => {
    // The frame doubles the first path and mirrors the second, so what holds in the world does not hold there.
    const [a, b] = [at(2, 1, 5, 0), at(-1, 3, 0, 40)];
    const points = [P(0, 0), P(10, 4), P(3, 20), P(25, 31)];
    const seen = (pts: { x: number; y: number }[], maps: (ConstraintProjection | null)[]) =>
      pts.map((p, i) => ({ x: p.x * maps[i]!.scale.x + maps[i]!.offset.x, y: p.y * maps[i]!.scale.y + maps[i]!.offset.y }));
    const four: PathConstraint[] = (['parallel', 'perpendicular', 'equalLength'] as const).map((kind) => ({ kind, segments: [[0, 1], [2, 3]] }));
    const two: PathConstraint[] = [
      { kind: 'horizontal', segment: [1, 2] }, { kind: 'vertical', segment: [1, 2] }, { kind: 'length', segment: [1, 2], length: 30 },
    ];
    for (const c of [...four, ...two]) {
      const maps = c.kind in { horizontal: 1, vertical: 1, length: 1 } ? [a, b] : [a, a, b, b];
      const r = solveConstraints(points, [c], { projections: [maps] });
      expect(r.converged, c.kind).toBe(true);
      expect(unsatisfiedConstraints(seen(r.points, [a, a, b, b]), [c]), c.kind).toEqual([]);
    }
  });
});

describe('unsatisfiedConstraints on a tangent read through a view', () => {
  const anchor: ConstraintPoint = { x: 0, y: 0, inHandle: { x: -10, y: 0 }, outHandle: { x: 10, y: 0.0005 } };
  const tangent: PathConstraint[] = [{ kind: 'tangent', anchor: 0 }];

  it('measures the miss as the view magnifies it', () => {
    expect(unsatisfiedConstraints([anchor], tangent)).toEqual([]);
    const fourfold = { scale: { x: 4, y: 4 }, offset: { x: 0, y: 0 } };
    expect(unsatisfiedConstraints([anchor], tangent, { projections: [[fourfold]] })).toEqual([0]);
  });

  it('turns the handles as a view scaling its axes apart does', () => {
    const tall = { scale: { x: 1, y: 100 }, offset: { x: 0, y: 0 } };
    expect(unsatisfiedConstraints([anchor], tangent, { projections: [[tall]] })).toEqual([0]);
    const level = { ...anchor, outHandle: { x: 10, y: 0 } };
    expect(unsatisfiedConstraints([level], tangent, { projections: [[tall]] })).toEqual([]);
  });

  it('judges a handle collapsed by its length in the view', () => {
    const was: ConstraintPoint = { x: 0, y: 0, inHandle: { x: -0.5, y: 0 }, outHandle: { x: 1, y: 0 } };
    const now: ConstraintPoint = { ...was, inHandle: { x: -0.0005, y: 0 } };
    expect(collapsedBy([was], [now], tangent, new Set())).toEqual([0]);
    const fourfold = { scale: { x: 4, y: 4 }, offset: { x: 0, y: 0 } };
    expect(collapsedBy([was], [now], tangent, new Set(), [[fourfold]])).toEqual([]);
  });
});

const view = (sx: number, sy: number, dx = 0): ConstraintProjection =>
  ({ scale: { x: sx, y: sy }, offset: { x: dx, y: 0 } });


it('does not infer a world meeting along a flattened axis', () => {
  expect(collapsedBy([P(0, 0), P(0, 10)], [P(0, 0), P(0, 0)], [
    { kind: 'coincident', anchors: [0, 1] },
    { kind: 'horizontal', segment: [0, 1] },
  ], new Set(), [[view(1, 0), view(1, 0)]])).toEqual([1]);
});


it.each([1, -1])('composes intended meetings through translated readings at scale %s', (scale) => {
  expect(collapsedBy([P(0, 0), P(10, 0), P(2, 0)], [P(0, 0), P(10, 0), P(0, 0)], [
    { kind: 'coincident', anchors: [0, 1] },
    { kind: 'length', length: 0, segment: [1, 2] },
    { kind: 'horizontal', segment: [0, 2] },
  ], new Set(), [[undefined, view(scale, 1, -10 * scale)], [undefined, view(scale, 1, 10)]])).toEqual([]);
});


it('checks storage rounding in each coincidence residual axis', () => {
  expect(unsatisfiedConstraints([P(0, 32768), P(Math.fround(0.003), 32768)], [
    { kind: 'coincident', anchors: [0, 1] },
  ], { float32: true })).toEqual([0]);
});


it('allows storage rounding at a fixed reference', () => {
  expect(unsatisfiedConstraints([P(32768, 0)], [{ kind: 'fixed', anchor: 0 }], {
    float32: true, reference: [P(32768.0015, 0)],
  })).toEqual([]);
});


it.each([false, true])('counts physical controls once in onPath rounding (cubic %s)', (cubic) => {
  const y = cubic ? 1e6 : 40000;
  const a = cubic ? { ...P(0, y), outHandle: P(25, y) } : P(0, y);
  const b = cubic ? { ...P(100, y), inHandle: P(75, y) } : P(100, y);
  expect(unsatisfiedConstraints([a, b, P(50, y + (cubic ? 0.125 : 0.0078125))], [
    { kind: 'onPath', anchor: 2, segment: [0, 1] },
  ], { float32: true })).toEqual([0]);
});


it('allows a tangent miss caused by storing its handles far from the origin', () => {
  expect(unsatisfiedConstraints([{
    ...P(0, 1e6), inHandle: P(-10, 1e6 - 0.125), outHandle: P(20, 1e6 + 0.3125),
  }], [{ kind: 'tangent', anchor: 0 }], { float32: true })).toEqual([]);
});

it('carries the signed residual already present in a stored reference', () => {
  const horizontal: PathConstraint[] = [{ kind: 'horizontal', segment: [0, 1] }];
  const options = (dy: number) => ({
    float32: true, referenceFrom: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
    reference: [{ x: 0, y: 1e6 }, { x: 10, y: 1e6 + dy }],
  });
  const moved = (dy: number) => [{ x: 0, y: 0 }, { x: 10, y: dy }];
  expect(unsatisfiedConstraints(moved(0.05), horizontal, options(0))).toEqual([0]);
  expect(unsatisfiedConstraints(moved(0.0625), horizontal, options(0.0625))).toEqual([]);
  expect(unsatisfiedConstraints(moved(-0.0625), horizontal, options(0.0625))).toEqual([0]);
});

it.each([0, 0.0005, 1])('checks tangent collapse when the other handle has length %s', (length) => {
  const was = { x: 0, y: 0, inHandle: P(-length, 0), outHandle: P(0, 10) };
  const now = { ...was, outHandle: P(0, 0) };
  expect(collapsedBy([was], [now], [{ kind: 'tangent', anchor: 0 }], new Set())).toEqual(length === 0 ? [] : [0]);
});

it.each(['parallel', 'perpendicular'] as const)('ignores %s collapse when one segment was already collapsed', (kind) => {
  const was = [P(0, 0), P(0, 0), P(5, 0), P(10, 0)];
  const now = [P(0, 0), P(0, 0), P(5, 0), P(5, 0)];
  expect(collapsedBy(was, now, [{ kind, segments: [[0, 1], [2, 3]] }], new Set())).toEqual([]);
});

it('accepts an on-path parameter within the rounding box even when weighted distance misses it', () => {
  const points = [P(1_049_999, -0.00255), P(1_050_001, 0.00545), P(1_050_000, 0)];
  const constraint = { kind: 'onPath', anchor: 2, segment: [0, 1] } as const;
  expect(unsatisfiedConstraints(points, [constraint], { float32: true })).toEqual([]);
  expect(unsatisfiedConstraints(points, [constraint])).toEqual([0]);
});

it('keeps the fixed reference of the slot named by a constraint on a repeated path', () => {
  const line = pathFromD('M0 0H10');
  const constraints = [
    { kind: 'fixed', anchor: 2 },
    { kind: 'fixed', anchor: 1 },
    { kind: 'horizontal', segment: [0, 1] },
  ] as const;
  expect(conflictingPathConstraints([line, line], constraints, { reference: [P(0, 0), P(10, 0), P(0, 10)] }))
    .toEqual([0, 1, 2]);
});

it.each([0, 10])('checks two fixed slot references to the same stored anchor (second y = %s)', (y) => {
  const line = pathFromD('M0 0H10');
  const constraints = [{ kind: 'fixed', anchor: 0 }, { kind: 'fixed', anchor: 2 }] as const;
  expect(conflictingPathConstraints([line, line], constraints, { reference: [P(0, 0), undefined, P(0, y)] }))
    .toEqual(y === 0 ? [] : [0, 1]);
});

it('solves a projected on-path constraint when a tangent is already degenerate', () => {
  const a = { ...P(0, 0), inHandle: P(0, 0), outHandle: P(0, 10) };
  const constraints = [
    { kind: 'fixed', anchor: 0 },
    { kind: 'fixed', anchor: 1 },
    { kind: 'fixed', anchor: 2 },
    { kind: 'tangent', anchor: 0 },
    { kind: 'onPath', anchor: 2, segment: [0, 1] },
  ] as const;
  const result = solveConstraints([a, P(10, 0), P(5, 0)], constraints, {
    projections: [undefined, undefined, undefined, undefined, [undefined, view(0, 1), undefined]],
  });
  expect(result.converged).toBe(true);
  expect(result.points[0].outHandle?.y).toBeCloseTo(0, 6);
});

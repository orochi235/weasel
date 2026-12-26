import { describe, expect, it } from 'vitest';
import { PathBuilder, polygonFromPoints } from '../paths/builder';
import type { PolygonPath } from '../path';
import { unsatisfiedConstraints } from './check';
import { pathAnchorPoints } from './pathConstraints';
import { constraintFitsPaths, unsatisfiedPathConstraints } from './pathsCheck';
import type { PathConstraint } from './types';

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]) as PolygonPath;
const segment = (x: number, y: number, dx: number, dy: number) =>
  new PathBuilder().moveTo(x, y).lineTo(x + dx, y + dy).build() as PolygonPath;

describe('unsatisfiedPathConstraints', () => {
  it('fails an onPath whose two anchors no segment joins, though its anchor sits between them', () => {
    const at = segment(50, 50, 10, 0);
    const diagonal: PathConstraint = { kind: 'onPath', anchor: 0, segment: [2, 4] };
    expect(unsatisfiedPathConstraints([at, square()], [diagonal])).toEqual([0]);
    expect(constraintFitsPaths([at, square()], diagonal)).toBe(false);
    const onEdge = segment(50, 0, 0, -10);
    // The bottom edge named either way round, and the closing edge.
    expect(unsatisfiedPathConstraints([onEdge, square()], [
      { kind: 'onPath', anchor: 0, segment: [2, 3] }, { kind: 'onPath', anchor: 0, segment: [3, 2] },
    ])).toEqual([]);
    expect(constraintFitsPaths([onEdge, square()], { kind: 'onPath', anchor: 0, segment: [5, 2] })).toBe(true);
    // The end of one path and the start of the next are numbered together, but nothing joins them.
    expect(constraintFitsPaths([onEdge, square()], { kind: 'onPath', anchor: 0, segment: [1, 2] })).toBe(false);
  });

  it('sizes the rounding it allows from what each path stores, not from where it lies', () => {
    const far = segment(1e8, 0, 20, 0);
    expect(far.origin).toBeDefined();
    expect(unsatisfiedPathConstraints([far], [{ kind: 'length', segment: [0, 1], length: 21 }])).toEqual([0]);
    expect(unsatisfiedPathConstraints([far], [{ kind: 'length', segment: [0, 1], length: 20 }])).toEqual([]);
  });

  /** An open cubic from anchor 0 to anchor 1 with handles of different heights, and an anchor 2 to put on it. */
  const cubic = (x: number, y: number) =>
    new PathBuilder().moveTo(0, 0).curveTo(10, -60, 70, -20, 100, 0).moveTo(x, y).lineTo(x, y - 30).build() as PolygonPath;

  it('measures an onPath named against the run on the curve drawn, its handles read the way the path runs', () => {
    // (42.5, -30) is the cubic at t = 0.5; the chord, which reading the handles the wrong way gives, misses it.
    expect(unsatisfiedPathConstraints([cubic(42.5, -30)], [{ kind: 'onPath', anchor: 2, segment: [1, 0] }])).toEqual([]);
    expect(unsatisfiedPathConstraints([cubic(42.5, -30)], [{ kind: 'onPath', anchor: 2, segment: [0, 1] }])).toEqual([]);
    expect(unsatisfiedPathConstraints([cubic(50, 0)], [{ kind: 'onPath', anchor: 2, segment: [1, 0] }])).toEqual([0]);
  });

  it('swaps the segment ends\' projections with the ends themselves', () => {
    // Anchor 0 read 8 lower: the drawn curve at t = 0.25 is then at (15.625, -21.375).
    const lower = { scale: { x: 1, y: 1 }, offset: { x: 0, y: 8 } };
    const path = cubic(15.625, -21.375);
    expect(unsatisfiedPathConstraints([path], [{ kind: 'onPath', anchor: 2, segment: [1, 0] }], { projections: [[null, null, lower]] }))
      .toEqual([]);
    expect(unsatisfiedPathConstraints([path], [{ kind: 'onPath', anchor: 2, segment: [0, 1] }], { projections: [[null, lower, null]] }))
      .toEqual([]);
    // Reading anchor 1 lower instead draws another curve, which misses the anchor.
    expect(unsatisfiedConstraints(pathAnchorPoints(path), [{ kind: 'onPath', anchor: 2, segment: [0, 1] }], { projections: [[null, null, lower]] }))
      .toEqual([0]);
  });
});

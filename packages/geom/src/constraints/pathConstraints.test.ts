import { describe, expect, it } from 'vitest';
import { PathBuilder, polygonFromPoints } from '../paths/builder';
import { deleteAnchorsAt, insertAnchorOnSegment, moveHandleTo, openSubpathAt, translateAnchorBy } from '../paths/anchorEdits';
import { editAnchorSetTracked } from '../paths/anchorOrigins';
import { pathToAnchors } from '../paths/anchors';
import { joinSubpathEnds } from '../paths/joinAnchors';
import { pathFromD } from '../paths/pathFromD';
import { reverseSubpaths } from '../paths/pathStructure';
import { PATH_L, PATH_M, PATH_Z } from '../commands';
import type { PolygonPath } from '../path';
import { unsatisfiedConstraints } from './check';
import { pathAnchorPoints, anchorsBefore, segmentBetween, solvePathConstraints, withAnchorPoints } from './pathConstraints';
import { constrainPathEdit } from './pathsEdit';
import { unsatisfiedPathConstraints } from './pathsCheck';
import { remapConstraints } from './remap';
import type { PathConstraint } from './types';
import type { ConstraintPoint } from './points';

const PARALLELOGRAM: PathConstraint[] = [
  { kind: 'parallel', segments: [[0, 1], [3, 2]] },
  { kind: 'parallel', segments: [[1, 2], [0, 3]] },
];

const square = () => polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]) as PolygonPath;

function drag(path: PolygonPath, anchor: number, dx: number, dy: number) {
  return editAnchorSetTracked(path, (set) => {
    translateAnchorBy(set, anchor, dx, dy);
  })!;
}

const crossOf = (p: { x: number; y: number }[], [a, b]: readonly number[], [c, d]: readonly number[]) =>
  (p[b].x - p[a].x) * (p[d].y - p[c].y) - (p[b].y - p[a].y) * (p[d].x - p[c].x);

describe('solvePathConstraints', () => {
  it('carries a moved anchor’s handles with it', () => {
    const path = new PathBuilder().moveTo(0, 0).curveTo(20, -20, 80, 30, 100, 10).build() as PolygonPath;
    const r = solvePathConstraints(path, [{ kind: 'horizontal', segment: [0, 1] }], { held: [0] });
    expect(r.converged).toBe(true);
    const [a, b] = pathToAnchors(r.path).anchors[0];
    expect(b.y).toBeCloseTo(0, 3);
    expect(b.inHandle!.y).toBeCloseTo(20, 3);
    expect(a.outHandle).toEqual({ x: 20, y: -20 });
  });

  it('accepts the same stored rounding as the path checker by default', () => {
    const path = new PathBuilder().setOrigin(0, 0).moveTo(0, 40000).lineTo(100, 40000.00390625).build();
    const constraints: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'horizontal', segment: [0, 1] },
    ];
    expect(unsatisfiedPathConstraints([path], constraints)).toEqual([]);
    const result = solvePathConstraints(path, constraints);
    expect(result.converged).toBe(true);
    expect(result.unsatisfied).toEqual([]);
    expect(result.path).toBe(path);
    expect(solvePathConstraints(path, constraints, { float32: false }).unsatisfied).toEqual([2]);
  });

  it('returns the same path when nothing moves', () => {
    const path = square();
    expect(solvePathConstraints(path, PARALLELOGRAM).path).toBe(path);
  });
});

describe('constrainPathEdit', () => {
  it('keeps a parallelogram one under a corner drag, the corner under the pointer', () => {
    const before = square();
    const edit = drag(before, 2, 40, 10);
    const r = constrainPathEdit(before, edit.path, PARALLELOGRAM, { origins: edit.origins });
    expect(r.converged).toBe(true);
    const pts = pathAnchorPoints(r.path);
    expect(Math.abs(crossOf(pts, [0, 1], [3, 2]))).toBeLessThan(0.05);
    expect(Math.abs(crossOf(pts, [1, 2], [0, 3]))).toBeLessThan(0.05);
    expect(Math.hypot(pts[2].x - 140, pts[2].y - 110)).toBeLessThan(1);
  });

  it('holds a fixed anchor where it was, even when the edit dragged it', () => {
    const before = square();
    const constraints: PathConstraint[] = [{ kind: 'fixed', anchor: 0 }, { kind: 'horizontal', segment: [0, 1] }];
    const edit = drag(before, 0, 25, 25);
    const r = constrainPathEdit(before, edit.path, constraints, { origins: edit.origins });
    expect(r.converged).toBe(true);
    const pts = pathAnchorPoints(r.path);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts[1].y).toBeCloseTo(0, 3);
  });

  it('leaves a constraint that already conflicted out of the solve, and reports it', () => {
    const before = square();
    // Segment 0→1 is horizontal, so `vertical` on it cannot hold alongside.
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [0, 1] },
    ];
    const edit = drag(before, 1, 0, 30);
    const r = constrainPathEdit(before, edit.path, constraints, { origins: edit.origins });
    expect(r.converged).toBe(true);
    expect(r.unsatisfied).toEqual([1]);
    const pts = pathAnchorPoints(r.path);
    expect(pts[0].y).toBeCloseTo(pts[1].y, 3);
  });

  it('renumbers constraints through a delete and drops the ones on the deleted anchor', () => {
    const before = polygonFromPoints([
      { x: 0, y: 0 }, { x: 50, y: -20 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 },
    ]) as PolygonPath;
    const edit = editAnchorSetTracked(before, (set) => deleteAnchorsAt(set, [1]))!;
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [3, 4] },
      { kind: 'length', segment: [0, 1], length: 10 },
    ];
    const r = constrainPathEdit(before, edit.path, constraints, { origins: edit.origins });
    expect(r.constraints).toEqual([{ kind: 'horizontal', segment: [2, 3] }]);
  });

  it('turns the other handle of a tangent anchor when one is dragged, and leaves the dragged one', () => {
    const before = new PathBuilder().moveTo(0, 0).curveTo(20, -20, 60, -20, 80, 0).curveTo(100, 20, 140, 20, 160, 0)
      .build() as PolygonPath;
    const edit = editAnchorSetTracked(before, (set) => {
      moveHandleTo(set, 1, 'out', 100, 40, true);
    })!;
    const r = constrainPathEdit(before, edit.path, [{ kind: 'tangent', anchor: 1 }], { origins: edit.origins });
    expect(r.converged).toBe(true);
    const [, a] = pathToAnchors(r.path).anchors[0];
    expect(a.outHandle).toEqual({ x: 100, y: 40 });
    const p = { x: a.inHandle!.x - 80, y: a.inHandle!.y };
    const q = { x: 20, y: 40 };
    expect(Math.abs(p.x * q.y - p.y * q.x) / Math.hypot(p.x, p.y)).toBeLessThan(1e-3);
    expect(p.x * q.x + p.y * q.y).toBeLessThan(0);
    expect({ x: a.x, y: a.y }).toEqual({ x: 80, y: 0 });
  });

  it('leaves a handle that only rode with its translated anchor free to turn, despite float32 rounding', () => {
    // Anchor 1 sits just past 1024 and its in handle just short of it, so the two round differently when moved.
    const X = 1024.01;
    const before = new PathBuilder().moveTo(X - 80, 0).curveTo(X - 60, -20, X - 20, -20, X, 0)
      .curveTo(X + 20, 20, X + 60, 20, X + 80, 0).build() as PolygonPath;
    const edit = editAnchorSetTracked(before, (set) => {
      translateAnchorBy(set, 1, 0.013, 0);
      moveHandleTo(set, 1, 'out', X + 40, 40, true);
    })!;
    const r = constrainPathEdit(before, edit.path, [{ kind: 'tangent', anchor: 1 }], { origins: edit.origins });
    expect(r.converged).toBe(true);
    const [, a] = pathToAnchors(r.path).anchors[0];
    expect(a.outHandle).toEqual(pathToAnchors(edit.path).anchors[0][1].outHandle);
  });

  it('returns the path itself when the solve moves nothing, even where a handle\'s offset rounds', () => {
    // 21995.013671875 + (h - 21995.013671875) does not round back to h.
    const h = 0.000009346417755295988;
    const path = new PathBuilder().moveTo(0, 0).curveTo(10, 10, h, 10, 21995.013671875, 0).build() as PolygonPath;
    const r = solvePathConstraints(path, [{ kind: 'horizontal', segment: [0, 1] }]);
    expect(r.converged).toBe(true);
    expect(r.path).toBe(path);
  });

  it('drops every constraint when the anchors renumber and nothing says how', () => {
    const before = square();
    const after = polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]) as PolygonPath;
    expect(constrainPathEdit(before, after, PARALLELOGRAM).constraints).toEqual([]);
  });
});

describe('onPath through an edit', () => {
  // Anchor 3 is a tab off the square's top edge, which runs from anchor 2 to anchor 4.
  const tabbed = () => polygonFromPoints([
    { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 40, y: 120 }, { x: 0, y: 100 },
  ]) as PolygonPath;
  const ON: PathConstraint[] = [{ kind: 'onPath', anchor: 1, segment: [0, 4] }];

  it('slides the dragged anchor along its segment, leaving the segment where it was', () => {
    const before = polygonFromPoints([
      { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 40, y: 0 },
    ]) as PolygonPath;
    const constraints: PathConstraint[] = [{ kind: 'onPath', anchor: 4, segment: [0, 1] }];
    const edit = drag(before, 4, 10, 30);
    const r = constrainPathEdit(before, edit.path, constraints, { origins: edit.origins });
    expect(r.converged).toBe(true);
    const pts = pathAnchorPoints(r.path);
    expect(pts[4].x).toBeCloseTo(50, 1);
    expect(pts[4].y).toBeCloseTo(pts[0].y + (pts[1].y - pts[0].y) * (pts[4].x / 100), 3);
    expect(Math.abs(pts[0].y)).toBeLessThan(0.1);
    expect(Math.abs(pts[1].y)).toBeLessThan(0.1);
  });

  it('drops an onPath whose segment an inserted anchor split', () => {
    const before = tabbed();
    const edit = editAnchorSetTracked(before, (set) => {
      insertAnchorOnSegment(set, { sub: 0, segIdx: 4, t: 0.5 });
    })!;
    const r = constrainPathEdit(before, edit.path, ON, { origins: edit.origins });
    expect(r.constraints).toEqual([]);
  });

  it('turns its segment round with a subpath the edit reversed, so the curve it reads stays the drawn one', () => {
    // Anchor 3 sits on the curve from anchor 0 to anchor 1, at its middle.
    const before = new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0)
      .lineTo(100, 100).lineTo(50, -30).build() as PolygonPath;
    const edit = editAnchorSetTracked(before, (set) => { reverseSubpaths(set); })!;
    const r = constrainPathEdit(before, edit.path, [{ kind: 'onPath', anchor: 3, segment: [0, 1] }], { origins: edit.origins });
    expect(r.converged).toBe(true);
    expect(r.constraints).toEqual([{ kind: 'onPath', anchor: 0, segment: [2, 3] }]);
    expect(pathAnchorPoints(r.path)).toEqual(pathAnchorPoints(edit.path));
  });

  it('keeps the drawn arc of a two-anchor loop the edit reversed', () => {
    // Anchor 2 sits on the upper arc, from anchor 0 to anchor 1.
    const before = new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0)
      .curveTo(70, 40, 30, 40, 0, 0).close().moveTo(50, -30).lineTo(60, -60).build() as PolygonPath;
    const edit = editAnchorSetTracked(before, (set) => { reverseSubpaths(set, [0]); })!;
    const r = constrainPathEdit(before, edit.path, [{ kind: 'onPath', anchor: 2, segment: [0, 1] }], { origins: edit.origins });
    expect(r.converged).toBe(true);
    expect(pathAnchorPoints(r.path)).toEqual(pathAnchorPoints(edit.path));
  });
});

describe('solvePathConstraints on segments', () => {
  it('leaves out of the solve an onPath whose two anchors no segment joins, and reports it', () => {
    // An open right angle, 0 → 1 → 2, and a fourth anchor off the diagonal from 0 to 2 the path never draws.
    const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).moveTo(30, 50).lineTo(30, 90).build() as PolygonPath;
    const r = solvePathConstraints(path, [{ kind: 'onPath', anchor: 3, segment: [0, 2] }]);
    expect(r.converged).toBe(false);
    expect(r.unsatisfied).toEqual([0]);
    expect(r.path).toBe(path);
  });

  it('converges with an undrawn onPath skipped by a one-shot iterable', () => {
    const path = new PathBuilder().moveTo(0, 0).lineTo(0, 10).lineTo(10, 10).build();
    const skip = (function* () { yield 0; })();
    const result = solvePathConstraints(path, [{ kind: 'onPath', anchor: 1, segment: [0, 2] }], { skip });
    expect(result.converged).toBe(true);
    expect(result.unsatisfied).toEqual([0]);
    expect(result.path).toBe(path);
  });

  it('solves an onPath named against the run on the curve drawn', () => {
    const path = new PathBuilder().moveTo(0, 0).curveTo(10, -60, 70, -20, 100, 0).moveTo(42.5, -20).lineTo(42.5, -50).build() as PolygonPath;
    const r = solvePathConstraints(path, [{ kind: 'onPath', anchor: 2, segment: [1, 0] }]);
    expect(r.converged).toBe(true);
    expect(unsatisfiedPathConstraints([r.path], [{ kind: 'onPath', anchor: 2, segment: [0, 1] }])).toEqual([]);
  });
});

describe('segmentBetween', () => {
  it('orders a pair as the path runs it, closing segment included', () => {
    const path = square();
    expect(segmentBetween(path, 2, 1)).toEqual([1, 2]);
    expect(segmentBetween(path, 0, 3)).toEqual([3, 0]);
    expect(segmentBetween(path, 0, 2)).toBeNull();
  });

  it('answers either segment of a closed subpath of two anchors', () => {
    const lens = new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0)
      .curveTo(70, 40, 30, 40, 0, 0).close().build() as PolygonPath;
    expect(segmentBetween(lens, 0, 1)).toEqual([0, 1]);
    expect(segmentBetween(lens, 1, 0)).toEqual([1, 0]);
  });

  it('joins nothing to an index the path has no anchor at, such as -1 before its first', () => {
    const open = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(20, 0).build() as PolygonPath;
    expect(segmentBetween(open, -1, 2)).toBeNull();
    expect(segmentBetween(open, 2, -1)).toBeNull();
    expect(segmentBetween(open, 2, 3)).toBeNull();
    expect(segmentBetween(open, 1, 2)).toEqual([1, 2]);
  });

  it('answers no closing segment for a closed subpath of one anchor', () => {
    const dot = new PathBuilder().moveTo(0, 0).close().moveTo(10, 0).lineTo(20, 0).build() as PolygonPath;
    expect(segmentBetween(dot, 0, 0)).toBeNull();
  });

  it('answers the closing curve of a one-anchor loop', () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(0, 10, 10, 10, 0, 0).close().build() as PolygonPath;
    expect(segmentBetween(loop, 0, 0)).toEqual([0, 0]);
  });
});

describe('anchorsBefore', () => {
  const open = () => new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).build() as PolygonPath;

  it('answers no anchor for one the edit added past an open subpath\'s end', () => {
    const before = open();
    const prepended = editAnchorSetTracked(before, (set) => { set.anchors[0].unshift({ x: -50, y: 20 }); })!;
    expect(anchorsBefore(before, prepended.path, prepended.origins)).toEqual([undefined, 0, 1, 2]);
    const appended = editAnchorSetTracked(before, (set) => { set.anchors[0].push({ x: 150, y: 120 }); })!;
    expect(anchorsBefore(before, appended.path, appended.origins)).toEqual([0, 1, 2, undefined]);
  });

  it('answers a closed curve\'s first anchor for either point it stores there', () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0).curveTo(70, 80, 30, 80, 0, 0).close().build() as PolygonPath;
    const cut = new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0).curveTo(70, 80, 30, 80, 0, 0).build() as PolygonPath;
    const own = Array.from({ length: 7 }, (_, a) => ({ a, b: a, t: 0 }));
    expect(anchorsBefore(loop, cut, own)).toEqual([0, 1, 0]);
    expect(anchorsBefore(loop, cut, [...own.slice(0, 6), own[0]])).toEqual([0, 1, 0]);
  });

  it('keeps a fixed anchor\'s constraint on it when the edit adds one before it', () => {
    const before = open();
    const edit = editAnchorSetTracked(before, (set) => { set.anchors[0].unshift({ x: -50, y: 20 }); })!;
    const r = constrainPathEdit(before, edit.path, [{ kind: 'fixed', anchor: 0 }], { origins: edit.origins });
    expect(r.constraints).toEqual([{ kind: 'fixed', anchor: 1 }]);
    expect(pathAnchorPoints(r.path)[0]).toEqual({ x: -50, y: 20 });
  });
});

describe('remapConstraints', () => {
  it('maps each constraint through the anchors it names', () => {
    const before = square();
    const wasAnchor = anchorsBefore(before, before, Array.from({ length: before.coords.length / 2 }, (_, a) => ({ a, b: a, t: 0 })));
    expect(wasAnchor).toEqual([0, 1, 2, 3]);
    const edit = editAnchorSetTracked(before, (set) => { set.anchors[0].unshift({ x: -50, y: 50 }); })!;
    expect(remapConstraints(PARALLELOGRAM, before, edit.path, edit.origins).constraints).toEqual([
      { kind: 'parallel', segments: [[1, 2], [4, 3]] },
      { kind: 'parallel', segments: [[2, 3], [1, 4]] },
    ]);
  });
});

describe('withAnchorPoints', () => {
  it('removes handles the new points leave out, and adds ones they bring', () => {
    const curved = new PathBuilder().moveTo(0, 0).curveTo(20, -20, 80, 30, 100, 10).build() as PolygonPath;
    const from = pathAnchorPoints(curved);
    const straight = withAnchorPoints(curved, from, from.map(({ x, y }) => ({ x, y })));
    expect(pathAnchorPoints(straight)).toEqual([{ x: 0, y: 0 }, { x: 100, y: 10 }]);

    const line = new PathBuilder().moveTo(0, 0).lineTo(100, 10).build() as PolygonPath;
    const bent = withAnchorPoints(line, pathAnchorPoints(line), [
      { x: 0, y: 0, outHandle: { x: 20, y: -20 } },
      { x: 100, y: 10, inHandle: { x: 80, y: 30 } },
    ]);
    expect(pathAnchorPoints(bent)).toEqual(pathAnchorPoints(curved));
  });

  it('stores a handle left out beside a kept one as a control on its anchor, read back with no length', () => {
    const curved = new PathBuilder().moveTo(0, 0).curveTo(20, -20, 80, 30, 100, 10).build() as PolygonPath;
    const from = pathAnchorPoints(curved);
    const out = pathAnchorPoints(withAnchorPoints(curved, from, [from[0], { x: 100, y: 10 }]));
    expect(out).toEqual([
      { x: 0, y: 0, outHandle: { x: 20, y: -20 } },
      { x: 100, y: 10, inHandle: { x: 100, y: 10 } },
    ]);
  });

  it('keeps a closed subpath\'s last anchor its own when it is put on the first', () => {
    const path = pathFromD('M0 0 C0 10 10 10 10 0 Z M20 0 L30 0');
    const from = pathAnchorPoints(path);
    const to = from.map((p, i) => (i < 2 ? shifted(p, 5 - p.x, -p.y) : p));
    const out = pathAnchorPoints(withAnchorPoints(path, from, to));
    expect(out).toEqual(to);
    expect(pathToAnchors(withAnchorPoints(path, from, to)).closed).toEqual([true, false]);
  });
});

/** `p`, its handles with it, moved by `(dx, dy)`. */
function shifted(p: ConstraintPoint, dx: number, dy: number): ConstraintPoint {
  const by = (q: { x: number; y: number }) => ({ x: q.x + dx, y: q.y + dy });
  return { ...by(p), ...(p.inHandle ? { inHandle: by(p.inHandle) } : {}), ...(p.outHandle ? { outHandle: by(p.outHandle) } : {}) };
}

describe('remapConstraints through an edit that copies an anchor', () => {
  it('keeps a constraint on the copy that still forms its segment', () => {
    const before = square();
    const edit = editAnchorSetTracked(before, (set) => { openSubpathAt(set, 1); })!;
    const wasAnchor = anchorsBefore(before, edit.path, edit.origins);
    expect(wasAnchor).toEqual([1, 2, 3, 0, 1]);
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [1, 2] },
    ];
    expect(remapConstraints(constraints, before, edit.path, edit.origins).constraints).toEqual([
      { kind: 'horizontal', segment: [3, 4] },
      { kind: 'vertical', segment: [0, 1] },
    ]);
    expect(constrainPathEdit(before, edit.path, constraints, { origins: edit.origins }).constraints).toEqual([
      { kind: 'horizontal', segment: [3, 4] },
      { kind: 'vertical', segment: [0, 1] },
    ]);
  });

  /** An upper cubic from anchor 0 to anchor 1, a lower one back, and an anchor on each at its middle. */
  const lens = () => new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0).curveTo(70, 80, 30, 80, 0, 0).close()
    .moveTo(50, -30).lineTo(50, -60).moveTo(50, 60).lineTo(50, 90).build() as PolygonPath;
  const ON_ARCS: PathConstraint[] = [
    { kind: 'onPath', anchor: 2, segment: [0, 1] },
    { kind: 'onPath', anchor: 4, segment: [1, 0] },
  ];
  /** The constraints both entry points answer for an edit that moves nothing they read, and so leaves holding. */
  const carried = (before: PolygonPath, constraints: PathConstraint[], change: Parameters<typeof editAnchorSetTracked>[1]) => {
    const edit = editAnchorSetTracked(before, change)!;
    const r = constrainPathEdit(before, edit.path, constraints, { origins: edit.origins });
    expect(r.converged).toBe(true);
    expect(r.unsatisfied).toEqual([]);
    expect(pathAnchorPoints(r.path)).toEqual(pathAnchorPoints(edit.path));
    expect(unsatisfiedConstraints(pathAnchorPoints(edit.path), r.constraints, { float32: true })).toEqual([]);
    expect(remapConstraints(constraints, before, edit.path, edit.origins).constraints).toEqual(r.constraints);
    return r.constraints;
  };

  it('keeps both segments a constraint compares, though a cut parts the anchor they share', () => {
    const corner: PathConstraint[] = [{ kind: 'perpendicular', segments: [[0, 1], [3, 0]] }];
    expect(carried(square(), corner, (set) => { openSubpathAt(set, 0); }))
      .toEqual([{ kind: 'perpendicular', segments: [[0, 1], [3, 4]] }]);
  });

  it('keeps each onPath on its own arc of a two-anchor loop cut open', () => {
    expect(carried(lens(), ON_ARCS, (set) => { openSubpathAt(set, 0); })).toEqual([
      { kind: 'onPath', anchor: 3, segment: [0, 1] },
      { kind: 'onPath', anchor: 5, segment: [1, 2] },
    ]);
  });

  it('keeps an onPath on the curve of a one-anchor loop cut open', () => {
    const loop = new PathBuilder().moveTo(0, 0).curveTo(80, -80, 80, 80, 0, 0).close().moveTo(60, 0).lineTo(90, 0).build() as PolygonPath;
    expect(carried(loop, [{ kind: 'onPath', anchor: 1, segment: [0, 0] }], (set) => { openSubpathAt(set, 0); }))
      .toEqual([{ kind: 'onPath', anchor: 2, segment: [0, 1] }]);
  });

  it('turns an onPath segment round with a reversed cubic or loop', () => {
    const cubic = new PathBuilder().moveTo(0, 0).curveTo(10, -60, 70, -20, 100, 0).moveTo(42.5, -30).lineTo(50, -60).build() as PolygonPath;
    expect(carried(cubic, [{ kind: 'onPath', anchor: 2, segment: [0, 1] }], (set) => { reverseSubpaths(set, [0]); }))
      .toEqual([{ kind: 'onPath', anchor: 2, segment: [0, 1] }]);
    carried(lens(), ON_ARCS, (set) => { reverseSubpaths(set, [0]); });
  });

  it('drops an onPath whose arc of a two-anchor loop was split, rather than move it to the other', () => {
    const split = editAnchorSetTracked(lens(), (set) => { insertAnchorOnSegment(set, { sub: 0, segIdx: 1, t: 0.25 }); })!;
    expect(remapConstraints(ON_ARCS, lens(), split.path, split.origins).from).toEqual([0]);
  });

  it('drops an onPath whose cubic was split, rather than move it to a closing edge the edit drew between its ends', () => {
    const before = new PathBuilder().moveTo(0, 0).curveTo(30, -40, 70, -40, 100, 0).moveTo(50, 30).lineTo(60, 30).build() as PolygonPath;
    const constraints: PathConstraint[] = [{ kind: 'onPath', anchor: 2, segment: [0, 1] }];
    const close = (set: Parameters<Parameters<typeof editAnchorSetTracked>[1]>[0]) =>
      joinSubpathEnds(set, { sub: 0, end: 'last' }, { sub: 0, end: 'first' });
    const edit = editAnchorSetTracked(before, (set) => {
      insertAnchorOnSegment(set, { sub: 0, segIdx: 0, t: 0.5 });
      close(set);
    })!;
    expect(remapConstraints(constraints, before, edit.path, edit.origins).constraints).toEqual([]);
    // The same split and join on the subpath reversed first goes the same way. Read from the result alone the
    // closing edge runs as the cubic did, so the reversal is marked where the origins are made, as a command
    // that reverses does (path-tools' turnedOrigins): the cubic's four points are the first four.
    const turned = editAnchorSetTracked(before, (set) => {
      reverseSubpaths(set, [0]);
      insertAnchorOnSegment(set, { sub: 0, segIdx: 0, t: 0.5 });
      close(set);
    })!;
    const marked = turned.origins.map((o) => (o && o.a < 4 ? { ...o, reversed: true as const } : o));
    expect(remapConstraints(constraints, before, turned.path, marked).constraints).toEqual([]);
  });
});

it('rejects handles on open sides that have no segment', () => {
  const path = pathFromD('M0 0 L10 0 M20 0') as PolygonPath;
  const points = pathAnchorPoints(path);
  for (const [anchor, side] of [[0, 'inHandle'], [1, 'outHandle'], [2, 'inHandle'], [2, 'outHandle']] as const) {
    const to = points.map((point, i) => i === anchor ? { ...point, [side]: { x: 5, y: 5 } } : point);
    expect(() => withAnchorPoints(path, points, to)).toThrow(RangeError);
  }
  expect(solvePathConstraints(path, [{ kind: 'length', segment: [0, 1], length: 20 }]).converged).toBe(true);
});

it.each([2, 3])('keeps a constraint on an implicit subpath start when moving anchor %i', (moved) => {
  const path = {
    ...pathFromD('M0 0 L0 10 Z'),
    commands: Uint8Array.of(PATH_M, PATH_L, PATH_Z, PATH_L, PATH_Z, PATH_L),
    coords: Float32Array.of(0, 0, 0, 10, 100, 0, 200, 0),
  } as PolygonPath;
  const edit = editAnchorSetTracked(path, (set) => translateAnchorBy(set, moved, 1, 0))!;
  expect(anchorsBefore(path, edit.path, edit.origins)).toEqual([0, 1, 2, 3, 4, 5]);
  const constraints: PathConstraint[] = [{ kind: 'fixed', anchor: 0 }, { kind: 'fixed', anchor: 2 }];
  const result = constrainPathEdit(path, edit.path, constraints, { origins: edit.origins });
  expect(result.constraints).toEqual(constraints);
});

it('preserves a tangent handle when a solve closes a cubic with coincident controls', () => {
  const path = pathFromD('M0 0 C3 5 7 5 10 0 C10 0 0 0 0 0 Z M20 0 L30 0') as PolygonPath;
  const constraints: PathConstraint[] = [{ kind: 'tangent', anchor: 0 }, { kind: 'fixed', anchor: 1 }];
  const points = pathAnchorPoints(path);
  const result = solvePathConstraints(path, constraints, { reference: [undefined, { x: 0, y: 0 }] });
  expect(result.converged).toBe(true);
  expect(unsatisfiedPathConstraints([result.path], constraints)).toEqual([]);
  expect(pathAnchorPoints(result.path)[0].inHandle).toEqual({ x: 0, y: 0 });
  expect(pathAnchorPoints(result.path).slice(2)).toEqual(points.slice(2));
  const tracked = editAnchorSetTracked(path, (set) => translateAnchorBy(set, 1, -10, 0))!;
  expect(tracked.origins).toHaveLength(tracked.path.coords.length / 2);
  expect(anchorsBefore(path, tracked.path, tracked.origins)).toEqual([0, 1, 2, 3]);
  expect(tracked.origins[4]?.a).toBe(5);
  expect(pathAnchorPoints(tracked.path)[0].inHandle).toEqual({ x: 0, y: 0 });
});

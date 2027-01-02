import { describe, expect, it } from 'vitest';
import { PathBuilder, polygonFromPoints } from '../paths/builder';
import { deleteAnchorsAt, moveHandleTo, translateAnchorBy } from '../paths/anchorEdits';
import { editAnchorSetTracked } from '../paths/anchorOrigins';
import { joinSubpathEnds } from '../paths/joinAnchors';
import { reverseSubpaths } from '../paths/pathStructure';
import type { PolygonPath } from '../path';
import { pathAnchorPoints } from './pathConstraints';
import { constrainPathsEdit, type PathLink, type PathsEditItem } from './pathsEdit';
import type { PathConstraint } from './types';

const poly = (...pts: [number, number][]) => polygonFromPoints(pts.map(([x, y]) => ({ x, y }))) as PolygonPath;

/** A triangle, its first side vertical, whose anchor 0 sits on the bottom edge of a square, anchors 0 → 1 of path 1. */
const triangle = () => poly([40, 0], [40, -50], [10, -50]);
const square = () => poly([0, 0], [100, 0], [100, 100], [0, 100]);
/** Anchor 0 of the triangle, held on the square's segment 3 → 4 in link numbering: its anchors 0 → 1. */
const ON_EDGE: PathLink = { constraint: { kind: 'onPath', anchor: 0, segment: [3, 4] }, paths: [0, 1] };

function drag(path: PolygonPath, anchor: number, dx: number, dy: number) {
  return editAnchorSetTracked(path, (set) => {
    translateAnchorBy(set, anchor, dx, dy);
  })!;
}

describe('constrainPathsEdit', () => {
  it('slides an anchor held on another path along it, leaving that path alone', () => {
    const tri = triangle();
    const sq = square();
    const edit = drag(tri, 0, 15, 20);
    const r = constrainPathsEdit([
      { before: tri, after: edit.path, constraints: [], origins: edit.origins },
      { before: sq, after: sq, constraints: [] },
    ], [ON_EDGE]);
    expect(r.converged).toBe(true);
    const p = pathAnchorPoints(r.items[0].path)[0];
    expect(p.x).toBeCloseTo(55, 1);
    expect(Math.abs(p.y)).toBeLessThan(1e-3);
    expect(r.items[1].path).toBe(sq);
  });

  it('carries the held anchor with the path it is held on, keeping its own path true', () => {
    const sq = square();
    const edit = drag(sq, 1, 0, 40);
    const tri = triangle();
    const r = constrainPathsEdit([
      { before: tri, after: tri, constraints: [{ kind: 'vertical', segment: [0, 1] }] },
      { before: sq, after: edit.path, constraints: [], origins: edit.origins },
    ], [ON_EDGE]);
    expect(r.converged).toBe(true);
    const [s0, s1] = pathAnchorPoints(r.items[1].path);
    expect(s1).toEqual({ x: 100, y: 40 });
    const [a, b] = pathAnchorPoints(r.items[0].path);
    // On the tilted edge, and still straight below the triangle's next anchor.
    expect(Math.abs((s1.x - s0.x) * (a.y - s0.y) - (s1.y - s0.y) * (a.x - s0.x))).toBeLessThan(1e-2);
    expect(a.x).toBeCloseTo(b.x, 3);
    expect(r.links[0].satisfied).toBe(true);
  });

  it('renumbers a link through an edit of either path, and drops it with an anchor it names', () => {
    const sq = poly([0, 50], [0, 0], [100, 0], [100, 100], [0, 100]);
    const link: PathLink = { constraint: { kind: 'onPath', anchor: 0, segment: [4, 5] }, paths: [0, 1] };
    const removed = editAnchorSetTracked(sq, (set) => deleteAnchorsAt(set, [0]))!;
    const tri = triangle();
    const r = constrainPathsEdit([
      { before: tri, after: tri, constraints: [] },
      { before: sq, after: removed.path, constraints: [], origins: removed.origins },
    ], [link]);
    expect(r.links[0].constraint).toEqual({ kind: 'onPath', anchor: 0, segment: [3, 4] });
    const gone = editAnchorSetTracked(tri, (set) => deleteAnchorsAt(set, [0]))!;
    const r2 = constrainPathsEdit([
      { before: tri, after: gone.path, constraints: [], origins: gone.origins },
      { before: sq, after: sq, constraints: [] },
    ], [link]);
    expect(r2.links[0].constraint).toBeNull();
  });

  it('keeps each anchor of a link at the place in its paths it named, where a path is listed twice', () => {
    const a = poly([0, 0], [10, 0]);
    const b = poly([0, 0], [5, 5]);
    const r = constrainPathsEdit([
      { before: a, after: a, constraints: [] },
      { before: b, after: b, constraints: [] },
    ], [{ constraint: { kind: 'coincident', anchors: [4, 2] }, paths: [0, 1, 0] }]);
    expect(r.links[0].constraint).toEqual({ kind: 'coincident', anchors: [4, 2] });
  });

  it('drops a link naming a path that is not one of the items', () => {
    const tri = triangle();
    const sq = square();
    const r = constrainPathsEdit([
      { before: tri, after: tri, constraints: [] },
      { before: sq, after: sq, constraints: [] },
    ], [{ constraint: { kind: 'horizontal', segment: [0, 1] }, paths: [0, 5] }]);
    expect(r.links).toEqual([{ constraint: null, satisfied: false }]);
    expect(r.converged).toBe(true);
  });

  it('lets a path the edit left alone give way in full when it yields', () => {
    const sq = square();
    const moved = poly([10, 20], [110, 20], [110, 120], [10, 120]);
    const other = poly([0, 0], [-50, 0], [-50, -50]);
    // The square's anchor 0 and the other path's anchor 0 meet: link anchors 0 and 4.
    const link: PathLink = { constraint: { kind: 'coincident', anchors: [0, 4] }, paths: [0, 1] };
    const r = constrainPathsEdit([
      { before: sq, after: moved, constraints: [] },
      { before: other, after: other, constraints: [], yields: true },
    ], [link]);
    expect(r.converged).toBe(true);
    const [a] = pathAnchorPoints(r.items[0].path);
    expect(a.x).toBeCloseTo(10, 2);
    expect(a.y).toBeCloseTo(20, 2);
    const [b, c] = pathAnchorPoints(r.items[1].path);
    expect(b.x).toBeCloseTo(10, 2);
    expect(b.y).toBeCloseTo(20, 2);
    expect(c).toEqual({ x: -50, y: 0 });
  });

  it('keeps an item\'s own constraint naming an anchor past its path off the next path\'s anchors, and reports it', () => {
    const tri = triangle();
    const sq = square();
    const edit = drag(sq, 1, 0, 40);
    const r = constrainPathsEdit([
      { before: tri, after: tri, constraints: [{ kind: 'fixed', anchor: 4 }] },
      { before: sq, after: edit.path, constraints: [{ kind: 'horizontal', segment: [-1, 0] }], origins: edit.origins },
    ]);
    expect(pathAnchorPoints(r.items[1].path)[1]).toEqual({ x: 100, y: 40 });
    expect(pathAnchorPoints(r.items[1].path)[0]).toEqual({ x: 0, y: 0 });
    expect(r.items[0].constraints).toEqual([{ kind: 'fixed', anchor: 4 }]);
    expect(r.items[0].unsatisfied).toEqual([0]);
    expect(r.items[1].constraints).toEqual([{ kind: 'horizontal', segment: [-1, 0] }]);
    expect(r.items[1].unsatisfied).toEqual([0]);
    expect(r.converged).toBe(true);
  });
  it('skips an onPath that held only on a chord no segment drew, when the edit draws one between its ends', () => {
    // Anchor 4 sits on the chord from the end of one subpath, (0, 50), to the start of the next, (100, 50).
    const before = new PathBuilder().moveTo(0, 0).lineTo(0, 50).moveTo(100, 50).lineTo(100, 0)
      .moveTo(50, 50).lineTo(50, 80).build() as PolygonPath;
    const constraints: PathConstraint[] = [{ kind: 'onPath', anchor: 4, segment: [1, 2] }];
    const edit = editAnchorSetTracked(before, (set) =>
      joinSubpathEnds(set, { sub: 0, end: 'last' }, { sub: 1, end: 'first' }, { tension: 0.5 }))!;
    const r = constrainPathsEdit([{ before, after: edit.path, constraints, origins: edit.origins }]);
    expect(r.items[0].path).toBe(edit.path);
    expect(r.items[0].unsatisfied).toEqual([0]);
    expect(r.converged).toBe(true);
  });

  it('fails a replaced list one of whose constraints names an anchor the path lacks', () => {
    const line = poly([0, 0], [10, 0]);
    const r = constrainPathsEdit([{ before: line, after: line, constraints: [{ kind: 'fixed', anchor: 2 }], replaces: true }]);
    expect(r.items[0].unsatisfied).toEqual([0]);
    expect(r.converged).toBe(false);
    // A list that is not replaced did not hold before the edit either, so its misfit does not fail it.
    const kept = constrainPathsEdit([{ before: line, after: line, constraints: [{ kind: 'fixed', anchor: 2 }] }]);
    expect(kept.converged).toBe(true);
  });

  it('fails a replaced list one of whose constraints the edit drops with an anchor it removed', () => {
    const before = square();
    const edit = editAnchorSetTracked(before, (set) => { deleteAnchorsAt(set, [2]); })!;
    const constraints: PathConstraint[] = [{ kind: 'fixed', anchor: 2 }];
    const r = constrainPathsEdit([{ before, after: edit.path, constraints, origins: edit.origins, replaces: true }]);
    expect(r.items[0].constraints).toEqual([]);
    expect(r.converged).toBe(false);
  });

  it('holds an untouched path\'s anchor whose onPath already failed and is skipped', () => {
    const tri = poly([200, 0], [250, -50], [230, -100]);
    // Anchor 4 is meant to sit on segment 0 → 1 but does not, so the solve skips that constraint.
    const sq = poly([0, 0], [100, 0], [100, 100], [0, 100], [50, -50]);
    // The triangle's first side keeps the length of the square's side from anchor 4 to anchor 0.
    const link: PathLink = { constraint: { kind: 'equalLength', segments: [[0, 1], [7, 3]] }, paths: [0, 1] };
    const edit = drag(tri, 1, 10, 0);
    const r = constrainPathsEdit([
      { before: tri, after: edit.path, constraints: [], origins: edit.origins },
      { before: sq, after: sq, constraints: [{ kind: 'onPath', anchor: 4, segment: [0, 1] }] },
    ], [link]);
    expect(r.converged).toBe(true);
    expect(r.links[0].satisfied).toBe(true);
    expect(r.items[1].path).toBe(sq);
    expect(r.items[1].unsatisfied).toEqual([0]);
  });
  it('takes a constraint that held to the precision a path stores, far from the origin', () => {
    const path = new PathBuilder().setOrigin(0, 0).moveTo(100000.1, 100000.2).lineTo(100030.3, 100040.9).lineTo(100060, 100000)
      .build() as PolygonPath;
    const [a, b] = pathAnchorPoints(path);
    // Off by less than a float32 step at 1e5, as a length solved exactly and then stored with no origin would be.
    const length = Math.hypot(b.x - a.x, b.y - a.y) + 0.003;
    const edit = drag(path, 2, 5, 5);
    const r = constrainPathsEdit([
      { before: path, after: edit.path, constraints: [{ kind: 'length', segment: [0, 1], length }], origins: edit.origins },
    ]);
    expect(r.items[0].unsatisfied).toEqual([]);
    expect(r.converged).toBe(true);
  });

  it('judges a constraint between pinned anchors far from the origin the same way after the solve as before', () => {
    // Stored as float32, the segment is 3.1 long to within the 1.6e-3 a float32 step at 4e4 allows.
    const path = new PathBuilder().setOrigin(0, 0).moveTo(40000, 0).lineTo(40003.1, 0).lineTo(40003.1, 50).build() as PolygonPath;
    const constraints: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'fixed', anchor: 1 },
      { kind: 'length', segment: [0, 1], length: 3.1 },
    ];
    const edit = drag(path, 2, 5, 5);
    const r = constrainPathsEdit([{ before: path, after: edit.path, constraints, origins: edit.origins }]);
    expect(r.items[0].unsatisfied).toEqual([]);
    expect(r.converged).toBe(true);
  });

  it('leaves a constraint that was broken in a path stored far from the origin out of the solve', () => {
    const path = new PathBuilder().setOrigin(100000000, 100000000)
      .moveTo(100000000, 100000000).lineTo(100000010, 100000001).build() as PolygonPath;
    const constraints: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 },
      { kind: 'horizontal', segment: [0, 1] },
    ];
    const edit = drag(path, 1, 5, 0);
    const r = constrainPathsEdit([{ before: path, after: edit.path, constraints, origins: edit.origins }]);
    expect(r.items[0].unsatisfied).toEqual([1]);
    expect(pathAnchorPoints(r.items[0].path)[1].y).toBe(100000001);
  });

  it('holds a dragged handle on a path stored far from the origin, turning the other one', () => {
    const o = 100000000;
    const path = new PathBuilder().setOrigin(o, o).moveTo(o - 50, o).curveTo(o - 40, o, o - 10, o, o, o)
      .curveTo(o + 10, o, o + 40, o, o + 50, o).build() as PolygonPath;
    const edit = editAnchorSetTracked(path, (set) => moveHandleTo(set, 1, 'out', o + 10, o + 1, true))!;
    const r = constrainPathsEdit([
      { before: path, after: edit.path, constraints: [{ kind: 'tangent', anchor: 1 }], origins: edit.origins },
    ]);
    expect(r.converged).toBe(true);
    const anchor = pathAnchorPoints(r.items[0].path)[1];
    expect(anchor.outHandle).toEqual({ x: o + 10, y: o + 1 });
    expect(anchor.inHandle!.y).toBeLessThan(o);
  });

  it.each([false, true])('holds a handle dragged by two stored steps (vertical join: %s)', (vertical) => {
    const o = 1_000_000;
    const at = (along: number, across: number): [number, number] =>
      vertical ? [o + across, along] : [along, o + across];
    const path = new PathBuilder().setOrigin(0, 0).moveTo(...at(-50, 0))
      .curveTo(...at(-40, 0), ...at(-10, 0), ...at(0, 0))
      .curveTo(...at(10, 0), ...at(40, 0), ...at(50, 0)).build() as PolygonPath;
    const [x, y] = at(10, 0.125);
    const edit = editAnchorSetTracked(path, (set) => moveHandleTo(set, 1, 'out', x, y, true))!;
    const result = constrainPathsEdit([
      { before: path, after: edit.path, constraints: [{ kind: 'tangent', anchor: 1 }], origins: edit.origins },
    ]);
    expect(result.converged).toBe(true);
    const anchor = pathAnchorPoints(result.items[0].path)[1];
    expect(anchor.outHandle).toEqual({ x, y });
    expect(vertical ? anchor.inHandle!.x : anchor.inHandle!.y).toBeCloseTo(o - 0.125, 3);
  });

  it('leaves a path the edit left alone where it is while the dragged anchor alone can keep the link', () => {
    const sq = square();
    const other = poly([0, 0], [-50, 0], [-50, -50]);
    const link: PathLink = { constraint: { kind: 'coincident', anchors: [0, 4] }, paths: [0, 1] };
    const edit = drag(sq, 0, 1000, 0);
    const solve = (over: Partial<PathsEditItem>) => constrainPathsEdit([
      { before: sq, after: edit.path, constraints: [], origins: edit.origins, ...over },
      { before: other, after: other, constraints: [] },
    ], [link]);
    const free = solve({});
    expect(free.converged).toBe(true);
    expect(free.items[1].path).toBe(other);
    expect(pathAnchorPoints(free.items[0].path)[0].x).toBeCloseTo(0, 2);
    // With the dragged anchor unable to come back, the other path gives way after all.
    const locked = solve({ locked: true });
    expect(locked.converged).toBe(true);
    expect(pathAnchorPoints(locked.items[1].path)[0].x).toBeCloseTo(1000, 2);
  });

  it('keeps a path the edit left alone nearly in place when a link pulls a dragged one to it', () => {
    const sq = square();
    const moved = poly([10, 20], [110, 20], [110, 120], [10, 120]);
    const other = poly([0, 0], [-50, 0], [-50, -50]);
    const link: PathLink = { constraint: { kind: 'coincident', anchors: [0, 4] }, paths: [0, 1] };
    const r = constrainPathsEdit([
      { before: sq, after: moved, constraints: [] },
      { before: other, after: other, constraints: [] },
    ], [link]);
    expect(r.converged).toBe(true);
    const [b] = pathAnchorPoints(r.items[1].path);
    expect(Math.hypot(b.x, b.y)).toBeLessThan(0.1);
    const [a] = pathAnchorPoints(r.items[0].path);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-3);
  });

  it('reads a path listed twice through each place\'s own projection', () => {
    const shape = poly([0, 0], [10, 0], [5, 40]);
    const other = poly([100, 0], [110, 5]);
    const shift = { scale: { x: 1, y: 1 }, offset: { x: -10, y: 0 } };
    // Anchor 1 seen 10 to the left sits on anchor 0.
    const link: PathLink = { constraint: { kind: 'coincident', anchors: [0, 4] }, paths: [0, 0], projections: [null, shift] };
    const edit = drag(shape, 1, 0, 30);
    const r = constrainPathsEdit([
      { before: shape, after: edit.path, constraints: [], origins: edit.origins },
      { before: other, after: other, constraints: [] },
    ], [link]);
    expect(r.links).toEqual([{ constraint: link.constraint, satisfied: true }]);
    const [p, q] = pathAnchorPoints(r.items[0].path);
    expect(q).toEqual({ x: 10, y: 30 });
    expect(p.x).toBeCloseTo(0, 3);
    expect(p.y).toBeCloseTo(30, 3);
  });

  it('levels a link in its reference frame, through a reversal of a path it names', () => {
    const a = poly([0, 0], [50, 0]);
    const b = new PathBuilder().moveTo(0, 20).lineTo(50, 20).build() as PolygonPath;
    // Path b seen 20 higher: its anchors are level with a's.
    const up = { scale: { x: 1, y: 1 }, offset: { x: 0, y: -20 } };
    const link: PathLink = { constraint: { kind: 'horizontal', segment: [1, 2] }, paths: [0, 1], projections: [null, up] };
    const turned = editAnchorSetTracked(b, (set) => { reverseSubpaths(set); })!;
    const r = constrainPathsEdit([
      { before: a, after: a, constraints: [] },
      { before: b, after: turned.path, constraints: [], origins: turned.origins },
    ], [link]);
    expect(r.links).toEqual([{ constraint: { kind: 'horizontal', segment: [1, 3] }, satisfied: true }]);
    expect(pathAnchorPoints(r.items[1].path)).toEqual([{ x: 50, y: 20 }, { x: 0, y: 20 }]);
  });

  /** A path of two anchors stored from `origin`, level but for `miss`. */
  const level = (origin: [number, number], x: number, y: number, miss: number) =>
    new PathBuilder().setOrigin(...origin).moveTo(x, y).lineTo(x + 10, y + miss).build() as PolygonPath;
  const LEVEL: PathConstraint[] = [{ kind: 'horizontal', segment: [0, 1] }];

  it('judges what an edit placed from the origin it was stored from', () => {
    const r = constrainPathsEdit([{
      before: level([0, 0], 0, 0, 0), after: level([0, 1e6], 0, 1e6, 0.05), constraints: LEVEL, locked: true,
    }]);
    expect(r.items[0].unsatisfied).toEqual([0]);
    expect(r.converged).toBe(false);
  });

  it('keeps a constraint that held to its path\'s rounding when the whole path moves to a nearer origin', () => {
    const before = level([0, 0], 0, 1e6, 0.0625);
    const after = level([0, 0], 500, 0, 0.0625);
    const near = level([400, 0], 500, 0, 0.0625);
    for (const moved of [after, near]) {
      const r = constrainPathsEdit([{ before, after: moved, constraints: LEVEL, locked: true }]);
      expect(r.items[0].unsatisfied).toEqual([]);
      expect(r.converged).toBe(true);
      expect(r.items[0].path).toBe(moved);
    }
  });
});


it('keeps the edited handle after reversing its subpath', () => {
  const before = new PathBuilder().moveTo(-50, 0).curveTo(-40, 0, -15, 0, 0, 0)
    .curveTo(10, 0, 40, 0, 50, 0).build() as PolygonPath;
  const edit = editAnchorSetTracked(before, (set) => {
    reverseSubpaths(set);
    moveHandleTo(set, 1, 'out', -15, 3, true);
  })!;
  const r = constrainPathsEdit([{
    before, after: edit.path, origins: edit.origins, constraints: [{ kind: 'tangent', anchor: 1 }],
  }]);
  expect(r.converged).toBe(true);
  const anchor = pathAnchorPoints(r.items[0].path)[1];
  expect(anchor.outHandle).toEqual({ x: -15, y: 3 });
  expect(anchor.inHandle!.y).toBeLessThan(0);
});


it('uses the new origin for both ends when only one endpoint moved', () => {
  const before = new PathBuilder().setOrigin(0, 0).moveTo(0, 1e6).lineTo(10, 1e6).build() as PolygonPath;
  const after = new PathBuilder().setOrigin(0, 1e6).moveTo(0, 1e6).lineTo(15, 1e6 + 0.05).build() as PolygonPath;
  const r = constrainPathsEdit([{ before, after, constraints: [{ kind: 'horizontal', segment: [0, 1] }], locked: true }]);
  expect(r.items[0].unsatisfied).toEqual([0]);
  expect(r.converged).toBe(false);
});


it('does not carry rounding for an edited tangent handle', () => {
  const before = new PathBuilder().setOrigin(0, 0).moveTo(-50, 1e6).curveTo(-40, 1e6, -10, 1e6, 0, 1e6)
    .curveTo(10, 1e6, 40, 1e6, 50, 1e6).build() as PolygonPath;
  const after = new PathBuilder().setOrigin(0, 0).moveTo(-50, 0).curveTo(-40, 0, -10, 0, 0, 0)
    .curveTo(10, 0.1, 40, 0, 50, 0).build() as PolygonPath;
  const r = constrainPathsEdit([{ before, after, constraints: [{ kind: 'tangent', anchor: 1 }], locked: true }]);
  expect(r.items[0].unsatisfied).toEqual([0]);
  expect(r.converged).toBe(false);
});


it('carries rounding across a rebase that leaves both anchors where they are', () => {
  const before = new PathBuilder().setOrigin(0, 0).moveTo(0, 1e6).lineTo(10, 1e6 + 0.0625).build() as PolygonPath;
  const after = new PathBuilder().setOrigin(0, 1e6).moveTo(0, 1e6).lineTo(10, 1e6 + 0.0625).build() as PolygonPath;
  const r = constrainPathsEdit([{ before, after, constraints: [{ kind: 'horizontal', segment: [0, 1] }], locked: true }]);
  expect(r.converged).toBe(true);
  expect(r.items[0].unsatisfied).toEqual([]);
});


it('keeps an onPath that named no segment before an unrelated edit', () => {
  const before = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(20, 0).lineTo(30, 0).build() as PolygonPath;
  const edit = drag(before, 3, 0, 5);
  const constraints: PathConstraint[] = [{ kind: 'onPath', anchor: 1, segment: [0, 2] }];
  for (const replaces of [false, true]) {
    const r = constrainPathsEdit([{ before, after: edit.path, origins: edit.origins, constraints, replaces }]);
    expect(r.items[0].constraints).toEqual(constraints);
    expect(r.items[0].unsatisfied).toEqual([0]);
    expect(r.converged).toBe(!replaces);
  }
});


it('rejects a segment whose endpoints come from separate occurrences of one path', () => {
  const probe = new PathBuilder().moveTo(5, 0).build() as PolygonPath;
  const line = new PathBuilder().moveTo(0, 0).lineTo(10, 0).build() as PolygonPath;
  const link: PathLink = { paths: [0, 1, 1], constraint: { kind: 'onPath', anchor: 0, segment: [1, 4] } };
  const r = constrainPathsEdit([
    { before: probe, after: probe, constraints: [] },
    { before: line, after: line, constraints: [] },
  ], [link]);
  expect(r.links).toEqual([{ constraint: link.constraint, satisfied: false }]);
});


it('keeps a reversed loop link failing when its ends were named through separate views', () => {
  const probe = new PathBuilder().moveTo(7.5, 0).build() as PolygonPath;
  const loop = new PathBuilder().moveTo(0, 0).curveTo(10, 0, 10, 0, 0, 0).close().build() as PolygonPath;
  expect(pathAnchorPoints(loop)).toHaveLength(1);
  const edit = editAnchorSetTracked(loop, (set) => { reverseSubpaths(set); })!;
  const link: PathLink = {
    paths: [0, 1, 1], constraint: { kind: 'onPath', anchor: 0, segment: [1, 2] },
    projections: [null, null, { scale: { x: 1, y: 2 }, offset: { x: 0, y: 0 } }],
  };
  const r = constrainPathsEdit([
    { before: probe, after: probe, constraints: [] },
    { before: loop, after: edit.path, origins: edit.origins, constraints: [] },
  ], [link]);
  expect(r.links).toEqual([{ constraint: link.constraint, satisfied: false }]);
  expect(r.items.map((it) => it.path)).toEqual([probe, edit.path]);
});

it('keeps an on-path constraint that held within the old rounding across a locked rebase', () => {
  const path = (origin: number, y: number) => new PathBuilder().setOrigin(origin, 0)
    .moveTo(99_999, -1).lineTo(100_001, 1).moveTo(100_000, y).lineTo(100_000, 1).build() as PolygonPath;
  const before = path(0, 0.0035);
  const constraints: PathConstraint[] = [{ kind: 'onPath', anchor: 2, segment: [0, 1] }];
  const edit = (y: number) => constrainPathsEdit([{ before, after: path(100_000, y), constraints, locked: true }]);
  expect(edit(0.0035).converged).toBe(true);
  expect(edit(0.03).items[0].unsatisfied).toEqual([0]);
});

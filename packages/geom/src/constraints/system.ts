/**
 * The damped Gauss-Newton iteration behind `solveConstraints`: the residual rows of the
 * constraints solved, how freely each coordinate moves, and the steps that settle them.
 */

import type { Excess } from './excess';
import type { ConstraintPoint } from './points';
import {
  frameAt, handleAt, nearestParam, residualRows, spaceSize, writeResiduals, type ResidualSpace,
} from './residuals';
import { CONSTRAINT_TOLERANCE, residualSize } from './check';
import { NormalSystem } from './sparse';
import { constraintAnchors, type PathConstraint } from './types';
import type { SolveConstraintsOptions } from './solve';

/** How freely an `onPath` parameter moves, over the square of its segment's chord: freely enough that the anchor slides along before anything bends. */
const PARAM_MOBILITY = 1e6;

/** How freely held and still anchors move. */
export interface Tiers {
  held: number;
  still: number;
  /** Anchors whose group holds with its held and still anchors kept where they are: those stay put whatever the tier. */
  firm?: ReadonlySet<number>;
  /** Anchors whose group holds with only its held ones giving way: its still ones stay put. */
  rooted?: ReadonlySet<number>;
}

interface Row {
  c: PathConstraint;
  /** Its index in the constraints solved. */
  index: number;
  /** First residual row. */
  at: number;
  /** Where an `onPath` constraint's parameter sits in the coordinates; -1 for any other. */
  param: number;
  space: ResidualSpace;
}

export interface System {
  rows: Row[];
  m: number;
  /** Built on first read, so a system whose residuals already hold never pays for it. */
  normal(mixed: boolean): NormalSystem;
  pinned: Pick<ReadonlySet<number>, 'has'>;
  mobility: Float64Array;
  /** Coordinates: the points', then a parameter per `onPath`. */
  size: number;
}

function residualsOf(sys: System, x: Float64Array, excess?: Excess): Float64Array {
  const r = new Float64Array(sys.m);
  for (const row of sys.rows) {
    writeResiduals(row.c, x, row.space, r, row.at, undefined, row.param);
    if (!excess) continue;
    const rows = residualRows(row.c);
    const clipped = excess.at(r, row.at, rows, row.index);
    r[row.at] = clipped.x;
    if (rows === 2) r[row.at + 1] = clipped.y;
  }
  return r;
}

/** Load the analytic Jacobian at `x` into the normal system. */
function loadJacobian(sys: System, normal: NormalSystem, x: Float64Array, excess?: Excess): void {
  normal.clear();
  const scratch = new Float64Array(2);
  for (const row of sys.rows) {
    if (!excess) {
      writeResiduals(row.c, x, row.space, scratch, 0, (k, v, d) => normal.add(row.at + k, v, d), row.param);
      continue;
    }
    const rows = residualRows(row.c);
    const derivatives: (readonly [number, number, number])[] = [];
    writeResiduals(row.c, x, row.space, scratch, 0, (k, v, d) => { derivatives.push([k, v, d]); }, row.param);
    const { xx, xy, yx, yy } = excess.at(scratch, 0, rows, row.index);
    for (const [k, v, d] of derivatives) {
      normal.add(row.at, v, d * (k === 0 ? xx : xy));
      if (rows === 2) normal.add(row.at + 1, v, d * (k === 0 ? yx : yy));
    }
  }
}

/**
 * The damped minimum-norm step for residuals `r` at the loaded Jacobian, or
 * null when it cannot be taken. A parameter at an end of its segment that the
 * step would push past it is held there, and the step taken again without it.
 */
function stepOf(sys: System, normal: NormalSystem, x: Float64Array, r: Float64Array, lambda: number): Float64Array | null {
  const y = normal.solve(r, lambda);
  const delta = y && normal.step(y);
  if (!delta) return null;
  const stuck = sys.rows.filter(({ param: p }) =>
    p >= 0 && sys.mobility[p] > 0 && ((x[p] <= 0 && delta[p] < 0) || (x[p] >= 1 && delta[p] > 0)));
  if (stuck.length === 0) return delta;
  const keep = stuck.map(({ param }) => sys.mobility[param]);
  for (const { param } of stuck) sys.mobility[param] = 0;
  const again = normal.solve(r, lambda);
  const out = again && normal.step(again);
  stuck.forEach(({ param }, k) => { sys.mobility[param] = keep[k]; });
  return out;
}

const sumSq = (r: Float64Array) => r.reduce((s, v) => s + v * v, 0);
/** The largest miss among `sys`'s constraints, each measured by {@link residualSize}. */
const worstOf = (sys: System, r: Float64Array) =>
  sys.rows.reduce((s, row) => Math.max(s, residualSize(r, row.at, residualRows(row.c))), 0);

/** The coordinates `c` reads, its parameter at `param`. */
export function coordinatesOf(c: PathConstraint, count: number, param: number): number[] {
  if (c.kind === 'tangent') {
    const h = handleAt(count, c.anchor);
    return [h, h + 1, h + 2, h + 3];
  }
  const anchors = constraintAnchors(c).flatMap((i) => [2 * i, 2 * i + 1]);
  if (c.kind !== 'onPath') return anchors;
  const out = handleAt(count, c.segment[0]) + 2;
  const inn = handleAt(count, c.segment[1]);
  return [...anchors, out, out + 1, inn, inn + 1, param];
}

/** Rounding excess may mix both axes into either row. The ordinary solve reads only its own axis. */
function rowCoordinates(row: Row, count: number, mixed: boolean): Int32Array[] {
  const vars = coordinatesOf(row.c, count, row.param);
  if (residualRows(row.c) === 1) return [Int32Array.from(vars)];
  if (mixed) {
    const both = Int32Array.from(vars);
    return [both, both];
  }
  return [0, 1].map((axis) => Int32Array.from(vars.filter((v) => v === row.param || v % 2 === axis)));
}

/**
 * How freely each coordinate moves: anchors and the handles a tangent reads, the held ones at
 * `tiers.held`, still ones at `tiers.still`, pinned ones not at all.
 */
export function mobilityOf(
  points: readonly ConstraintPoint[],
  active: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  { held: heldMobility, still: stillMobility, firm, rooted }: Tiers,
  pinned: Pick<ReadonlyMap<number, ConstraintPoint>, 'has' | 'keys'>,
): Float64Array {
  const count = points.length;
  const params = active.filter((c): c is PathConstraint & { kind: 'onPath' } => c.kind === 'onPath');
  const mobility = new Float64Array(spaceSize(count) + params.length);
  mobility.fill(1, 0, 2 * count);
  const hold = (anchors: Iterable<number> | undefined, by: (i: number) => number) => {
    for (const i of anchors ?? []) if (i >= 0 && i < count) mobility.fill(by(i), 2 * i, 2 * i + 2);
  };
  hold(opts.held, (i) => (firm?.has(i) ? 0 : heldMobility));
  hold(opts.still, (i) => (firm?.has(i) || rooted?.has(i) ? 0 : stillMobility));
  params.forEach((c, k) => {
    const [a, b] = c.segment.map((i) => points[i]);
    mobility[spaceSize(count) + k] = PARAM_MOBILITY / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 + 1e-6);
  });
  for (const i of pinned.keys()) mobility.fill(0, 2 * i, 2 * i + 2);
  for (const c of active) {
    if (c.kind === 'tangent') mobility.fill(1, handleAt(count, c.anchor), handleAt(count, c.anchor) + 4);
  }
  for (const { anchor, side } of opts.heldHandles ?? []) {
    if (anchor < 0 || anchor >= count) continue;
    const h = handleAt(count, anchor) + (side === 'out' ? 2 : 0);
    if (mobility[h] > 0) mobility.fill(firm?.has(anchor) ? 0 : heldMobility, h, h + 2);
  }
  for (const i of opts.locked ?? []) {
    mobility.fill(0, 2 * i, 2 * i + 2);
    mobility.fill(0, handleAt(count, i), handleAt(count, i) + 4);
  }
  return mobility;
}

/** The system for the constraints at `activeIndices`, with the anchors `pinned` holds still. */
export function buildSystem(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  activeIndices: readonly number[],
  pinned: Pick<ReadonlyMap<number, ConstraintPoint>, 'has' | 'keys'>,
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): System {
  const count = points.length;
  const active = activeIndices.map((i) => constraints[i]);
  const mobility = mobilityOf(points, active, opts, tiers, pinned);
  const rows: Row[] = [];
  let m = 0;
  let size = spaceSize(count);
  const frames = new Map<number, ResidualSpace>();
  const spaceAt = (angle: number) => {
    let space = frames.get(angle);
    if (!space) {
      space = { frame: frameAt(angle), count };
      frames.set(angle, space);
    }
    return space;
  };
  for (const i of activeIndices) {
    const c = constraints[i];
    const height = residualRows(c);
    if (height === 0) continue;
    const param = c.kind === 'onPath' ? size++ : -1;
    const space = spaceAt(opts.axisAngles?.[i] ?? opts.axisAngle ?? 0);
    const maps = opts.projections?.[i];
    rows.push({ c, index: i, at: m, param, space: maps ? { ...space, maps } : space });
    m += height;
  }
  return withNormal({ rows, m, pinned, mobility, size }, count);
}

type OnPathRow = Row & { c: PathConstraint & { kind: 'onPath' } };

interface SlidingGroup {
  anchors: number[];
  rows: OnPathRow[];
}

function slidingGroups(rows: readonly OnPathRow[], sys: System, opts: SolveConstraintsOptions): SlidingGroup[] {
  const held = new Set(opts.held);
  const still = new Set(opts.still);
  const sliding = new Set(rows.map(({ c }) => c.anchor)
    .filter((a) => held.has(a) && !still.has(a) && !sys.pinned.has(a) && !opts.locked?.has(a)));
  const touching = new Map<number, OnPathRow[]>();
  for (const row of rows) {
    if (!sliding.has(row.c.anchor)) continue;
    for (const a of new Set([row.c.anchor, ...row.c.segment])) {
      if (!sliding.has(a)) continue;
      const at = touching.get(a);
      if (at) at.push(row);
      else touching.set(a, [row]);
    }
  }
  const groups: SlidingGroup[] = [];
  const seen = new Set<number>();
  for (const a of sliding) {
    if (seen.has(a)) continue;
    const anchors = [a];
    const bound = new Set<OnPathRow>();
    seen.add(a);
    for (const next of anchors) {
      for (const row of touching.get(next) ?? []) {
        if (bound.has(row)) continue;
        bound.add(row);
        for (const endpoint of [row.c.anchor, ...row.c.segment]) {
          if (!sliding.has(endpoint) || seen.has(endpoint)) continue;
          seen.add(endpoint);
          anchors.push(endpoint);
        }
      }
    }
    groups.push({ anchors, rows: [...bound] });
  }
  return groups;
}

/**
 * Start each parameter at its nearest point. Held anchors slide together where
 * their bindings share an anchor, while the other anchors stay put.
 */
function startOnPaths(
  sys: System, y: Float64Array, count: number, opts: SolveConstraintsOptions, params?: ReadonlyMap<number, number>,
): number {
  let iterations = 0;
  const rows = sys.rows.filter((row): row is OnPathRow => row.c.kind === 'onPath');
  const nearest = (row: OnPathRow, x: Float64Array) => nearestParam(row.c, x, count, row.space.maps);
  for (const group of slidingGroups(rows, sys, opts)) {
    const at = y.slice();
    for (const row of group.rows) at[row.param] = nearest(row, at);
    const own = slidingSystem(sys, group, count);
    const done = iterate(own, at, opts);
    iterations += done.iterations;
    if (worstOf(own, done.residuals) <= CONSTRAINT_TOLERANCE
      && preservesOtherRows(sys, group, y, at, nearest, Math.max(opts.tolerance ?? 0, CONSTRAINT_TOLERANCE))) {
      for (const a of group.anchors) y.set(at.subarray(2 * a, 2 * a + 2), 2 * a);
    }
  }
  for (const row of rows) y[row.param] = params?.get(row.index) ?? nearest(row, y);
  return iterations;
}

function preservesOtherRows(
  sys: System, group: SlidingGroup, before: Float64Array, after: Float64Array,
  nearest: (row: OnPathRow, x: Float64Array) => number, tolerance: number,
): boolean {
  const sliding = new Set(group.anchors);
  const own = new Set<Row>(group.rows);
  const old = before.slice();
  const r = new Float64Array(2);
  const miss = (row: Row, x: Float64Array) => {
    if (row.c.kind === 'onPath') x[row.param] = nearest({ ...row, c: row.c }, x);
    writeResiduals(row.c, x, row.space, r, 0, undefined, row.param);
    return residualSize(r, 0, residualRows(row.c));
  };
  return sys.rows.every((row) => own.has(row)
    || !constraintAnchors(row.c).some((a) => sliding.has(a))
    || miss(row, after) <= Math.max(tolerance, miss(row, old)));
}

/** Free the sliding anchors and their parameters, holding the rest of the geometry in place. */
function slidingSystem(sys: System, { anchors, rows }: SlidingGroup, count: number): System {
  const mobility = new Float64Array(sys.size);
  for (const a of anchors) mobility.fill(1, 2 * a, 2 * a + 2);
  for (const { param } of rows) mobility[param] = sys.mobility[param];
  const own = rows.map((row, k) => ({ ...row, at: 2 * k }));
  return withNormal({ rows: own, m: 2 * own.length, pinned: sys.pinned, mobility, size: sys.size }, count);
}

function withNormal(system: Omit<System, 'normal'>, count: number): System {
  let own: NormalSystem | undefined;
  let combined: NormalSystem | undefined;
  const build = (mixed: boolean) => new NormalSystem(system.rows.flatMap((row) => rowCoordinates(row, count, mixed)), system.mobility);
  return { ...system, normal: (mixed) => mixed ? combined ??= build(true) : own ??= build(false) };
}

/** What {@link settle} and its steps end at. */
export interface Settled {
  iterations: number;
  residuals: Float64Array;
  /**
   * Whether it stopped short of holding: at a stationary point, where no step at any damping makes things
   * better, or out of iterations, still creeping toward one (a segment shrinking toward a point, say).
   */
  stalled: boolean;
}

/**
 * Run the damped solve for `sys` on its coordinates `y`, in place, answering the residuals it ends at. Each
 * `onPath` parameter starts at the point nearest its anchor, or at what `params` gives its constraint's index.
 */
export function settle(
  sys: System,
  y: Float64Array,
  points: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
  params?: ReadonlyMap<number, number>,
  excess?: Excess,
): Settled {
  if (excess) {
    for (const row of sys.rows) {
      if (row.c.kind === 'onPath') y[row.param] = nearestParam(row.c, y, points.length, row.space.maps);
    }
    return iterate(sys, y, opts, excess);
  }
  const sliding = startOnPaths(sys, y, points.length, opts, params);
  const done = iterate(sys, y, opts);
  return { ...done, iterations: sliding + done.iterations };
}

/** The damped steps from `y`, taken in place until every row holds or none helps. */
function iterate(
  sys: System, y: Float64Array, { maxIterations = 100, tolerance = 1e-7 }: SolveConstraintsOptions, excess?: Excess,
): Settled {
  const stopping = excess ? Number.EPSILON : tolerance;
  let r = residualsOf(sys, y, excess);
  let lambda = 1e-6;
  let iterations = 0;
  while (!(worstOf(sys, r) <= stopping) && iterations < maxIterations && lambda < 1e12) {
    iterations++;
    const normal = sys.normal(excess !== undefined);
    loadJacobian(sys, normal, y, excess);
    const before = sumSq(r);
    for (; lambda < 1e12; lambda *= 10) {
      const delta = stepOf(sys, normal, y, r, lambda);
      if (!delta) continue;
      const next = y.map((v, i) => v + delta[i]);
      for (const row of sys.rows) {
        if (row.param >= 0) next[row.param] = Math.min(1, Math.max(0, next[row.param]));
      }
      const rn = residualsOf(sys, next, excess);
      if (sumSq(rn) < before) {
        y.set(next);
        r = rn;
        lambda = Math.max(lambda / 3, 1e-12);
        break;
      }
    }
  }
  return { iterations, residuals: excess ? residualsOf(sys, y) : r, stalled: !(worstOf(sys, r) <= stopping) };
}

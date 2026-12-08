/**
 * A damped Gauss-Newton solve for anchor constraints: from the state an edit
 * left, the smallest weighted move of the anchors and handles that makes
 * every residual zero. Each step is the minimum-norm solution of the
 * linearized system, `Δ = -M Jᵀ (J M Jᵀ + λI)⁻¹ r`, where `M` weighs how
 * freely each coordinate may move; λ grows when a step makes things worse and
 * shrinks when it helps, which is the Levenberg-Marquardt schedule run on the
 * constraint side.
 *
 * A handle is a coordinate of its own only where a `tangent` reads it; any
 * other rides with its anchor, as an offset nothing changes.
 */

import {
  CONSTRAINT_TOLERANCE, collapsedBy, residualSize, unsatisfiedConstraints, type UnsatisfiedConstraintsOptions,
} from './check';
import { constraintApplies, pack, unpack, type ConstraintPoint, type HandleRef } from './points';
import {
  frameAt, handleAt, nearestParam, residualRows, spaceSize, writeResiduals, type ResidualSpace,
} from './residuals';
import { constraintGroups } from './groups';
import { NormalSystem } from './sparse';
import { constraintAnchors, type PathConstraint } from './types';

/** How freely a held anchor moves, against 1 for any other: it gives way only when nothing else can. */
const HELD_MOBILITY = 1e-3;

/** How freely a `still` anchor moves: less again than a held one, so it gives way only when held ones cannot. */
const STILL_MOBILITY = HELD_MOBILITY ** 2;

/** How freely an `onPath` parameter moves, over the square of its segment's chord: freely enough that the anchor slides along before anything bends. */
const PARAM_MOBILITY = 1e6;

/** Options for {@link solveConstraints}. */
export interface SolveConstraintsOptions {
  /** Anchors the edit put where they are — the dragged ones. They move only when no other anchor can satisfy the constraints. */
  held?: Iterable<number>;
  /** Handles the edit put where they are, held the way `held` holds anchors. */
  heldHandles?: Iterable<HandleRef>;
  /**
   * Anchors the edit left where they were, on a path it did not touch. They are held more firmly than
   * `held` ones: they give way only when no other anchor, held ones included, can satisfy the constraints.
   */
  still?: Iterable<number>;
  /** Anchors and handles fixed at their input positions throughout the solve. */
  locked?: ReadonlySet<number>;
  /** Where each anchor was before the edit, which is where a `fixed` constraint keeps it. Default: where it is now. */
  reference?: readonly (ConstraintPoint | undefined)[];
  /** Radians the frame `horizontal` and `vertical` read is turned from the world's axes. Default 0. */
  axisAngle?: number;
  /** A frame per constraint, by index, over `axisAngle` — for constraints gathered from paths drawn in different frames. */
  axisAngles?: readonly (number | undefined)[];
  /** See {@link UnsatisfiedConstraintsOptions.projections}. */
  projections?: UnsatisfiedConstraintsOptions['projections'];
  /** Indices of constraints to leave out of the solve — ones already known not to hold. */
  skip?: Iterable<number>;
  /** Default 100, and as many again for a group of constraints sharing anchors that has to solve on its own. */
  maxIterations?: number;
  /**
   * The largest residual the solve stops at. Default 1e-7. `converged` and `unsatisfied` are judged at
   * no tighter than {@link CONSTRAINT_TOLERANCE}, so a solve stopped short of this can still report converged.
   */
  tolerance?: number;
  /**
   * Whether the points are stored as float32, as a path's are: each residual is then judged with the
   * rounding storing its coordinates can put into it, as `unsatisfiedConstraints` judges it.
   */
  float32?: boolean;
  /** See {@link UnsatisfiedConstraintsOptions.storedFrom}. */
  storedFrom?: readonly ({ x: number; y: number } | undefined)[];
}

/** What {@link solveConstraints} answers. */
export interface SolveConstraintsResult {
  /** Every anchor, moved, with its handles. */
  points: ConstraintPoint[];
  /**
   * Whether every constraint not skipped holds, judged at the larger of `tolerance` and
   * {@link CONSTRAINT_TOLERANCE}: false when one cannot apply.
   */
  converged: boolean;
  iterations: number;
  /** Indices of the constraints that do not hold in `points`, skipped ones included. */
  unsatisfied: number[];
}

/** How freely held and still anchors move, in that order. */
type Tiers = readonly [held: number, still: number];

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

interface System {
  rows: Row[];
  m: number;
  normal: NormalSystem;
  pinned: ReadonlySet<number>;
  mobility: Float64Array;
  /** Coordinates: the points', then a parameter per `onPath`. */
  size: number;
}

function residualsOf(sys: System, x: Float64Array): Float64Array {
  const r = new Float64Array(sys.m);
  for (const row of sys.rows) writeResiduals(row.c, x, row.space, r, row.at, undefined, row.param);
  return r;
}

/** Load the analytic Jacobian at `x` into the normal system. */
function loadJacobian(sys: System, x: Float64Array): void {
  const { normal } = sys;
  normal.clear();
  const scratch = new Float64Array(2);
  for (const row of sys.rows) {
    writeResiduals(row.c, x, row.space, scratch, 0, (k, v, d) => normal.add(row.at + k, v, d), row.param);
  }
}

/**
 * The damped minimum-norm step for residuals `r` at the loaded Jacobian, or
 * null when it cannot be taken. A parameter at an end of its segment that the
 * step would push past it is held there, and the step taken again without it.
 */
function stepOf(sys: System, x: Float64Array, r: Float64Array, lambda: number): Float64Array | null {
  const y = sys.normal.solve(r, lambda);
  const delta = y && sys.normal.step(y);
  if (!delta) return null;
  const stuck = sys.rows.filter(({ param: p }) =>
    p >= 0 && sys.mobility[p] > 0 && ((x[p] <= 0 && delta[p] < 0) || (x[p] >= 1 && delta[p] > 0)));
  if (stuck.length === 0) return delta;
  const keep = stuck.map(({ param }) => sys.mobility[param]);
  for (const { param } of stuck) sys.mobility[param] = 0;
  const again = sys.normal.solve(r, lambda);
  const out = again && sys.normal.step(again);
  stuck.forEach(({ param }, k) => { sys.mobility[param] = keep[k]; });
  return out;
}

const sumSq = (r: Float64Array) => r.reduce((s, v) => s + v * v, 0);
/** The largest miss among `sys`'s constraints, each measured by {@link residualSize}. */
const worstOf = (sys: System, r: Float64Array) =>
  sys.rows.reduce((s, row) => Math.max(s, residualSize(r, row.at, residualRows(row.c))), 0);

/** The coordinates `c` reads, its parameter at `param`. */
function coordinatesOf(c: PathConstraint, count: number, param: number): number[] {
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

/**
 * How freely each coordinate moves: anchors and the handles a tangent reads, the held ones at
 * `heldMobility`, still ones at `stillMobility`, pinned ones not at all.
 */
function mobilityOf(
  points: readonly ConstraintPoint[],
  active: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  [heldMobility, stillMobility]: Tiers,
  pinned: ReadonlySet<number>,
): Float64Array {
  const count = points.length;
  const params = active.filter((c): c is PathConstraint & { kind: 'onPath' } => c.kind === 'onPath');
  const mobility = new Float64Array(spaceSize(count) + params.length);
  mobility.fill(1, 0, 2 * count);
  const hold = (anchors: Iterable<number> | undefined, by: number) => {
    for (const i of anchors ?? []) {
      if (i >= 0 && i < count) mobility.fill(by, 2 * i, 2 * i + 2);
    }
  };
  hold(opts.still, stillMobility);
  hold(opts.held, heldMobility);
  params.forEach((c, k) => {
    const [a, b] = c.segment.map((i) => points[i]);
    mobility[spaceSize(count) + k] = PARAM_MOBILITY / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 + 1e-6);
  });
  for (const i of pinned) mobility.fill(0, 2 * i, 2 * i + 2);
  for (const c of active) {
    if (c.kind === 'tangent') mobility.fill(1, handleAt(count, c.anchor), handleAt(count, c.anchor) + 4);
  }
  for (const { anchor, side } of opts.heldHandles ?? []) {
    if (anchor < 0 || anchor >= count) continue;
    const h = handleAt(count, anchor) + (side === 'out' ? 2 : 0);
    if (mobility[h] > 0) mobility.fill(heldMobility, h, h + 2);
  }
  for (const i of opts.locked ?? []) {
    mobility.fill(0, 2 * i, 2 * i + 2);
    mobility.fill(0, handleAt(count, i), handleAt(count, i) + 4);
  }
  return mobility;
}

/** The system for the constraints at `activeIndices`, with the anchors `pinned` holds still. */
function buildSystem(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  activeIndices: readonly number[],
  pinned: ReadonlySet<number>,
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): System {
  const count = points.length;
  const active = activeIndices.map((i) => constraints[i]);
  const mobility = mobilityOf(points, active, opts, tiers, pinned);
  const rows: Row[] = [];
  const rowCols: Int32Array[] = [];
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
    const projection = opts.projections?.[i];
    rows.push({ c, index: i, at: rowCols.length, param, space: projection ? { ...space, projection } : space });
    const vars = Int32Array.from(coordinatesOf(c, count, param));
    for (let k = 0; k < height; k++) rowCols.push(vars);
  }
  const normal = new NormalSystem(rowCols, mobility);
  return { rows, m: rowCols.length, normal, pinned, mobility, size };
}

/**
 * Move `points` the least that makes `constraints` hold. Anchors named by a
 * `fixed` constraint go back to `reference` and stay there; `held` anchors
 * and `heldHandles` stay where they are when the rest can satisfy the
 * constraints, and give way as little as they must when not, and `still`
 * anchors less again. When the
 * constraints cannot all hold, `converged` is false and `unsatisfied` names
 * the ones that do not.
 */
export function solveConstraints(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions = {},
): SolveConstraintsResult {
  const held = [...(opts.held ?? [])];
  const heldHandles = [...(opts.heldHandles ?? [])];
  const still = [...(opts.still ?? [])];
  const skip = [...(opts.skip ?? [])];
  const withHeld = { ...opts, held, heldHandles, still, skip };
  if (held.length > 0 || heldHandles.length > 0 || still.length > 0) {
    const firm = solveWith(points, constraints, withHeld, [0, 0]);
    // One that cannot apply fails either way, so it is no reason to move what the edit held.
    if (firm.result.unsatisfied.every((i) => skip.includes(i) || !constraintApplies(constraints[i], points))
      && firm.settled) return firm.result;
  }
  return solveWith(points, constraints, withHeld, [HELD_MOBILITY, STILL_MOBILITY]).result;
}

function solveWith(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): { result: SolveConstraintsResult; settled: boolean } {
  const { tolerance = 1e-7 } = opts;
  const judgedAt = Math.max(tolerance, CONSTRAINT_TOLERANCE);
  const skip = new Set(opts.skip ?? []);
  const activeIndices = constraints.flatMap((c, i) => (!skip.has(i) && constraintApplies(c, points) ? [i] : []));
  const pinned = new Set(activeIndices.flatMap((i) => {
    const c = constraints[i];
    return c.kind === 'fixed' ? [c.anchor] : [];
  }));
  const start = pack(points, (i) => (pinned.has(i) && !opts.locked?.has(i) ? opts.reference?.[i] ?? points[i] : points[i]));
  const worst = new Map<number, number>();
  const run = (indices: readonly number[], x: Float64Array) => {
    const sys = buildSystem(points, constraints, indices, pinned, opts, tiers);
    const y = new Float64Array(sys.size);
    y.set(x.subarray(0, start.length));
    const done = settle(sys, y, points, opts);
    for (const row of sys.rows) worst.set(row.index, residualSize(done.residuals, row.at, residualRows(row.c)));
    return { sys, y, iterations: done.iterations };
  };
  const whole = run(activeIndices, start);
  const x = whole.y.slice(0, start.length);
  let { iterations } = whole;
  let out = unpack(x, points);
  let unsatisfied = judge(points, out, constraints, opts, judgedAt);
  // One damping shared by every group can stall them all for one's sake, so a group left failing
  // solves again on its own, from where it started: the whole then holds when each group would.
  const failing = new Set(unsatisfied);
  const fails = (group: readonly number[]) => group.some((i) => failing.has(i) || !((worst.get(i) ?? 0) <= tolerance));
  const groups = fails(activeIndices) ? constraintGroups(constraints, activeIndices) : [];
  for (const group of groups.length > 1 ? groups.filter(fails) : []) {
    const own = [...new Set(group.flatMap((i) => coordinatesOf(constraints[i], points.length, -1)))].filter((v) => v >= 0);
    const from = x.slice();
    for (const v of own) from[v] = start[v];
    const again = run(group, from);
    for (const v of own) x[v] = again.y[v];
    iterations += again.iterations;
  }
  if (groups.length > 1) {
    out = unpack(x, points);
    unsatisfied = judge(points, out, constraints, opts, judgedAt);
  }
  // A residual float32 storage explains, which no move of the coordinates can remove, still settles.
  const settled = [...worst].every(([i, v]) => v <= judgedAt || (!!opts.float32 && !unsatisfied.includes(i)));
  return {
    result: { points: out, converged: settled && unsatisfied.every((i) => skip.has(i)), iterations, unsatisfied },
    settled,
  };
}

/** The constraints that do not hold in `out`, or that the move from `points` held only by collapsing. */
function judge(
  points: readonly ConstraintPoint[],
  out: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  tolerance: number,
): number[] {
  const { axisAngle, axisAngles, projections, reference, float32, storedFrom } = opts;
  const judging: UnsatisfiedConstraintsOptions = { axisAngle, axisAngles, projections, reference, tolerance, float32, storedFrom };
  return [...new Set([
    ...unsatisfiedConstraints(out, constraints, judging),
    ...collapsedBy(points, out, constraints, new Set(opts.skip ?? []), projections),
  ])].sort((a, b) => a - b);
}

/** Run the damped solve for `sys` on its coordinates `y`, in place, answering the residuals it ends at. */
function settle(
  sys: System,
  y: Float64Array,
  points: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
): { iterations: number; residuals: Float64Array } {
  const { maxIterations = 100, tolerance = 1e-7 } = opts;
  // A held anchor an `onPath` binds slides: it starts from the point on its segment nearest where the edit put it.
  const held = new Set(opts.held ?? []);
  const r0 = new Float64Array(2);
  for (const row of sys.rows) {
    if (row.c.kind !== 'onPath') continue;
    y[row.param] = nearestParam(row.c, y, points.length, row.space.projection);
    const a = row.c.anchor;
    if (!held.has(a) || sys.pinned.has(a) || opts.locked?.has(a)) continue;
    writeResiduals(row.c, y, row.space, r0, 0, undefined, row.param);
    const scale = row.space.projection?.get(a)?.scale;
    y[2 * a] -= r0[0] / (scale?.x ?? 1);
    y[2 * a + 1] -= r0[1] / (scale?.y ?? 1);
  }

  let r = residualsOf(sys, y);
  let lambda = 1e-6;
  let iterations = 0;
  while (!(worstOf(sys, r) <= tolerance) && iterations < maxIterations && lambda < 1e12) {
    iterations++;
    loadJacobian(sys, y);
    const before = sumSq(r);
    for (; lambda < 1e12; lambda *= 10) {
      const delta = stepOf(sys, y, r, lambda);
      if (!delta) continue;
      const next = y.map((v, i) => v + delta[i]);
      for (const row of sys.rows) {
        if (row.param >= 0) next[row.param] = Math.min(1, Math.max(0, next[row.param]));
      }
      const rn = residualsOf(sys, next);
      if (sumSq(rn) < before) {
        y.set(next);
        r = rn;
        lambda = Math.max(lambda / 3, 1e-12);
        break;
      }
    }
  }
  return { iterations, residuals: r };
}

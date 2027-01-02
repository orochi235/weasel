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

import { Excess } from './excess';
import {
  CONSTRAINT_TOLERANCE, collapsedBy, constraintRoundingAt, residualSize, unsatisfiedConstraints, type UnsatisfiedConstraintsOptions,
} from './check';
import { constraintApplies, pack, unpack, type ConstraintPoint, type HandleRef } from './points';
import { residualRows } from './residuals';
import { constraintGroups } from './groups';
import { buildSystem, coordinatesOf, settle, type Tiers } from './system';
import { displacedStart, turnedStart } from './unfold';
import { fixedReferenceSlot } from './referenceSlots';
import { constraintAnchors, type PathConstraint } from './types';

/** How freely a held anchor moves, against 1 for any other: it gives way only when nothing else can. */
const HELD_MOBILITY = 1e-3;

/** How freely a `still` anchor moves: less again than a held one, so it gives way only when held ones cannot. */
const STILL_MOBILITY = HELD_MOBILITY ** 2;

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
  /** See {@link UnsatisfiedConstraintsOptions.referenceFrom}. */
  referenceFrom?: readonly ({ x: number; y: number } | undefined)[];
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
  const holding = held.length > 0 || heldHandles.length > 0;
  const passes: Tiers[] = [
    ...(holding || still.length > 0 ? [{ held: 0, still: 0 }] : []),
    // A mobility ratio alone would move a still anchor a little even where the held ones suffice.
    ...(holding && still.length > 0 ? [{ held: HELD_MOBILITY, still: 0 }] : []),
  ];
  // One that cannot apply fails either way, so it is no reason to move what the edit held.
  const excused = (i: number) => skip.includes(i) || !constraintApplies(constraints[i], points);
  // Only a group that fails a pass gives way further: the rest share no anchor with it.
  let kept: Pick<Tiers, 'firm' | 'rooted'> = {};
  for (const pass of passes) {
    const { result, settled } = solveWith(points, constraints, withHeld, { ...pass, ...kept });
    if (settled && result.unsatisfied.every(excused)) return result;
    const failing = new Set(result.unsatisfied);
    const groups = constraintGroups(constraints, constraints.flatMap((_, i) => (excused(i) ? [] : [i])));
    const holds = new Set(groups.filter((group) => !group.some((i) => failing.has(i)))
      .flatMap((group) => group.flatMap((i) => constraintAnchors(constraints[i]))));
    kept = pass.held === 0 ? { firm: holds } : { ...kept, rooted: holds };
  }
  return solveWith(points, constraints, withHeld, { held: HELD_MOBILITY, still: STILL_MOBILITY, ...kept }).result;
}

interface Solved {
  result: SolveConstraintsResult;
  settled: boolean;
  /** Each constraint's miss where its solve ended, by index. */
  worst: ReadonlyMap<number, number>;
  /** The constraints whose solve stopped at a stationary point short of holding, by index. */
  stalled: ReadonlySet<number>;
}

/** How far `group` is from holding: how many of its constraints fail, then its worst miss. */
type Miss = readonly [failing: number, worst: number];

function missOf(group: readonly number[], failing: ReadonlySet<number>, worst: ReadonlyMap<number, number>): Miss {
  let count = 0;
  let max = -Infinity;
  for (const i of group) {
    if (failing.has(i)) count++;
    max = Math.max(max, worst.get(i) ?? 0);
  }
  return [count, max];
}

const closer = (a: Miss, b: Miss) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);

/**
 * Solve, then give each group left failing at a stationary point two fresh starts, and keep whichever answer
 * comes closer for that group. A first-order solve stops wherever no step helps, which a set of constraints
 * that can all hold still has: a segment exactly the wrong way round, an anchor two readings pull equally both
 * ways, a curve parameter where the curve stops. Whether a group stopped there is read from how its solve
 * ended (short of holding, or holding only by collapsing), whatever its constraint kinds. The
 * starts turn its segments ({@link turnedStart}) or displace movable coordinates ({@link displacedStart}).
 * A group near the judging tolerance can then minimize only the excess over that tolerance.
 */
function solveWith(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): Solved {
  let solved = solveFrom(points, constraints, opts, tiers);
  const skip = new Set(opts.skip ?? []);
  const active = constraints.flatMap((c, i) => (!skip.has(i) && constraintApplies(c, points) ? [i] : []));
  if (!active.some((i) => solved.result.unsatisfied.includes(i))) return solved;
  for (const group of constraintGroups(constraints, active)) {
    for (const restart of [solveTurned, solveDisplaced, solveWithinTolerance]) {
      const failing = new Set(solved.result.unsatisfied);
      if (!group.some((i) => failing.has(i))) break;
      // Held only by collapsing reads as holding to the step, so it stops there as surely as at a stationary point.
      const stuck = group.some((i) => solved.stalled.has(i) || (failing.has(i) && (solved.worst.get(i) ?? 0) <= judgedAt(opts)));
      if (!stuck && restart !== solveWithinTolerance) continue;
      const again = restart(points, constraints, group, solved.result.points, opts, tiers, solved.worst);
      if (!again) continue;
      if (!closer(missOf(group, new Set(again.result.unsatisfied), again.worst), missOf(group, failing, solved.worst))) continue;
      const own = new Set(group.flatMap((i) => constraintAnchors(constraints[i])));
      const mine = new Set(group);
      const worst = new Map([...solved.worst, ...group.flatMap((i) => (again.worst.has(i) ? [[i, again.worst.get(i)!] as const] : []))]);
      const stalled = new Set([...[...solved.stalled].filter((i) => !mine.has(i)), ...[...again.stalled].filter((i) => mine.has(i))]);
      const out = solved.result.points.map((p, i) => (own.has(i) ? again.result.points[i] : p));
      solved = solvedAt(points, out, constraints, opts, worst, solved.result.iterations + again.result.iterations, stalled);
    }
  }
  return solved;
}

/** The constraints of `constraints` other than `group`'s, by index: what a solve of `group` alone skips. */
const allBut = (constraints: readonly PathConstraint[], group: readonly number[]) => {
  const mine = new Set(group);
  return constraints.flatMap((_, i) => (mine.has(i) ? [] : [i]));
};

/** Solve `group` alone from its {@link turnedStart}: once with the turned segments' lengths held, so they turn
 *  rather than shrink, then from there with only its own constraints. Null when nothing turns. */
function solveTurned(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  group: readonly number[],
  out: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): Solved | null {
  const turn = turnedStart(points, constraints, group, out, opts, tiers);
  if (!turn) return null;
  const alone = { ...opts, skip: allBut(constraints, group) };
  const projections = [...constraints.map((_, i) => opts.projections?.[i]), ...turn.projections];
  const turned = solveFrom(points, [...constraints, ...turn.lengths], { ...alone, projections }, tiers, turn.moved);
  const again = solveFrom(points, constraints, alone, tiers, new Map(turned.result.points.entries()));
  return { ...again, result: { ...again.result, iterations: turned.result.iterations + again.result.iterations } };
}

/** Solve `group` alone from its {@link displacedStart}. Null when nothing in it can move. */
function solveDisplaced(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  group: readonly number[],
  out: readonly ConstraintPoint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): Solved | null {
  const start = displacedStart(points, constraints, group, out, opts, tiers);
  if (!start) return null;
  const from = new Map<number, { x: number; y: number }>(out.map((p, i) => [i, start.moved.get(i) ?? p]));
  return solveFrom(points, constraints, { ...opts, skip: allBut(constraints, group) }, tiers, from, start.params, start.offsets);
}

/** Try a tolerance-feasible point after the ordinary residual objective leaves a group failing. */
function solveWithinTolerance(
  points: readonly ConstraintPoint[], constraints: readonly PathConstraint[], group: readonly number[],
  out: readonly ConstraintPoint[], opts: SolveConstraintsOptions, tiers: Tiers,
  worst: ReadonlyMap<number, number>,
): Solved | null {
  const tolerance = judgedAt(opts);
  const slack = constraintRoundingAt(out, constraints, group, opts);
  const bound = group.reduce((sum, i) => {
    const r = slack.get(i);
    return sum + (tolerance + (r ? Math.hypot(...r) : 0)) ** 2;
  }, 0);
  if (group.reduce((sum, i) => sum + (worst.get(i) ?? 0) ** 2, 0) > bound) return null;
  const start = pack(out);
  const handleOffsets = new Map<number, number>();
  for (let i = 2 * points.length; i < start.length; i++) handleOffsets.set(i, start[i]);
  const excess = new Excess(tolerance * (1 - 1e-6), slack);
  const attempt = solveFrom(points, constraints, { ...opts, skip: allBut(constraints, group) },
    tiers, new Map(out.entries()), undefined, handleOffsets, excess);
  return attempt.result.converged ? attempt : null;
}

/** Solve from `points`, or from `moved`'s positions for the anchors it names, each `onPath` from `params`' parameter where it gives one. */
function solveFrom(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
  moved?: ReadonlyMap<number, { x: number; y: number }>,
  params?: ReadonlyMap<number, number>,
  offsets?: ReadonlyMap<number, number>,
  excess?: Excess,
): Solved {
  const { tolerance = 1e-7 } = opts;
  const skip = new Set(opts.skip ?? []);
  const activeIndices = constraints.flatMap((c, i) => (!skip.has(i) && constraintApplies(c, points) ? [i] : []));
  const pinned = new Map<number, ConstraintPoint>();
  for (const i of activeIndices) {
    const c = constraints[i];
    if (c.kind === 'fixed' && !pinned.has(c.anchor)) {
      pinned.set(c.anchor, opts.reference?.[fixedReferenceSlot(c)] ?? points[c.anchor]);
    }
  }
  const start = pack(points, (i) => (opts.locked?.has(i) ? undefined : pinned.get(i)) ?? moved?.get(i) ?? points[i]);
  for (const [v, value] of offsets ?? []) start[v] = value;
  const worst = new Map<number, number>();
  const stalled = new Set<number>();
  const run = (indices: readonly number[], x: Float64Array) => {
    const sys = buildSystem(points, constraints, indices, pinned, opts, tiers);
    const y = new Float64Array(sys.size);
    y.set(x.subarray(0, start.length));
    const done = settle(sys, y, points, opts, params, excess);
    for (const row of sys.rows) worst.set(row.index, residualSize(done.residuals, row.at, residualRows(row.c)));
    for (const i of indices) {
      if (done.stalled) stalled.add(i);
      else stalled.delete(i);
    }
    return { sys, y, iterations: done.iterations };
  };
  const whole = run(activeIndices, start);
  const x = whole.y.slice(0, start.length);
  let { iterations } = whole;
  const unsatisfied = judge(points, unpack(x, points), constraints, opts);
  // One damping shared by every group can stall them all for one's sake, so a group left failing
  // solves again on its own, from where it started: the whole then holds when each group would.
  const failing = new Set(unsatisfied);
  const fails = (group: readonly number[]) => group.some((i) => failing.has(i) || !((worst.get(i) ?? 0) <= tolerance));
  const groups = fails(activeIndices) ? constraintGroups(constraints, activeIndices) : [];
  for (const group of groups.length > 1 ? groups.filter(fails) : []) {
    const own = [...new Set(group.flatMap((i) => coordinatesOf(constraints[i], points.length, -1)))].filter((v) => v >= 0);
    const from = x.slice();
    for (const v of own) from[v] = start[v];
    const joint = new Map(group.map((i) => [i, worst.get(i) ?? 0]));
    const jointStalled = group.filter((i) => stalled.has(i));
    const was = missOf(group, failing, worst);
    const again = run(group, from);
    iterations += again.iterations;
    const candidate = x.slice();
    for (const v of own) candidate[v] = again.y[v];
    // A rerun that ends no closer than the joint solve did keeps the joint answer.
    const now = missOf(group, new Set(judge(points, unpack(candidate, points), constraints, opts)), worst);
    if (closer(now, was)) x.set(candidate);
    else {
      for (const [i, v] of joint) worst.set(i, v);
      for (const i of group) stalled.delete(i);
      for (const i of jointStalled) stalled.add(i);
    }
  }
  return solvedAt(points, unpack(x, points), constraints, opts, worst, iterations, stalled);
}

/** The largest miss a constraint may keep and still hold. */
const judgedAt = ({ tolerance = 1e-7 }: SolveConstraintsOptions) => Math.max(tolerance, CONSTRAINT_TOLERANCE);

/** What a solve that took `points` to `out`, each constraint's miss there in `worst`, comes to. */
function solvedAt(
  points: readonly ConstraintPoint[],
  out: ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  worst: ReadonlyMap<number, number>,
  iterations: number,
  stalled: ReadonlySet<number>,
): Solved {
  const skip = new Set(opts.skip ?? []);
  const unsatisfied = judge(points, out, constraints, opts);
  const settled = [...worst].every(([i, v]) => v <= judgedAt(opts)
    || ((opts.float32 || constraints[i].kind === 'onPath') && !unsatisfied.includes(i)));
  return {
    result: { points: out, converged: settled && unsatisfied.every((i) => skip.has(i)), iterations, unsatisfied },
    settled,
    worst,
    stalled,
  };
}

/** The constraints that do not hold in `out`, or that the move from `points` held only by collapsing. */
function judge(
  points: readonly ConstraintPoint[],
  out: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
): number[] {
  const { axisAngle, axisAngles, projections, float32, storedFrom, referenceFrom } = opts;
  // A `fixed` anchor with no reference was kept where it is now, skipped or not.
  const reference = points.map((p, i) => opts.reference?.[i] ?? p);
  const judging: UnsatisfiedConstraintsOptions = { axisAngle, axisAngles, projections, reference, tolerance: judgedAt(opts), float32, storedFrom, referenceFrom };
  return [...new Set([
    ...unsatisfiedConstraints(out, constraints, judging),
    ...collapsedBy(points, out, constraints, new Set(opts.skip ?? []), projections),
  ])].sort((a, b) => a - b);
}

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
import { residualRows } from './residuals';
import { constraintGroups } from './groups';
import { buildSystem, coordinatesOf, settle, type Tiers } from './system';
import { turnedCollapsed } from './unfold';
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
}

/**
 * Solve, and where that holds a constraint only by collapsing a segment, solve once more from a start
 * with each such segment turned a little and its length held: a first-order step at an exactly
 * parallel or axis-aligned edge can only shrink it, though turning it would satisfy the constraint.
 */
function solveWith(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
): Solved {
  const first = solveFrom(points, constraints, opts, tiers);
  const skip = new Set(opts.skip ?? []);
  const collapsed = collapsedBy(points, first.result.points, constraints, skip, opts.projections);
  const turn = collapsed.length > 0 && turnedCollapsed(points, constraints, collapsed, first.result.points, opts, tiers);
  if (!turn) return first;
  const again = solveFrom(points, [...constraints, ...turn.lengths], opts, tiers, turn.moved);
  const unsatisfied = again.result.unsatisfied.filter((i) => i < constraints.length);
  if (!again.settled || unsatisfied.length < again.result.unsatisfied.length || !unsatisfied.every((i) => skip.has(i))) return first;
  return {
    result: { ...again.result, converged: true, iterations: first.result.iterations + again.result.iterations, unsatisfied },
    settled: true,
  };
}

/** Solve from `points`, or from `moved`'s positions for the anchors it names. */
function solveFrom(
  points: readonly ConstraintPoint[],
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions,
  tiers: Tiers,
  moved?: ReadonlyMap<number, { x: number; y: number }>,
): Solved {
  const { tolerance = 1e-7 } = opts;
  const judgedAt = Math.max(tolerance, CONSTRAINT_TOLERANCE);
  const skip = new Set(opts.skip ?? []);
  const activeIndices = constraints.flatMap((c, i) => (!skip.has(i) && constraintApplies(c, points) ? [i] : []));
  const pinned = new Set(activeIndices.flatMap((i) => {
    const c = constraints[i];
    return c.kind === 'fixed' ? [c.anchor] : [];
  }));
  const start = pack(points, (i) => (pinned.has(i) && !opts.locked?.has(i) ? opts.reference?.[i] ?? points[i] : moved?.get(i) ?? points[i]));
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
  // How far a group is from holding in `at`: how many of its constraints fail there, then its worst miss.
  const missOf = (group: readonly number[], at: Float64Array) => {
    const fail = new Set(at === x ? failing : judge(points, unpack(at, points), constraints, opts, judgedAt));
    return [group.filter((i) => fail.has(i)).length, Math.max(...group.map((i) => worst.get(i) ?? 0))] as const;
  };
  for (const group of groups.length > 1 ? groups.filter(fails) : []) {
    const own = [...new Set(group.flatMap((i) => coordinatesOf(constraints[i], points.length, -1)))].filter((v) => v >= 0);
    const from = x.slice();
    for (const v of own) from[v] = start[v];
    const joint = new Map(group.map((i) => [i, worst.get(i) ?? 0]));
    const was = missOf(group, x);
    const again = run(group, from);
    iterations += again.iterations;
    const candidate = x.slice();
    for (const v of own) candidate[v] = again.y[v];
    // A rerun that ends no closer than the joint solve did keeps the joint answer.
    const now = missOf(group, candidate);
    if (now[0] < was[0] || (now[0] === was[0] && now[1] < was[1])) x.set(candidate);
    else for (const [i, v] of joint) worst.set(i, v);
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
  const { axisAngle, axisAngles, projections, float32, storedFrom, referenceFrom } = opts;
  // A `fixed` anchor with no reference was kept where it is now, skipped or not.
  const reference = points.map((p, i) => opts.reference?.[i] ?? p);
  const judging: UnsatisfiedConstraintsOptions = { axisAngle, axisAngles, projections, reference, tolerance, float32, storedFrom, referenceFrom };
  return [...new Set([
    ...unsatisfiedConstraints(out, constraints, judging),
    ...collapsedBy(points, out, constraints, new Set(opts.skip ?? []), projections),
  ])].sort((a, b) => a - b);
}

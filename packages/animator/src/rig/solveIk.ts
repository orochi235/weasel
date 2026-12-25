import { getOwn, setOwn } from '@weasel-js/registry';
import { cross, mat3, wrapAngle, type GlMat3 } from '@weasel-js/geom';
import { closestIkAngle, elbowAngles } from './ikAngle';
import { compose, resolveSkeleton, toMat3 } from './resolveSkeleton';
import type { Joint, JointTransform, SkeletonPose, Skeleton } from './types';

const TAU = Math.PI * 2;

/** A point in the skeleton's space — the space `resolveSkeleton` resolves into. */
export interface IkPoint {
  x: number;
  y: number;
}

/** Bounds on a joint's rotation delta from its bind, in radians, with
 *  `-PI <= min <= max <= PI`. */
export interface IkLimit {
  min: number;
  max: number;
}

/** Options for {@link solveIk}. */
export interface SolveIkOptions {
  /** The joints the solver may rotate, root first, each the parent of the next. */
  joints: readonly string[];
  /** The end effector, in the last joint's local frame — the forearm's length
   *  along its +x for an arm, or a hand joint's bind offset. */
  tip: IkPoint;
  /** Where the tip should go, in skeleton space. A rig posed with a `root`
   *  wants the target carried back through that root's inverse first. */
  target: IkPoint;
  /** Per-joint limits, keyed by joint name. A joint without one turns freely. */
  limits?: Readonly<Record<string, IkLimit>>;
  /** Two-joint chains only: the middle joint bends toward this point, in
   *  skeleton space, under any frame the chain can be solved in. Without it the
   *  chain keeps the bend the input pose has. */
  pole?: IkPoint;
  /** Most CCD sweeps to run, a whole number. Default 32. */
  iterations?: number;
  /** Tip-to-target distance that counts as reached, in skeleton units.
   *  Default 0.01. */
  tolerance?: number;
}

/** What {@link solveIk} returns. */
export interface IkResult {
  /** The input pose with each chain joint's rotation replaced. */
  pose: SkeletonPose;
  /** Tip-to-target distance the solve ended at. */
  distance: number;
  /** Whether `distance` is within the tolerance. False for a target out of
   *  reach, which leaves the chain pointing straight at it. */
  reached: boolean;
  /** CCD sweeps run; 0 when the two-joint solution or the straight-line
   *  answer for an unreachable target settled it. */
  iterations: number;
}

/** `v` held to `limit`, where out of range means the nearer bound around the circle. */
function clampAngle(v: number, limit: IkLimit | undefined): number {
  if (!limit) return v;
  for (const c of [v, v - TAU, v + TAU]) if (c >= limit.min && c <= limit.max) return c;
  return Math.abs(wrapAngle(v - limit.min, 'min')) <= Math.abs(wrapAngle(v - limit.max, 'min')) ? limit.min : limit.max;
}

/** Throws on a target, tip or pole that is not finite, which would pose the chain NaN; on an
 *  iteration count that is not a whole number of at least 0; and on a tolerance that is NaN or negative. */
function checkOptions({ target, tip, pole, iterations = 32, tolerance = 0.01 }: SolveIkOptions): void {
  for (const [what, p] of [['target', target], ['tip', tip], ['pole', pole]] as const) {
    if (p && !(Number.isFinite(p.x) && Number.isFinite(p.y))) {
      throw new RangeError(`solveIk: the ${what} is a finite point, not (${p.x}, ${p.y})`);
    }
  }
  if (!(Number.isInteger(iterations) && iterations >= 0)) {
    throw new RangeError(`solveIk: iterations is a whole count of at least 0, not ${iterations}`);
  }
  if (!(tolerance >= 0)) throw new RangeError(`solveIk: tolerance is a distance of at least 0, not ${tolerance}`);
}

/** Which way from the root→target line a two-joint chain's elbow goes: +1 turns it counterclockwise,
 *  toward `pole` when given, else keeping the bend the root, elbow and tip have now. */
function bendSide(
  pole: IkPoint | undefined, [rx, ry]: readonly number[], [mx, my]: readonly number[],
  [tx, ty]: readonly number[], target: IkPoint,
): 1 | -1 {
  const dx = target.x - rx, dy = target.y - ry;
  if (pole) return cross(dx, dy, pole.x - rx, pole.y - ry) < 0 ? -1 : 1;
  // An elbow counterclockwise of the line bends the chain clockwise; a straight pose keeps the elbow's side.
  const bend = cross(mx - rx, my - ry, tx - mx, ty - my);
  const scale = Math.hypot(mx - rx, my - ry) * Math.hypot(tx - mx, ty - my);
  const side = Math.abs(bend) > 1e-9 * scale ? -bend : cross(dx, dy, mx - rx, my - ry);
  return side < 0 ? -1 : 1;
}

/** Whether `m` keeps angles and scales every direction alike, a reflection allowed: a chain's link
 *  lengths in skeleton space hold however its joints turn only under such frames. */
function isSimilarity(m: GlMat3): boolean {
  const dot = m[0] * m[3] + m[1] * m[4];
  const a = m[0] * m[0] + m[1] * m[1];
  const b = m[3] * m[3] + m[4] * m[4];
  const eps = 1e-9 * (a + b);
  return Math.abs(dot) <= eps && Math.abs(a - b) <= eps;
}

/** A chain being solved: its joints' rotations, what they resolve to, and the moves on them. */
interface Chain {
  readonly n: number;
  readonly rot: number[];
  /** The frame the chain hangs from: its root's parent's world, or the skeleton's frame. */
  readonly base: GlMat3;
  /** Joint `i`'s local transform, its rotation the chain's. */
  transform(i: number): JointTransform;
  /** Whether the frame it hangs from and every joint's before the last are similarities, so its links
   *  keep their lengths in skeleton space as it turns: the last joint's scale only sets its tip's. */
  similar(): boolean;
  resolve(): void;
  /** Joint `i`'s pivot, in skeleton space. */
  pivot(i: number): [number, number];
  tipWorld(): [number, number];
  next(i: number): [number, number];
  /** Turn joint `i` to bring a downstream pivot, or the tip at index `n`, closest to `goal`. */
  aim(i: number, effector: number, goal: IkPoint): boolean;
  distance(): number;
  result(iterations: number): IkResult;
}

/** The chain `options.joints` names, posed as `pose` has it, each rotation held to its limit. */
function createChain(skeleton: Skeleton, pose: SkeletonPose, options: SolveIkOptions): Chain | null {
  const { tip, target, limits } = options;
  const tolerance = options.tolerance ?? 0.01;
  const byName = new Map<string, Joint>();
  for (const joint of skeleton.joints) byName.set(joint.name, joint);
  const chain = options.joints.map((name, i) => {
    const joint = byName.get(name);
    if (!joint) throw new Error(`solveIk: the skeleton has no joint "${name}".`);
    if (i > 0 && joint.parent !== options.joints[i - 1]) {
      throw new Error(
        `solveIk: chain joint "${name}" names parent "${joint.parent}", not "${options.joints[i - 1]}". ` +
        'Each chain joint must be the parent of the next.',
      );
    }
    return joint;
  });
  const n = chain.length;
  if (n === 0) return null;

  const rootParent = chain[0].parent;
  const base = rootParent == null ? skeleton.frame ?? mat3.identity() : resolveSkeleton(skeleton, pose).get(rootParent)!;
  const limitOf = (i: number) => limits && getOwn(limits, chain[i].name);
  const rot = chain.map((joint, i) => clampAngle(wrapAngle(getOwn(pose, joint.name)?.rotation ?? 0, 'min'), limitOf(i)));
  const worlds: GlMat3[] = [];
  const locals: GlMat3[] = [];
  const pivot = (i: number) => mat3.transformPoint(worlds[i], 0, 0);
  const tipWorld = () => mat3.transformPoint(worlds[n - 1], tip.x, tip.y);
  const distance = () => {
    const [x, y] = tipWorld();
    return Math.hypot(x - target.x, y - target.y);
  };
  const transform = (i: number) => compose(chain[i].bind, { ...getOwn(pose, chain[i].name), rotation: rot[i] });
  const c: Chain = {
    n,
    rot,
    base,
    transform,
    similar: () => isSimilarity(base) && worlds.slice(0, -1).every(isSimilarity),
    resolve() {
      let parent = base;
      for (let i = 0; i < n; i += 1) {
        const local = toMat3(transform(i));
        locals[i] = local;
        parent = mat3.multiply(parent, local);
        worlds[i] = parent;
      }
    },
    pivot,
    tipWorld,
    next: (i) => i + 1 < n ? pivot(i + 1) : tipWorld(),
    aim(i, effector, goal) {
      let point: [number, number] = effector === n ? [tip.x, tip.y] : [0, 0];
      for (let k = Math.min(effector, n - 1); k > i; k--) {
        point = mat3.transformPoint(locals[k], ...point);
      }
      const local = locals[i];
      const [x, y] = point;
      const [px, py] = pivot(i);
      const { angle, cut } = closestIkAngle(
        i === 0 ? base : worlds[i - 1],
        [local[0] * x + local[3] * y, local[1] * x + local[4] * y],
        [goal.x - px, goal.y - py], rot[i], limitOf(i),
      );
      if (angle !== rot[i]) {
        rot[i] = angle;
        c.resolve();
      }
      return cut;
    },
    distance,
    result(iterations) {
      const out: SkeletonPose = { ...pose };
      chain.forEach((joint, i) => { setOwn(out, joint.name, { ...getOwn(pose, joint.name), rotation: rot[i] }); });
      const d = distance();
      return { pose: out, distance: d, reached: d <= tolerance, iterations };
    },
  };
  c.resolve();
  return c;
}

/** Points the chain straight at a target past its reach. True when that settles it: no limit cut a
 *  turn short, which would leave the chain bent away from where a further turn could bring it nearer. */
function straighten(c: Chain, target: IkPoint): boolean {
  let cut = false;
  for (let i = 0; i < c.n; i += 1) {
    const [x, y] = c.pivot(i);
    let next = i + 1;
    for (; next < c.n; next++) {
      const [nx, ny] = c.pivot(next);
      if (Math.hypot(nx - x, ny - y) >= 1e-9) break;
    }
    cut = c.aim(i, next, target) || cut;
  }
  return !cut;
}

/**
 * Bends a two-joint chain to reach the target, solved in the frame the chain hangs from, where its first link keeps
 * its length whatever that frame does: the second joint's rotations that put the tip at the target's distance from
 * the root ({@link elbowAngles}), each followed by turning the first joint to the target. Of those the second
 * joint's limit allows, it tries the ones on `pole`'s side of the root-to-target line first (or the input bend's),
 * nearest the input first, then the rest. An invertible map keeps which side of a line a point is on, so the side is
 * read in that frame, the pole and elbow carried alike. True when one reaches within `tolerance`; otherwise the chain
 * is left at the first it tried, for CCD to go on from. A singular frame is left to CCD.
 */
function bendTwo(c: Chain, options: SolveIkOptions, tolerance: number): boolean {
  const inverse = mat3.invert(c.base);
  if (!inverse) return false;
  const { target, tip, pole } = options;
  const local = ([x, y]: readonly number[]): [number, number] => mat3.transformPoint(inverse, x, y);
  const [gx, gy] = local([target.x, target.y]);
  const j0 = c.transform(0), j1 = c.transform(1);
  const s0: [number, number] = [j0.scaleX, j0.scaleY];
  const o: [number, number] = [j1.x, j1.y];
  const v: [number, number] = [j1.scaleX * tip.x, j1.scaleY * tip.y];
  const d = Math.hypot(gx - j0.x, gy - j0.y);
  const span = Math.max(Math.abs(s0[0]), Math.abs(s0[1])) * (Math.hypot(...o) + Math.hypot(...v));
  if (!(d > 1e-9 * span)) return false;
  const p = pole && local([pole.x, pole.y]);
  const side = bendSide(p && { x: p[0], y: p[1] }, local(c.pivot(0)), local(c.pivot(1)), local(c.tipWorld()), { x: gx, y: gy });
  // Turned to the target, the elbow's side of the root-to-target line is that of S0·o from S0·(o + R v).
  const sideOf = (angle: number): number => {
    const qx = o[0] + Math.cos(angle) * v[0] - Math.sin(angle) * v[1];
    const qy = o[1] + Math.sin(angle) * v[0] + Math.cos(angle) * v[1];
    const turn = cross(s0[0] * qx, s0[1] * qy, s0[0] * o[0], s0[1] * o[1]);
    return Math.abs(turn) <= 1e-12 * span * span ? side : Math.sign(turn);
  };
  const limit = options.limits && getOwn(options.limits, options.joints[1]!);
  const now = j1.rotation;
  const bind = j1.rotation - c.rot[1]!;
  const tries = elbowAngles(s0, o, v, d)
    .map((angle) => ({ angle, rot: wrapAngle(angle - bind, 'min') }))
    .filter((t) => Math.abs(wrapAngle(clampAngle(t.rot, limit) - t.rot, 'min')) <= 1e-12)
    .map((t) => ({ ...t, rot: clampAngle(t.rot, limit), away: sideOf(t.angle) === side ? 0 : 1 }))
    .sort((a, b) => a.away - b.away || Math.abs(wrapAngle(a.angle - now, 'min')) - Math.abs(wrapAngle(b.angle - now, 'min')));
  const start = c.rot.slice();
  const bend = (rot1: number): boolean => {
    c.rot.splice(0, 2, start[0]!, rot1);
    c.resolve();
    return !c.aim(0, c.n, target) && c.distance() <= tolerance;
  };
  for (const t of tries) if (bend(t.rot)) return true;
  if (tries.length > 0) bend(tries[0]!.rot);
  else {
    c.rot.splice(0, 2, ...start);
    c.resolve();
  }
  return false;
}

/** How far a restart turns a joint from a stalled pose. */
const NUDGE = 0.5;

/** Whether a pose `distance` from the target is nearer than one `than` from it: by more than rounding, or within
 *  `tolerance` where the other is not. */
const nearer = (distance: number, than: number, tolerance: number): boolean =>
  distance < than - 1e-9 || (distance <= tolerance && than > tolerance);

/** Where to start CCD again from a stalled pose `rot`: each joint turned by {@link NUDGE} each way, then each limited
 *  joint at each of its bounds, leaving out a start that changes no rotation or repeats an earlier one. */
function restarts(rot: readonly number[], limits: SolveIkOptions['limits'], names: readonly string[]): number[][] {
  const starts: number[][] = [];
  const add = (i: number, angle: number) => {
    if (Math.abs(wrapAngle(angle - rot[i]!, 'min')) <= 1e-9) return;
    if (starts.some((s) => s.every((r, k) => (k === i ? Math.abs(r - angle) <= 1e-9 : r === rot[k])))) return;
    const start = rot.slice();
    start[i] = angle;
    starts.push(start);
  };
  const limitOf = (i: number) => limits && getOwn(limits, names[i]!);
  for (let i = 0; i < rot.length; i += 1) {
    for (const by of [NUDGE, -NUDGE]) add(i, clampAngle(wrapAngle(rot[i]! + by, 'min'), limitOf(i)));
  }
  for (let i = 0; i < rot.length; i += 1) {
    const limit = limitOf(i);
    if (limit) for (const bound of [limit.min, limit.max]) add(i, bound);
  }
  return starts;
}

/**
 * Runs CCD sweeps until the tip is within `tolerance` or `max` sweeps have run, answering how many ran. A sweep that
 * turns nothing short of the target is a stall, which CCD alone cannot leave: a straight chain whose tip and target
 * lie on one ray from every pivot, a target on a pivot, or a pose between limit bounds where no single turn helps. So
 * CCD starts again from each of the stalled pose's {@link restarts} in turn, until one reaches the target or the list
 * or the sweeps run out, and the nearest pose found is kept. The first stall gives way only to a nearer one.
 */
function sweep(c: Chain, options: SolveIkOptions, max: number, tolerance: number): number {
  let iterations = 0;
  const descend = (): void => {
    while (iterations < max && c.distance() > tolerance) {
      const before = c.rot.slice();
      for (let i = c.n - 1; i >= 0; i -= 1) c.aim(i, c.n, options.target);
      iterations += 1;
      if (c.rot.every((r, i) => Math.abs(r - before[i]!) <= 1e-12)) return;
    }
  };
  descend();
  if (iterations >= max || c.distance() <= tolerance) return iterations;
  let best = { distance: c.distance(), rot: c.rot.slice() };
  for (const start of restarts(best.rot, options.limits, options.joints)) {
    if (iterations >= max || best.distance <= tolerance) break;
    c.rot.splice(0, c.n, ...start);
    c.resolve();
    descend();
    if (nearer(c.distance(), best.distance, tolerance)) best = { distance: c.distance(), rot: c.rot.slice() };
  }
  c.rot.splice(0, c.n, ...best.rot);
  c.resolve();
  return iterations;
}

/**
 * Rotate a joint chain so its tip reaches `target`, returning the result as an
 * ordinary {@link SkeletonPose}, its `pose`. Weighting the IK against an animated pose is
 * `animator.hold({ target: rig.target, value: solveIk(...).pose, weight: w })` beside the
 * clip at weight `1 - w`. Pass the same joint selection as `axes` on both. Use the indexes from
 * `jointAxes` when a joint name also names an axis.
 *
 * The solver is cyclic coordinate descent, and limits clamp the rotation the
 * pose stores. A two-joint chain is solved analytically first, in the frame it hangs from, so under a
 * parent scaled unevenly, sheared, or mirrored, and with any scale on its joints: of the bends that reach
 * the target it takes the one on `pole`'s side, or the input pose's side, and falls back to the other bend
 * and then to CCD when limits refuse it. Only a singular parent leaves it to CCD. Where the parent and
 * every chain joint but the last scale evenly, so the links keep their lengths, a target beyond the
 * chain's reach straightens the chain toward it. Otherwise, and where a limit keeps a joint from pointing
 * straight, CCD turns the chain, starting again from a few other poses when it stalls, and answers the
 * nearest pose of those it tries, which need not be the nearest there is. Throws a `RangeError` on a
 * `target`, `tip` or `pole` that is not finite, on `iterations` that is not a whole number of at least 0,
 * and on `tolerance` that is NaN or negative.
 */
export function solveIk(skeleton: Skeleton, pose: SkeletonPose, options: SolveIkOptions): IkResult {
  const { target } = options;
  checkOptions(options);
  const maxIterations = options.iterations ?? 32;
  const tolerance = options.tolerance ?? 0.01;
  const c = createChain(skeleton, pose, options);
  if (!c) return { pose: { ...pose }, distance: Infinity, reached: false, iterations: 0 };

  const [rx, ry] = c.pivot(0);
  let reach = 0;
  for (let i = 0; i < c.n; i += 1) {
    const [ax, ay] = c.pivot(i);
    const [bx, by] = c.next(i);
    reach += Math.hypot(bx - ax, by - ay);
  }
  const toTarget = Math.hypot(target.x - rx, target.y - ry);

  // Only where the links keep their lengths is a target past their sum out of reach.
  if (c.similar() && toTarget >= reach) {
    if (straighten(c, target)) return c.result(0);
  } else if (c.n === 2 && bendTwo(c, options, tolerance)) {
    return c.result(0);
  }
  return c.result(sweep(c, options, maxIterations, tolerance));
}

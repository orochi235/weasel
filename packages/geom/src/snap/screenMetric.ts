/** Nearest points measured on screen: reach is in pixels, and a view may scale its axes apart or draw them in perspective. */

import { dotv, isFiniteVec, nearestOnFlat, normv, orthonormalize, type Flat, type Vec } from './flat';
import { COLLAPSED, nearestInSpanOf, type Pull, type Span } from './boundedSpan';
import { minNormSolve } from './minNorm';
import { distance } from '../points';
import { lerp } from '../scalar';

/** Off-diagonal and unequal terms of `JᵀJ` below this fraction of its scale count as a uniform map. */
const UNIFORM_TOL = 1e-12;
/** Two linear parts within this fraction of each other are one: the view is affine. */
const AFFINE_TOL = 1e-7;
/** How far apart, in pixels, the two places are at which the view's linear part is compared. */
const AFFINE_APART = 100;
/** Pixels a step moves when a perspective view's linear part is measured, and the most and least it may. */
const STEP_PX = 0.1;
const STEP_RANGE = [0.01, 1] as const;
/** A perspective search has settled once a step moves the probes no further than this, in pixels. */
const SETTLED_PX = 1e-6;
const MAX_STEPS = 128;
/** The furthest a perspective search moves, in world units. Where the nearest place on screen is at the horizon it would
 *  go on until rounding took it off the flat. */
const FURTHEST = 1e8;
/** How many times one linear picture weighs the probes anew, looking for the move that evens out their ratios, and how
 *  close to the least largest ratio a search stops. */
const MAX_WEIGHINGS = 40;
const EVEN_TOL = 1e-4;

/** Nearest points in δ-space, measured by how far they move probes on screen. Points a view draws as one are told
 *  apart by world distance, which also serves where a position on screen is not finite. */
export interface ScreenMetric {
  /** The move in `f` that puts `probes` nearest, on screen, to where the move `from` does. */
  near(f: Flat, from: Vec, probes: readonly Vec[]): Vec;
  /** The same among the moves of `f` in both `within` and the bounded part `span` gives `f`, or null when no such
   *  move comes within `eps` of `within`. */
  nearInSpan(f: Flat, span: Span, within: Flat, from: Vec, probes: readonly Vec[], eps: number): Vec | null;
  /** From the move `start` in `f`, the one whose largest ratio of a probe's move on screen, from where `from` puts it,
   *  to its `reachPx` is least, near enough to tell whether one of 1 is there; `probes` past those `reachPx` gives set
   *  no limit. `start` itself in a view that moves every probe alike. */
  nearInReach(f: Flat, start: Vec, from: Vec, probes: readonly Vec[], reachPx: readonly number[]): Vec;
}

type ToScreen = (world: Vec) => Vec;
/** The nearest move under one linear picture of the screen, or in world units for none. */
type Solve = (pull: Pull | null) => Vec | null;

const plus = (a: Vec, b: Vec): Vec => a.map((v, i) => v + b[i]!);

/** {@link ScreenMetric} for `toScreen`, whose linear part is read at the world point `at` when it is one everywhere. */
export function screenMetric(toScreen: ToScreen, at: Vec): ScreenMetric {
  const cols = differences(toScreen, at, 1);
  const affine = cols !== null && isAffine(toScreen, at, cols);
  const flat = affine && isUniform(cols);
  const step = affine ? 1 : settledStep(toScreen, at);
  const nearest = (from: Vec, probes: readonly Vec[], solve: Solve): Vec | null => {
    if (flat) return solve(null);
    if (affine) return solve(pullOf([cols], from, cols[0]!.map(() => 0)));
    return settle(toScreen, step, from, probes, solve);
  };
  return {
    near: (f, from, probes) => (f.dirs.length === 0 ? f.at : nearest(from, probes, (pull) => nearestUnder(f, from, pull))!),
    nearInReach: (f, start, from, probes, reachPx) => (affine || f.dirs.length === 0 ? start
      : evenly(toScreen, step, start, from, probes, reachPx, (pull) => nearestUnder(f, start, pull))),
    nearInSpan: (f, span, within, from, probes, eps) =>
      nearest(from, probes, (pull) => nearestInSpanOf(f, from, span, { within, pull, eps })),
  };
}

/** The point of `f` nearest `p` under `pull`, those it leaves tied settled by world distance. */
function nearestUnder(f: Flat, p: Vec, pull: Pull | null): Vec {
  const out = nearestOnFlat(f, p).slice();
  if (!pull) return out;
  const apply = (v: Vec): number[] => pull.rest.map((_, i) => v.reduce((s, x, k) => s + x * pull.cols[k]![i]!, 0));
  // Rank is settled in world space, so a view that scales one direction far down does not lose it.
  const dirs = orthonormalize(f.dirs);
  const gone = apply(out.map((v, i) => v - pull.ref[i]!));
  minNormSolve(dirs.map(apply), pull.rest.map((v, i) => v - gone[i]!), COLLAPSED)
    .forEach((c, k) => { for (let i = 0; i < out.length; i++) out[i]! += c * dirs[k]![i]!; });
  return out;
}

/** The {@link Pull} of the linear parts `parts`, one per probe, toward moving the screen by `rest` from `ref`; null
 *  when no direction moves it. */
function pullOf(parts: readonly (readonly Vec[])[], ref: Vec, rest: Vec): Pull | null {
  const cols = ref.map((_, k) => parts.flatMap((p) => p[k]!));
  const most = Math.max(...cols.map(normv));
  if (!(most > 0 && most < Infinity)) return null;
  return { cols: cols.map((c) => c.map((v) => v / most)), ref, rest: rest.map((v) => v / most) };
}

/** A probe's screen position at the move being bettered, less where it should be, and the view's linear part there, both
 *  over its reach. */
interface Pulled {
  off: Vec;
  part: readonly Vec[];
}

/** {@link ScreenMetric.nearInReach}. The moves that keep one probe within a distance on screen are a convex set, so the
 *  largest ratio has one valley: a step toward the least one linear picture gives, cut short until it is lower. */
function evenly(
  toScreen: ToScreen, step: number, start: Vec, from: Vec, probes: readonly Vec[], reachPx: readonly number[],
  solve: (pull: Pull | null) => Vec,
): Vec {
  const home = probes.map((q) => toScreen(plus(q, from)));
  const tried = (at: Vec): Trial => {
    const drawn = probes.map((q) => toScreen(plus(q, at)));
    const ratios = drawn.map((d, k) => (k < reachPx.length ? distance(d, home[k]!) / reachPx[k]! : 0 * distance(d, home[k]!)));
    const gap = distance(at, from) <= FURTHEST ? Math.max(...ratios) : Infinity;
    return { at, drawn: drawn.flat(), gap: Number.isFinite(gap) ? gap : Infinity };
  };
  let now = tried(start);
  for (let i = 0; i < MAX_STEPS && now.gap < Infinity; i++) {
    const pulled: Pulled[] = [];
    for (const [k, r] of reachPx.entries()) {
      const part = linearPart(toScreen, plus(probes[k]!, now.at), step);
      if (!part) return now.at;
      const drawn = toScreen(plus(probes[k]!, now.at));
      pulled.push({ off: drawn.map((v, j) => (v - home[k]![j]!) / r), part: part.map((c) => c.map((v) => v / r)) });
    }
    const to = evenest(pulled, now.at, solve);
    const next = tried(to);
    const better = next.gap < now.gap ? next : backedOff(tried, now, to);
    if (!better) break;
    const done = better.gap > now.gap * (1 - EVEN_TOL);
    now = better;
    if (done) break;
  }
  return now.at;
}

/** The move whose largest ratio is least in one linear picture: least squares again and again, each time with more
 *  weight on the probes furthest out. The root of the weighted mean square is a floor under the largest anywhere. */
function evenest(pulled: readonly Pulled[], at: Vec, solve: (pull: Pull | null) => Vec): Vec {
  let weights = pulled.map(() => 1 / pulled.length);
  let best = at;
  let least = Infinity;
  for (let i = 0; i < MAX_WEIGHINGS; i++) {
    const roots = weights.map(Math.sqrt);
    const pull = pullOf(
      pulled.map(({ part }, k) => part.map((c) => c.map((v) => v * roots[k]!))), at, pulled.flatMap(({ off }, k) => off.map((v) => -v * roots[k]!)),
    );
    if (!pull) break;
    const to = solve(pull);
    const ratios = pulled.map(({ off, part }) => normv(off.map((v, j) => part.reduce((s, c, n) => s + c[j]! * (to[n]! - at[n]!), v))));
    const most = Math.max(...ratios);
    if (most < least) { best = to; least = most; }
    const floor = Math.sqrt(weights.reduce((s, w, k) => s + w * ratios[k]! ** 2, 0));
    if (!(least > floor * (1 + EVEN_TOL))) break;
    const next = weights.map((w, k) => w * ratios[k]!);
    const total = next.reduce((s, w) => s + w, 0);
    weights = next.map((w) => w / total);
  }
  return best;
}

/** A move, where it draws the probes, and how far that is from where they should be: infinite off screen. */
interface Trial {
  at: Vec;
  drawn: Vec;
  gap: number;
}

/** `solve`'s move for a view with no one linear part: solved with the part where the probes are, then again where that
 *  puts them, until they stay. A step off the screen or to somewhere worse is backed off toward where it was taken from.
 *  The nearest move met, if they never stay. */
function settle(toScreen: ToScreen, step: number, from: Vec, probes: readonly Vec[], solve: Solve): Vec | null {
  const plain = solve(null);
  if (!plain) return null;
  const visible = probes.filter((q) => isFiniteVec(toScreen(plus(q, from))));
  if (visible.length === 0) return plain;
  const draw = (delta: Vec): Vec => visible.flatMap((q) => toScreen(plus(q, delta)));
  const goal = draw(from);
  const tried = (at: Vec): Trial => screenTrial(at, draw(at), goal, from);
  const start = tried(plain);
  let best = start;
  // `from` need not be a move `solve` allows.
  let now: Trial = { at: from, drawn: goal, gap: Infinity };
  let allowed = false;
  for (let i = 0; i < MAX_STEPS; i++) {
    const parts = visible.map((q) => linearPart(toScreen, plus(q, now.at), step));
    if (!parts.every((p) => p !== null)) break;
    const pull = pullOf(parts, now.at, goal.map((v, k) => v - now.drawn[k]!));
    const move = pull && solve(pull);
    if (!move) break;
    const next = tried(withinLimit(from, allowed ? now.at : plain, move));
    if (allowed && distance(next.drawn, now.drawn) <= SETTLED_PX) return (next.gap <= best.gap ? next : best).at;
    if (next.gap < best.gap) {
      best = now = next;
      allowed = true;
    } else if (!allowed && start.gap < Infinity) {
      now = start;
      allowed = true;
    } else {
      const seed = !allowed && visibleSeed(toScreen, step, from, plain, visible, solve, tried);
      if (seed) {
        best = now = seed;
        allowed = true;
        continue;
      }
      const back = backedOff(tried, now, next.at);
      if (!back) break;
      now = allowed ? back : { ...back, gap: Infinity };
      if (allowed) best = back;
    }
  }
  return best.at;
}

function screenTrial(at: Vec, drawn: Vec, goal: Vec, from: Vec): Trial {
  const gap = distance(at, from) <= FURTHEST ? distance(drawn, goal) : Infinity;
  return { at, drawn, gap: Number.isFinite(gap) ? gap : Infinity };
}

/** Clip along a segment of feasible moves before evaluating its screen position. */
function withinLimit(from: Vec, inside: Vec, to: Vec): Vec {
  if (distance(to, from) <= FURTHEST || distance(inside, from) > FURTHEST) return to;
  const ray = to.map((v, i) => v - inside[i]!);
  const length = Math.hypot(...ray);
  if (!(length > 0 && length < Infinity)) return inside;
  const dir = ray.map((v) => v / length);
  const off = inside.map((v, i) => (v - from[i]!) / FURTHEST);
  const along = dotv(off, dir);
  const room = FURTHEST * (Math.sqrt(Math.max(0, 1 - dotv(off, off) + along * along)) - along);
  return inside.map((v, i) => v + dir[i]! * room * (1 - 4 * Number.EPSILON));
}

/** In a projective view, the ratio of the forward and backward differences gives relative depth change. */
function relativeDepth(toScreen: ToScreen, at: Vec, h: number): Vec | null {
  const home = toScreen(at);
  const axes = at.map((_, k) => at.map((__, j) => j === k ? 1 : 0));
  const component = (dir: Vec): number | null => {
    const ahead = toScreen(at.map((v, i) => v + h * dir[i]!));
    const behind = toScreen(at.map((v, i) => v - h * dir[i]!));
    if (!isFiniteVec(ahead) || !isFiniteVec(behind)) return null;
    const sum = ahead.map((v, i) => v - behind[i]!);
    if (normv(sum) <= 1e-10) return null;
    const diff = home.map((v, i) => (v - ahead[i]!) + (v - behind[i]!));
    const rate = dotv(diff, sum) / dotv(sum, sum);
    if (distance(diff, sum.map((v) => v * rate)) > 1e-7 * normv(sum)) return null;
    return rate / h;
  };
  const rates = axes.map(component);
  const anchor = rates.findIndex((v) => v !== null);
  if (anchor < 0) return null;
  const depth = axes.map((axis, i) => {
    if (rates[i] !== null) return rates[i]!;
    const mixed = component(plus(axis, axes[anchor]!));
    return mixed === null ? NaN : mixed - rates[anchor]!;
  });
  return isFiniteVec(depth) && normv(depth) > 1e-12 ? depth : null;
}

function visibleSeed(
  toScreen: ToScreen, step: number, from: Vec, plain: Vec, probes: readonly Vec[], solve: Solve, tried: (at: Vec) => Trial,
): Trial | null {
  let best: Trial | null = null;
  for (const probe of probes) {
    if (isFiniteVec(toScreen(plus(probe, plain)))) continue;
    const at = plus(probe, from);
    let depth = relativeDepth(toScreen, at, step);
    for (let h = step / 8; !depth && h > step / 512; h /= 8) depth = relativeDepth(toScreen, at, h);
    if (!depth) continue;
    const cols = depth.map((v) => [v]);
    for (const increase of [0, 1, 4, 16, 64]) {
      const pull = pullOf([cols], from, [increase]);
      const move = pull && solve(pull);
      if (!move) continue;
      const trial = tried(withinLimit(from, plain, move));
      if (trial.gap < (best?.gap ?? Infinity)) best = trial;
      if (best) break;
    }
  }
  return best;
}

/** The first place, halving the way from `to` back to `now`, that is on screen and nearer than `now`; null when none is. */
function backedOff(tried: (at: Vec) => Trial, now: Trial, to: Vec): Trial | null {
  for (let part = 0.5; part > 1e-9; part /= 2) {
    const there = tried(now.at.map((v, i) => lerp(v, to[i]!, part)));
    if (there.gap < now.gap) return there;
  }
  return null;
}

/** How far `toScreen` moves per world unit along each axis from `at`, by steps of `h`; null when not finite. */
function differences(toScreen: ToScreen, at: Vec, h: number): Vec[] | null {
  const s0 = toScreen(at);
  const cols = at.map((_, k) => {
    const e = at.slice();
    e[k]! += h;
    return toScreen(e).map((v, i) => (v - s0[i]!) / h);
  });
  return cols.every((c) => c.every(Number.isFinite)) ? cols : null;
}

/** {@link differences} taken either side of `at`, which a perspective view's curvature leaves alone, by steps short
 *  enough to move the screen about {@link STEP_PX}. */
function linearPart(toScreen: ToScreen, at: Vec, start: number): Vec[] | null {
  let h = start;
  let cols: Vec[] | null = null;
  for (let i = 0; i < 12; i++) {
    const ahead = differences(toScreen, at, h);
    const behind = ahead && differences(toScreen, at, -h);
    if (!behind) {
      h /= 8;
      continue;
    }
    cols = ahead.map((c, k) => c.map((v, j) => (v + behind[k]![j]!) / 2));
    const moved = Math.max(...cols.map(normv)) * h;
    if (!(moved > 0) || (moved >= STEP_RANGE[0] && moved <= STEP_RANGE[1])) return cols;
    h *= STEP_PX / moved;
  }
  return cols;
}

/** The step {@link linearPart} settles on at `at`, so it need not look for one at each point near there. */
function settledStep(toScreen: ToScreen, at: Vec): number {
  const cols = linearPart(toScreen, at, 1);
  const most = cols ? Math.max(...cols.map(normv)) : 0;
  return most > 0 ? STEP_PX / most : 1;
}

/** Whether `cols`, the linear part at `at`, is also the one some way off in every direction. */
function isAffine(toScreen: ToScreen, at: Vec, cols: readonly Vec[]): boolean {
  const most = Math.max(...cols.map(normv));
  if (!(most > 0)) return true;
  const off = at.map((v, i) => v + AFFINE_APART / most / (1 + 0.37 * i));
  const there = differences(toScreen, off, 1);
  return there !== null && cols.every((c, k) => distance(c, there[k]!) <= AFFINE_TOL * most);
}

/** Whether `cols` scale every direction alike, so that world distance ranks as screen distance does. */
function isUniform(cols: readonly Vec[]): boolean {
  const dot = (a: Vec, b: Vec) => a.reduce((s, v, i) => s + v * b[i]!, 0);
  const scale = dot(cols[0]!, cols[0]!);
  return cols.every((a, i) => cols.every((b, j) => Math.abs(dot(a, b) - (i === j ? scale : 0)) <= UNIFORM_TOL * scale));
}

/** Nearest points measured on screen: reach is in pixels, and a view may scale its axes apart or draw them in perspective. */

import { isFiniteVec, nearestOnFlat, normv, orthonormalize, type Flat, type Vec } from './flat';
import { COLLAPSED, nearestInSpanOf, type Pull, type Span } from './boundedSpan';
import { minNormSolve } from './minNorm';
import { distance } from '../points';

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
const MAX_STEPS = 12;

/** Nearest points in δ-space, measured by how far they move probes on screen. Points a view draws as one are told
 *  apart by world distance, which also serves where a position on screen is not finite. */
export interface ScreenMetric {
  /** The move in `f` that puts `probes` nearest, on screen, to where the move `from` does. */
  near(f: Flat, from: Vec, probes: readonly Vec[]): Vec;
  /** The same among the moves of `f` in both `within` and the bounded part `span` gives `f`, or null when no such
   *  move comes within `eps` of `within`. */
  nearInSpan(f: Flat, span: Span, within: Flat, from: Vec, probes: readonly Vec[], eps: number): Vec | null;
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

/** `solve`'s move for a view with no one linear part: solved with the part where the probes are, then again where that
 *  puts them, until they stay. A step that takes a probe off the screen is backed off toward where
 *  they last were, only to take the linear part there. The nearest move met, if they never stay. */
function settle(toScreen: ToScreen, step: number, from: Vec, probes: readonly Vec[], solve: Solve): Vec | null {
  const plain = solve(null);
  if (!plain) return null;
  const drawn = (delta: Vec): Vec => probes.flatMap((q) => toScreen(plus(q, delta)));
  const goal = drawn(from);
  if (!isFiniteVec(goal)) return plain;
  let best = plain;
  let bestGap = Infinity;
  let at = from;
  let atDrawn = goal;
  let onFlat = false;
  for (let i = 0; i < MAX_STEPS; i++) {
    const parts = probes.map((q) => linearPart(toScreen, plus(q, at), step));
    if (!parts.every((p) => p !== null)) break;
    const pull = pullOf(parts, at, goal.map((v, k) => v - atDrawn[k]!));
    const next = pull && solve(pull);
    if (!next) break;
    const nextDrawn = drawn(next);
    if (isFiniteVec(nextDrawn)) {
      if (onFlat && distance(nextDrawn, atDrawn) <= SETTLED_PX) return next;
      const gap = distance(nextDrawn, goal);
      if (gap < bestGap) { best = next; bestGap = gap; }
      at = next;
      atDrawn = nextDrawn;
      onFlat = true;
      continue;
    }
    const back = backedOff(drawn, at, next);
    if (!back) break;
    ({ at, atDrawn } = back);
    onFlat = false;
  }
  return distance(drawn(plain), goal) < bestGap ? plain : best;
}

/** The first place, halving the way from `next` back to `at`, that `drawn` puts on screen; null when none is. */
function backedOff(drawn: (delta: Vec) => Vec, at: Vec, next: Vec): { at: Vec; atDrawn: Vec } | null {
  for (let part = 0.5; part > 1e-9; part /= 2) {
    const there = at.map((v, i) => v + part * (next[i]! - v));
    const thereDrawn = drawn(there);
    if (isFiniteVec(thereDrawn)) return { at: there, atDrawn: thereDrawn };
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

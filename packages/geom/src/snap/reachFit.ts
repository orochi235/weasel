import { quadraticRoots } from '../curve';
import { dotv, nearestOnFlat, normv, orthonormalize, type Flat, type Vec } from './flat';
import { COLLAPSED } from './boundedSpan';
import { minNormSolve, nullSpace } from './minNorm';

export const SAME_PX = 1e-9;

export interface ReachFit {
  off: Vec;
  part: readonly Vec[];
  reach: number;
}

function along(at: Vec, dirs: readonly Vec[], u: Vec): Vec {
  return at.map((v, i) => dirs.reduce((sum, d, j) => sum + d[i]! * u[j]!, v));
}

/** Hold the zero-reach equations, then fit the other probes in the directions they leave. */
export function fitReach(flat: Flat, at: Vec, probes: readonly ReachFit[]): Vec {
  const start = nearestOnFlat(flat, at);
  const basis = orthonormalize(flat.dirs);
  const shift = start.map((v, i) => v - at[i]!);
  const apply = ({ off, part }: ReachFit, d: Vec) => off.map((_, i) => part.reduce((s, c, j) => s + c[i]! * d[j]!, 0));
  const zero = probes.filter(({ reach }) => reach === 0);
  const cols = basis.map((d) => zero.flatMap((probe) => apply(probe, d)));
  const rhs = zero.flatMap((probe) => apply(probe, shift).map((v, i) => -probe.off[i]! - v));
  const anchor = zero.length === 0 ? start : along(start, basis, minNormSolve(cols, rhs, COLLAPSED));
  const dirs = zero.length === 0 ? basis : nullSpace(rhs.map((_, i) => cols.map((c) => c[i]!)), basis.length, COLLAPSED)
    .map((u) => along(at.map(() => 0), basis, u));
  const offset = anchor.map((v, i) => v - at[i]!);
  const residuals = probes.filter(({ reach }) => reach > 0).map((probe) => ({
    off: apply(probe, offset).map((v, i) => (v + probe.off[i]!) / probe.reach),
    cols: dirs.map((d) => apply(probe, d).map((v) => v / probe.reach)),
  }));
  if (residuals.length === 0 || dirs.length === 0) return anchor;
  return along(anchor, dirs, dirs.length === 1 ? [fitLine(residuals)] : fitSpace(residuals, dirs.length));
}

interface Residual {
  off: Vec;
  cols: readonly Vec[];
}

/** In one dimension the upper envelope changes at pairwise crossings. Its minimum is at a crossing or a stationary point. */
function fitLine(probes: readonly Residual[]): number {
  const squares = probes.map(({ off, cols: [d] }) => [dotv(d!, d!), 2 * dotv(d!, off), dotv(off, off)] as const);
  let best = 0;
  let least = Infinity;
  const consider = (t: number) => {
    const worst = Math.max(...probes.map(({ off, cols }) => normv(off.map((v, i) => v + cols[0]![i]! * t))));
    if (worst < least) {
      least = worst;
      best = t;
    }
  };
  consider(0);
  for (const [i, [a, b, c]] of squares.entries()) {
    if (a > 0) consider(-b / (2 * a));
    for (const [d, e, f] of squares.slice(i + 1)) {
      for (const t of quadraticRoots(a - d, b - e, c - f)) consider(t);
    }
  }
  return best;
}

function weightedFit(probes: readonly Residual[], weights: Vec, n: number) {
  const roots = weights.map(Math.sqrt);
  const cols = Array.from({ length: n }, (_, j) => probes.flatMap((p, i) => p.cols[j]!.map((v) => v * roots[i]!)));
  const u = minNormSolve(cols, probes.flatMap((p, i) => p.off.map((v) => -v * roots[i]!)), COLLAPSED);
  const gaps = probes.map(({ off, cols }) => normv(off.map((v, i) => cols.reduce((s, c, j) => s + c[i]! * u[j]!, v))));
  return { u, gaps };
}

/** Exchange weight between active probes until the weighted least-squares lower bound meets the worst residual.
 *  An inactive probe enters whenever it has the largest residual. */
function fitSpace(probes: readonly Residual[], n: number): Vec {
  const weights = probes.map(() => 1 / probes.length);
  let best = weightedFit(probes, weights, n).u;
  let least = Infinity;
  const fit = () => {
    const result = weightedFit(probes, weights, n);
    const most = Math.max(...result.gaps);
    if (most < least) {
      least = most;
      best = result.u;
    }
    return result;
  };
  for (let step = 0; step < 128; step++) {
    const { gaps } = fit();
    const most = Math.max(...gaps);
    const lower = Math.sqrt(gaps.reduce((sum, v, i) => sum + weights[i]! * v * v, 0));
    if (least <= lower + 1e-12 * Math.max(1, lower)) break;
    const enter = gaps.indexOf(most);
    let leave = enter;
    for (const [i, gap] of gaps.entries()) {
      if (weights[i]! > 0 && gap < gaps[leave]!) leave = i;
    }
    if (enter === leave) break;
    const a = weights[enter]!, b = weights[leave]!;
    const transfer = (x: number) => {
      weights[enter] = a + x;
      weights[leave] = b - x;
      const { gaps: after } = fit();
      return after[enter]! - after[leave]!;
    };
    if (transfer(b) >= 0) continue;
    let lo = 0, hi = b;
    for (let i = 0; i < 42; i++) {
      const mid = (lo + hi) / 2;
      if (transfer(mid) > 0) lo = mid;
      else hi = mid;
    }
    transfer((lo + hi) / 2);
  }
  return best;
}

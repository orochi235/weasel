import { bernstein, bernsteinRoots, evalSeg, nearestOnSeg, subSeg } from '../booleans/contourSegments';
import { lerp } from '../scalar';
import type { ConstraintPoint } from './points';
import { onPathControls, type ResidualSpace } from './residuals';
import { addStoredDerivative } from './rounding';
import type { PathConstraint } from './types';

type OnPath = PathConstraint & { kind: 'onPath' };

const interior = (roots: number[], lo: number, hi: number) => roots.filter((t) => t > lo && t < hi);

function roundingControls(
  points: readonly ConstraintPoint[], c: OnPath, x: ArrayLike<number>, space: ResidualSpace, rounding: (v: number) => number,
) {
  const derivatives = Array.from({ length: 4 }, () => [new Map<number, number>(), new Map<number, number>()]);
  const residual = onPathControls(c, x, space, (j, row, v, d) => addStoredDerivative(points, derivatives[j][row], v, d));
  const slackTerms = [0, 1].map((row) => {
    const coordinates = new Set(derivatives.flatMap((control) => [...control[row].keys()]));
    return [...coordinates].map((v) => {
      const allowance = rounding(v);
      return derivatives.map((control) => (control[row].get(v) ?? 0) * allowance);
    });
  });
  return { residual, slackTerms };
}

/** The parameter closest to satisfying both residual rows after their storage allowances. */
export function nearestWithinRounding(
  points: readonly ConstraintPoint[], c: OnPath, x: ArrayLike<number>, space: ResidualSpace, rounding: (v: number) => number,
): number {
  const { residual, slackTerms } = roundingControls(points, c, x, space, rounding);
  // A shared stored coordinate can change the sign of its combined derivative.
  const breaks = [0, ...interior(slackTerms.flatMap((terms) => terms.flatMap(bernsteinRoots)), 0, 1), 1].sort((a, b) => a - b);
  let best = 0;
  let least = Infinity;
  for (let i = 1; i < breaks.length; i++) {
    const lo = breaks[i - 1], hi = breaks[i];
    if (lo === hi) continue;
    const mid = (lo + hi) / 2;
    const sides = residual.map((coeffs, row) => {
      const signs = slackTerms[row].map((term) => Math.sign(bernstein(term, mid)));
      const slack = coeffs.map((_, j) => slackTerms[row].reduce((sum, term, k) => sum + signs[k] * term[j], 0));
      return [coeffs.map((v, j) => v - slack[j]), coeffs.map((v, j) => -v - slack[j])];
    });
    const stops = [lo, ...interior(sides.flat(1).flatMap(bernsteinRoots), lo, hi), hi].sort((a, b) => a - b);
    for (let j = 1; j < stops.length; j++) {
      const start = stops[j - 1], end = stops[j];
      if (start === end) continue;
      const center = (start + end) / 2;
      const [xs, ys] = sides.map((row) => row.find((side) => bernstein(side, center) > 0));
      const excess = [0, 1, 2, 3].map((k) => ({ x: xs?.[k] ?? 0, y: ys?.[k] ?? 0 }));
      const part = subSeg(excess, start, end, evalSeg(excess, start), evalSeg(excess, end))!;
      const near = nearestOnSeg(part, { x: 0, y: 0 });
      if (near.distance < least) {
        best = lerp(start, end, near.t);
        least = near.distance;
      }
    }
  }
  return best;
}

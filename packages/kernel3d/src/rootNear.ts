import { solveLeastSquares } from '@weasel-js/geom/nd';

/** An unknown of `rootNear`: where to start, and the step its slope is read over. */
export interface Unknown {
  start: number;
  step: number;
}

const ITERATIONS = 24;
const HALVINGS = 10;

const worst = (v: readonly number[]): number => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/**
 * The unknowns at which every part of `miss` is within `tolerance` of 0, by Newton steps from their starts, each cut
 * back until it comes nearer; null when none are found. `miss` answers null where it has no value, which no step
 * goes to. It stops at `tolerance`, or past it at the first step that no longer comes nearer.
 */
export function rootNear(
  unknowns: readonly Unknown[], tolerance: number, miss: (x: readonly number[]) => readonly number[] | null,
): number[] | null {
  let x = unknowns.map((u) => u.start);
  let at = miss(x);
  if (!at) return null;
  for (let i = 0; i < ITERATIONS && worst(at) > tolerance * 1e-3; i++) {
    const here = at;
    const slopes: number[][] = [];
    for (const [k, { step }] of unknowns.entries()) {
      const sample = (offset: number) => miss(x.map((v, j) => (j === k ? v + offset : v)));
      const ahead = sample(step);
      const there = ahead ?? sample(-step);
      if (!there) return null;
      slopes.push(there.map((v, j) => (v - here[j]!) / (ahead ? step : -step)));
    }
    const move = solveLeastSquares(slopes, here);
    let next: { x: number[]; at: readonly number[] } | null = null;
    for (let h = 0, t = 1; h < HALVINGS && !next; h++, t /= 2) {
      const tried = x.map((v, k) => v - move[k]! * t);
      const got = miss(tried);
      if (got && worst(got) < worst(here)) next = { x: tried, at: got };
    }
    if (!next) break;
    ({ x, at } = next);
  }
  return worst(at) <= tolerance ? x : null;
}

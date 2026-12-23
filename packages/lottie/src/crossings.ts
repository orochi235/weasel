import { lerp } from '@weasel-js/geom';
import { SAMPLES } from '@weasel-js/svg/internal';

/** How near its ends a span is sampled: inside a jump there. */
const EDGE = 1e-9;
/** Differences below this are none: lottie-web rounds a trim's edges to 1e-4. */
export const SAME = 1e-6;

const signOf = (v: number): number => (Math.abs(v) <= SAME ? 0 : Math.sign(v));

/** The sample times inside the span `a`–`b`, its ends just inside. */
const timesIn = (a: number, b: number): number[] =>
  Array.from({ length: SAMPLES + 1 }, (_, k) => lerp(a, b, Math.min(1 - EDGE, Math.max(EDGE, k / SAMPLES))));

/** Every time strictly inside `a`–`b` where `gap` goes from one side of 0 to the other; one that touches 0 and turns back does not. */
export function crossingsIn(gap: (t: number) => number, a: number, b: number): number[] {
  const out: number[] = [];
  let side = 0;
  let last = a;
  for (const t of timesIn(a, b)) {
    const now = signOf(gap(t));
    if (now === 0) continue;
    if (side !== 0 && now !== side) {
      let [from, to] = [last, t];
      for (let k = 0; k < 50; k++) {
        const m = (from + to) / 2;
        if (gap(m) * side > 0) from = m;
        else to = m;
      }
      out.push((from + to) / 2);
    }
    side = now;
    last = t;
  }
  return out;
}

/** The side of 0 `gap` keeps to through a span it does not cross 0 in; 0 where it stays there. */
export function sideIn(gap: (t: number) => number, a: number, b: number): number {
  for (const t of timesIn(a, b)) {
    const side = signOf(gap(t));
    if (side !== 0) return side;
  }
  return 0;
}

/** The axes of a target whose values are lists of one length, or the empty one, which lets go to what the element has. */
import type { TargetAxes } from '@weasel-js/animator';

/** Such values as axes, with one more that is 0 at the empty list. A value shorter than `neutral` takes the rest from it. */
export function letGoAxes(neutral: readonly number[]): TargetAxes<number[]> {
  const n = neutral.length;
  return {
    count: n + 1,
    to: (v) => (v.length > 0 ? [...neutral.map((x, i) => v[i] ?? x), 1] : [...neutral, 0]),
    from: (a) => (a[n] >= 0.5 ? Array.from({ length: n }, (_, i) => a[i]) : []),
  };
}

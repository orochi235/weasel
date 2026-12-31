/** How many units in the last place of `scale` a value may drift through rounding: a few operations' worth, far
 *  below any offset a zoomed-in view shows, however far from the origin the coordinates sit. */
const ROUNDING_ULPS = 256;
/** The drift settled near the origin, where an earlier step's rounding at a larger magnitude can land. */
const ROUNDING_FLOOR = 1e-9;

/**
 * `target`, or `current` when the two differ by no more than rounding at
 * `scale`, the largest magnitude the arithmetic behind `target` went through:
 * a move that small is an artifact of that arithmetic, and committing it would
 * record an undo step that changes nothing visible.
 */
export function settleWithinRounding(current: number, target: number, scale: number): number {
  const tolerance = Math.max(ROUNDING_FLOOR, Math.abs(scale) * Number.EPSILON * ROUNDING_ULPS);
  return Math.abs(target - current) <= tolerance ? current : target;
}

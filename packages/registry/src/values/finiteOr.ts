import { isFiniteNumber } from './isFiniteNumber';

/** `value` when it is a number other than `NaN` and the infinities, else `fallback`: for a value from outside weasel
 *  that has a sensible default. A `number` weasel itself passes along is finite already. */
export function finiteOr<T>(value: unknown, fallback: T): number | T {
  return isFiniteNumber(value) ? value : fallback;
}

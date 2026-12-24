import { curve, type Ease } from '@msb235/blits';

/** Whether `value` is an easing that can be drawn, or none at all. Untyped data can hold one that is not, and building
 *  that throws. */
export function isEase(value: unknown): value is Ease | undefined {
  if (value === undefined) return true;
  if (typeof value !== 'string' && typeof value !== 'object') return false;
  try {
    curve(value as Ease);
    return true;
  } catch {
    return false;
  }
}

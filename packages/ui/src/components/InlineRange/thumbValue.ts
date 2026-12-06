import { snapToStep } from '@weasel-js/quantity';

/** HTML's rules for parsing a floating-point number: leading whitespace, then a number, the rest ignored. */
const NATIVE_NUMBER = /^[\t\n\f\r ]*([-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?)/;

/** The step a native range takes from its `step` attribute: `undefined` for `any`, in any case, and 1 for one
 *  that does not parse as a positive number. */
export function stepOf(attr: number | string | undefined): number | undefined {
  if (attr === undefined) return 1;
  const text = String(attr);
  if (/^any$/i.test(text)) return undefined;
  const m = NATIVE_NUMBER.exec(text);
  const step = m === null ? NaN : Number(m[1]);
  return Number.isFinite(step) && step > 0 ? step : 1;
}

/** Where the native thumb draws `value`: clamped, then on the step grid counted from `min`, as a range input
 *  sanitizes it. */
export function thumbValue(value: number, min: number, max: number, stepAttr: number | string | undefined): number {
  const hi = Math.max(min, max);
  const step = stepOf(stepAttr);
  const q = snapToStep(Math.min(Math.max(value, min), hi), step, min);
  return step !== undefined && q > hi ? snapToStep(q - step, step, min) : q;
}

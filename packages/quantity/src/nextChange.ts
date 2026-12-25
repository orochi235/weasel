import { textOf } from './kind';
import { contextFor, partsOf, resolutionOf, type PresentOptions } from './present';
import { amount, displayOf, retag, type Display, type Quantity } from './quantity';
import { searchedChange } from './searchedChange';

export { searchedChange };

/**
 * How long until `q`'s text changes while it moves at `rate`, in the unit of
 * time `rate` is per: `nextChangeFor(12.2, 1, duration())` is 0.3, when `0:12`
 * turns `0:13`. What a live readout sleeps for between redraws. A negative rate
 * counts down; a rate of 0 never changes. The kind answers where it has a
 * `nextChange`, else its text is searched ({@link searchedChange}), which can
 * miss a change the text undoes before the next sample.
 */
export function nextChangeFor(q: Quantity, rate: number, fallback?: Display, options?: PresentOptions): number {
  const display = displayOf(q, fallback);
  const value = amount(q);
  if (rate === 0 || !Number.isFinite(value) || !Number.isFinite(rate)) return Infinity;
  const { kind, display: handed } = resolutionOf(display);
  if (kind.nextChange) return kind.nextChange(value, rate, handed, contextFor(q, options));
  return searchedChange((v) => textOf(partsOf(retag(q, v), fallback, options)), value, rate);
}

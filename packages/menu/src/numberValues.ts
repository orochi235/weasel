import { canSpin, clampToBounds, spinKey, type SpinBounds } from '@weasel-js/quantity';
import type { MenuNumberEntry } from './entries';
import { createHeld, type HeldCarryInput } from './heldValues';

/** The number rows of one open menu: what each holds now, and how it is written and stepped. */
export interface MenuNumberValues {
  numberValue(e: MenuNumberEntry): number | undefined;
  setNumber(e: MenuNumberEntry, value: number): void;
  /** Leave a row that has a `clear` with no value. False when it takes no write. */
  clearNumber(e: MenuNumberEntry): boolean;
  /** Whether the key moved the row, or held it at the bound it heads for; false for a key that does not spin, and
   *  when the row takes no write. */
  spin(e: MenuNumberEntry, key: string): boolean;
}

const bounds = (e: MenuNumberEntry): SpinBounds => ({ step: e.step ?? 1, min: e.min, max: e.max, endless: e.endless });

/** Where a number row holding `value` steps from: the value, or with none a step below its minimum, so its first
 *  step lands on the minimum, or 0 with no minimum. */
const stepFrom = (e: MenuNumberEntry, value: number | undefined): number =>
  value ?? (e.min === undefined ? 0 : e.min - (e.step ?? 1));

/** Whether a step up (`dir` 1) or down (-1) from `value` changes a number row: never for a disabled row, which
 *  {@link MenuNumberValues.spin} refuses. A row with no value lands on its minimum, or steps from 0 with none, as
 *  spin does, and any number it lands on is a change from none. */
export function menuNumberCanStep(e: MenuNumberEntry, value: number | undefined, dir: 1 | -1): boolean {
  if (e.disabled) return false;
  const key = dir > 0 ? 'ArrowUp' : 'ArrowDown';
  return value === undefined ? spinKey(key, stepFrom(e, value), bounds(e)) !== null : canSpin(key, value, bounds(e));
}

/** Number rows that remember what was set while the menu is open; `changed` hears each write, and nothing is
 *  written once `closed` says so. */
export function createNumberValues(
  changed: () => void, closed: () => boolean,
): MenuNumberValues & { carry(moved: HeldCarryInput): void } {
  // A held number stays within its row's bounds when a redraw narrows them, without writing it: a redraw is not a
  // user's write.
  const fit = (e: MenuNumberEntry, v: number | undefined) => {
    if (v === undefined) return v;
    const next = clampToBounds(v, bounds(e));
    return Number.isNaN(next) ? v : next;
  };
  const { heldValue: numberValue, write, clear, carry, live } = createHeld<MenuNumberEntry, number>('number', changed, closed, fit);
  /** Written within the bounds of the row `e` is now. */
  const writeNumber = (e: MenuNumberEntry, value: number): boolean => {
    const at = live(e);
    const next = clampToBounds(value, bounds(at));
    return !Number.isNaN(next) && write(at, next);
  };
  const spin = (e: MenuNumberEntry, key: string): boolean => {
    const at = live(e);
    const next = spinKey(key, stepFrom(at, numberValue(at)), bounds(at));
    return next !== null && writeNumber(at, next);
  };
  return {
    numberValue, setNumber: (e, value) => { writeNumber(e, value); },
    clearNumber: (e) => clear(e, (at) => at.clear && (() => at.clear!())), spin, carry,
  };
}

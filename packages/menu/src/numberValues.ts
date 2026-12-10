import { canSpin, clampToBounds, spinKey, type SpinBounds } from '@weasel-js/quantity';
import type { MenuNumberEntry } from './entries';
import { createHeld } from './heldValues';

/** The number rows of one open menu: what each holds now, and how it is written and stepped. */
export interface MenuNumberValues {
  numberValue(e: MenuNumberEntry): number | undefined;
  setNumber(e: MenuNumberEntry, value: number): void;
  /** Whether the key moved the row, or held it at the bound it heads for; false for a key that does not spin, and
   *  when the row takes no write. */
  spin(e: MenuNumberEntry, key: string): boolean;
}

const bounds = (e: MenuNumberEntry): SpinBounds => ({ step: e.step ?? 1, min: e.min, max: e.max, endless: e.endless });

/** Where a number row holding `value` steps from: the value, or with none its minimum, or 0. */
const stepFrom = (e: MenuNumberEntry, value: number | undefined): number => value ?? e.min ?? 0;

/** Whether a step up (`dir` 1) or down (-1) from `value` moves a number row anywhere. A row with no value steps
 *  from its minimum, or 0 with none, as {@link MenuNumberValues.spin} does. */
export function menuNumberCanStep(e: MenuNumberEntry, value: number | undefined, dir: 1 | -1): boolean {
  return canSpin(dir > 0 ? 'ArrowUp' : 'ArrowDown', stepFrom(e, value), bounds(e));
}

/** Number rows that remember what was set while the menu is open; `changed` hears each write, and nothing is
 *  written once `closed` says so. */
export function createNumberValues(
  changed: () => void, closed: () => boolean,
): MenuNumberValues & { carry(moved: ReadonlyMap<object, object>): void } {
  const { heldValue: numberValue, write, carry } = createHeld<MenuNumberEntry, number>(changed, closed);
  const writeNumber = (e: MenuNumberEntry, value: number): boolean => {
    const next = clampToBounds(value, bounds(e));
    return !Number.isNaN(next) && write(e, next);
  };
  const spin = (e: MenuNumberEntry, key: string): boolean => {
    const next = spinKey(key, stepFrom(e, numberValue(e)), bounds(e));
    return next !== null && writeNumber(e, next);
  };
  return { numberValue, setNumber: (e, value) => { writeNumber(e, value); }, spin, carry };
}

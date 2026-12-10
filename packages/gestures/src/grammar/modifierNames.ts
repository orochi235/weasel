import { getOwn } from '@weasel-js/registry';

/** Canonical modifier names accepted in a route's modSlot, in canonical order. */
export const VALID_MOD_NAMES = ['mod', 'shift', 'alt', 'ctrl', 'meta'] as const;

/** A single modifier name accepted in the modSlot. */
export type ModifierKey = (typeof VALID_MOD_NAMES)[number];

/** Runtime membership test for {@link ModifierKey}, for validating a modifier
 *  name that arrives as a plain string. */
export const MOD_NAME_SET: ReadonlySet<string> = new Set(VALID_MOD_NAMES);

const MOD_OF_KEY: Readonly<Record<string, Exclude<ModifierKey, 'mod'>>> = {
  shift: 'shift', control: 'ctrl', alt: 'alt', meta: 'meta',
};

/** The modifier a modifier key's `KeyboardEvent.key` (`Shift`, `Control`, `Alt`, `Meta`) sets, read in any case,
 *  or undefined for any other key. */
export function modifierOfKey(key: string): Exclude<ModifierKey, 'mod'> | undefined {
  return getOwn(MOD_OF_KEY, key.toLowerCase());
}

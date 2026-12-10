/** Canonical modifier names accepted in a route's modSlot, in canonical order. */
export const VALID_MOD_NAMES = ['mod', 'shift', 'alt', 'ctrl', 'meta'] as const;

/** A single modifier name accepted in the modSlot. */
export type ModifierKey = (typeof VALID_MOD_NAMES)[number];

/** Runtime membership test for {@link ModifierKey}, for validating a modifier
 *  name that arrives as a plain string. */
export const MOD_NAME_SET: ReadonlySet<string> = new Set(VALID_MOD_NAMES);

/** The modifier each modifier key's `KeyboardEvent.key` sets. */
export const MODIFIER_OF_KEY: Readonly<Record<string, Exclude<ModifierKey, 'mod'>>> = {
  Shift: 'shift', Control: 'ctrl', Alt: 'alt', Meta: 'meta',
};

const MODIFIER_BY_LOWER: ReadonlyMap<string, Exclude<ModifierKey, 'mod'>> = new Map(
  Object.entries(MODIFIER_OF_KEY).map(([key, mod]) => [key.toLowerCase(), mod]),
);

/** The modifier a modifier key's `KeyboardEvent.key` (`Shift`, `Control`, `Alt`, `Meta`) sets, read in any case,
 *  or undefined for any other key. */
export function modifierOfKey(key: string): Exclude<ModifierKey, 'mod'> | undefined {
  return MODIFIER_BY_LOWER.get(key.toLowerCase());
}

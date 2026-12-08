/** Canonical modifier names accepted in a route's modSlot, in canonical order. */
export const VALID_MOD_NAMES = ['mod', 'shift', 'alt', 'ctrl', 'meta'] as const;

/** A single modifier name accepted in the modSlot. */
export type ModifierKey = (typeof VALID_MOD_NAMES)[number];

/** Runtime membership test for {@link ModifierKey}, for validating a modifier
 *  name that arrives as a plain string. */
export const MOD_NAME_SET: ReadonlySet<string> = new Set(VALID_MOD_NAMES);

/**
 * @weasel-js/prefs-schema — the declaration half of `@weasel-js/prefs`: the `pref` builders, the leaf, group
 * and section types, units, conditions and the status they give a leaf, and repairing a stored value
 * against a leaf. No store, no storage, no React. `@weasel-js/prefs` re-exports all of it.
 *
 * It is `@weasel-js/prefs-kernel`, which knows only plain kinds, with weasel's own added: colors, paints and
 * quantities as kinds, units written by the unit catalog, and icons, ramps and displays typed. Import from here, not
 * from the kernel, or those are missing.
 *
 * @packageDocumentation
 */
export * from '@weasel-js/prefs-kernel';
// Each of these stands over the kernel's own of the same name.
export { pref } from './build';
export { prefUnit, resolvePrefUnit, type ResolvedPrefUnit } from './unit';
export { isBuiltinPref, PREF_KINDS, type BuiltinPref, type PrefColor, type PrefKind, type PrefPaint } from './kinds';
export { prefQuantityIn, prefQuantityShown, prefQuantityWith, type PrefQuantity, type PrefQuantityShown } from './quantity';

/**
 * @weasel-js/prefs/react — React hooks over a `PrefsStore`. React is an
 * optional peer of this package; the main entry never loads it.
 *
 * @packageDocumentation
 */
export { usePref, usePrefGroup, usePrefsState, type PrefGroupPatch, type PrefLeafPatch, type PrefPatchFields, type PrefsFormBinding, type PrefsStateOptions } from './hooks';
export type { PrefScopeHeld, PrefScopeRow, PrefScopeValue, PrefsFormScope, PrefsScopeOptions } from './formScope';
export type { PrefLayerRow, PrefsFormLayer } from './formLayer';
export {
  usePrefChoice,
  usePrefToggle,
  type PrefChoiceBinding,
  type PrefChoiceValue,
  type PrefControlPath,
  type PrefControlValue,
  type PrefPathHolding,
  type PrefToggleBinding,
} from './prefBindings';
export { usePrefsStore, type UsePrefsStoreOptions } from './usePrefsStore';
export { KitSettingsFromPrefs } from './KitSettingsFromPrefs';

/**
 * @weasel-js/prefs/react — React hooks over a `PrefsStore`. React is an
 * optional peer of this package; the main entry never loads it.
 *
 * @packageDocumentation
 */
export { usePref, usePrefGroup, usePrefsState, type PrefGroupPatch, type PrefsFormBinding } from './hooks';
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

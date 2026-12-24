import { usePersistedState } from '@weasel-js/labkit';
import { getOwn } from '@weasel-js/registry';

export type CssOverrides = Readonly<Record<string, string>>;

const NONE: CssOverrides = {};

/**
 * Whether an override holds no value: its field was emptied, and shows `unset` until it is typed into or reset. The
 * frame takes no declaration from it, so the story shows the theme's value, and a save leaves the token alone.
 */
export const isUnset = (value: string): boolean => value.trim() === '';

/** The value `overrides` gives `name`; undefined where it has none, or an emptied field holds it unset. */
export function overrideValue(overrides: CssOverrides, name: string): string | undefined {
  const value = getOwn(overrides, name);
  return value === undefined || isUnset(value) ? undefined : value;
}

/** The trial's record of its overrides. Closing the trial deletes it; dropping every override leaves it empty. */
export const OVERRIDES_VALUE = 'fg-css-overrides';

/** The CSS variable overrides of the trial this is rendered inside, persisted with it. */
export function useCssOverrides() {
  return usePersistedState<CssOverrides>(OVERRIDES_VALUE, NONE, { scope: 'trial' });
}

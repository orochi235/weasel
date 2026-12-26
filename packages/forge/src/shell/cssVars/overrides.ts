import { usePersistedState } from '@weasel-js/labkit';
import { getOwn } from '@weasel-js/registry';
import { isSafeOverride } from '../../frame/safeOverride';

export type CssOverrides = Readonly<Record<string, string>>;

const NONE: CssOverrides = {};

/**
 * Whether an override holds no value: its field was emptied, and shows `unset` until it is typed into or reset. The
 * frame takes no declaration from it, so the story shows the theme's value, and a save leaves the token alone.
 */
export const isUnset = (value: string): boolean => value.trim() === '';

/**
 * Whether the frame declares `value` for `name`: it holds a value, and one the frame takes, which a half-typed
 * `rgb(1, 2` or a pasted `#f00;` is not. The trial shows the theme's value for an override not in force.
 */
export const inForce = (name: string, value: string): boolean => !isUnset(value) && isSafeOverride(name, value);

/** The value `overrides` gives `name`; undefined where it has none, or none in force. */
export function overrideValue(overrides: CssOverrides, name: string): string | undefined {
  const value = getOwn(overrides, name);
  return value === undefined || !inForce(name, value) ? undefined : value;
}

/** The trial's record of its overrides. Closing the trial deletes it; dropping every override leaves it empty. */
export const OVERRIDES_VALUE = 'fg-css-overrides';

/** The CSS variable overrides of the trial this is rendered inside, persisted with it. */
export function useCssOverrides() {
  return usePersistedState<CssOverrides>(OVERRIDES_VALUE, NONE, { scope: 'trial' });
}

import { usePersistedState } from '@weasel-js/labkit';

export type CssOverrides = Readonly<Record<string, string>>;

const NONE: CssOverrides = {};

/**
 * Whether an override holds no value: its field was emptied, and shows `unset` until it is typed into or reset. The
 * frame takes no declaration from it, so the story shows the theme's value, and a save leaves the token alone.
 */
export const isUnset = (value: string): boolean => value.trim() === '';

/** The CSS variable overrides of the trial this is rendered inside, persisted with it. */
export function useCssOverrides() {
  return usePersistedState<CssOverrides>('fg-css-overrides', NONE, { scope: 'trial' });
}

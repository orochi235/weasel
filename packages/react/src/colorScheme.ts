import { matchesMedia, useMediaQuery, watchMedia } from './media';

/** A color scheme the system can ask for. */
export type ColorScheme = 'light' | 'dark';

/**
 * The scheme where nothing says which: no `matchMedia`, a server render, or an
 * engine that matches neither scheme. Dark, the mode weasel's tokens paint at
 * `:root`. A user who has stated no preference is not such a case: a current
 * browser reports light for them, as it does for one who asked for it.
 */
export const DEFAULT_COLOR_SCHEME: ColorScheme = 'dark';

// Asking for light makes an engine that matches neither scheme fall to the default, as no `matchMedia` does.
const QUERY = '(prefers-color-scheme: light)';

/** The color scheme the browser reports, which is light for a user with no stated preference, and
 *  {@link DEFAULT_COLOR_SCHEME} where it reports none. */
export function systemColorScheme(): ColorScheme {
  return matchesMedia(QUERY) ? 'light' : DEFAULT_COLOR_SCHEME;
}

/** Call `fn` whenever the system color scheme changes. Returns the stop. */
export function watchColorScheme(fn: () => void): () => void {
  return watchMedia(QUERY, fn);
}

/**
 * {@link systemColorScheme}, re-rendering when it changes. With `follow` false
 * nothing is subscribed: for a caller whose user picked a scheme of their own.
 */
export function useSystemColorScheme(follow = true): ColorScheme {
  return useMediaQuery(QUERY, { follow }) ? 'light' : DEFAULT_COLOR_SCHEME;
}

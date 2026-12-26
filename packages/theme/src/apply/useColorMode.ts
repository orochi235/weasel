import { pageLocalStorage, useSystemColorScheme } from '@weasel-js/react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { isColorModePreference, type ColorMode, type ColorModePreference } from './colorMode';

/**
 * Resolves a preference to the mode a `ThemeProvider` selection takes.
 * `'auto'` subscribes to the OS setting and follows it live, dark where the OS
 * says nothing; an explicit choice opts out of the subscription entirely.
 */
export function useResolvedColorMode(preference: ColorModePreference): ColorMode {
  const system = useSystemColorScheme(preference === 'auto');
  return preference === 'auto' ? system : preference;
}

/** The part of `Storage` {@link useColorModePreference} reads and writes. */
export type ColorModeStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Options for {@link useColorModePreference}. */
export interface ColorModePreferenceOptions {
  /** Where the choice is remembered. Unset, it lasts as long as the component. */
  readonly storageKey?: string;
  /** The store `storageKey` names a slot in. Defaults to `localStorage`. */
  readonly storage?: ColorModeStorage;
  /** The preference before the user has chosen one. Defaults to `'auto'`. */
  readonly defaultPreference?: ColorModePreference;
}

/** What {@link useColorModePreference} returns. */
export interface ColorModePreferenceState {
  readonly preference: ColorModePreference;
  readonly setPreference: (next: ColorModePreference) => void;
  /** `preference` resolved against the OS — what to put in the theme's `mode` axis. */
  readonly mode: ColorMode;
}

function defaultStorage(): ColorModeStorage | undefined {
  return pageLocalStorage();
}

/**
 * A user's color-mode choice, optionally remembered across loads, and the mode
 * it resolves to. Storage that is missing or throws (a private window, blocked
 * site data) degrades to an unremembered choice rather than an error.
 *
 * A new `storage` is read, and what it holds is taken only where it differs from what the store last read held, an
 * empty slot holding nothing: a store rebuilt each render, or one that refuses writes, then keeps a choice made
 * since. So an unremembered choice also survives a switch to a store holding what the old one held. A new
 * `storageKey` always takes what its slot holds; a setter returned under an earlier key writes that key's slot and
 * leaves the current choice alone. With nothing chosen or stored, the preference is `defaultPreference` as it is now.
 */
export function useColorModePreference(
  options: ColorModePreferenceOptions = {},
): ColorModePreferenceState {
  const { storageKey, storage, defaultPreference = 'auto' } = options;

  /** What `from` holds in the slot: undefined where there is no slot, or it is empty, unreadable or not a preference. */
  const readStored = (from: ColorModeStorage | undefined): ColorModePreference | undefined => {
    if (storageKey === undefined) return undefined;
    try {
      const stored = (from ?? defaultStorage())?.getItem(storageKey);
      return isColorModePreference(stored) ? stored : undefined;
    } catch {
      return undefined;
    }
  };
  // `lastRead` is what the store held when last read, beside the preference, which a choice can move past it. Both
  // are undefined for nothing, so an empty slot and one holding the default differ, and `defaultPreference` fills in
  // only on the way out.
  const [state, setState] = useState(() => {
    const read = readStored(storage);
    return { key: storageKey, preference: read, lastRead: read };
  });
  // The storage last seen, recorded after commit: an adapter made in the caller's body would loop as state.
  const seen = useRef(storage);
  useLayoutEffect(() => {
    seen.current = storage;
  });
  let { preference } = state;
  if (state.key !== storageKey) {
    preference = readStored(storage);
    setState({ key: storageKey, preference, lastRead: preference });
  } else if (seen.current !== storage) {
    const read = readStored(storage);
    if (read !== state.lastRead) {
      preference = read;
      setState({ key: storageKey, preference, lastRead: read });
    }
  }

  const setPreference = useCallback(
    (next: ColorModePreference) => {
      if (storageKey !== undefined) {
        try {
          (storage ?? defaultStorage())?.setItem(storageKey, next);
        } catch {
          // Unremembered, but still applied.
        }
      }
      // Read back, so a write that threw or was dropped leaves what the store holds as it was.
      const lastRead = readStored(storage);
      // A setter kept from an earlier `storageKey` writes its own slot, but leaves the current key's choice alone.
      setState((prev) => (prev.key === storageKey ? { key: storageKey, preference: next, lastRead } : prev));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storageKey, storage],
  );

  const resolved = preference ?? defaultPreference;
  return { preference: resolved, setPreference, mode: useResolvedColorMode(resolved) };
}

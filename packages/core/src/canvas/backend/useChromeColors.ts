import { useCallback, useEffect, useMemo, useRef, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import { resolveChromeColor, type ChromeColorReader, type ChromeColors } from 'core/selection/chromeColors';
import { watchThemeOf } from './accentColor';

/** How a canvas answers its chrome's colors. */
export interface CanvasChromeColors {
  /** A role's color: the host's, else the theme's over the canvas's element, as of the paint under way or the last. */
  color: ChromeColorReader;
  /** Read afresh from here on. Called as each paint begins, so hit tests between paints cost no style read. */
  refresh: () => void;
}

/**
 * The colors a canvas's chrome is painted in: `given` by token name, then the theme cascade over
 * the element `ref` holds, then each role's fallback. Asks for a frame when the theme changes.
 */
export function useChromeColors(
  ref: RefObject<Element | null>, given: ChromeColors | undefined, requestRedraw: () => void,
): CanvasChromeColors {
  const givenRef = useLatest(given);
  const read = useRef(new Map<string, Map<string, string>>());
  const style = useRef<CSSStyleDeclaration | null>(null);
  const refresh = useCallback(() => { read.current.clear(); style.current = null; }, []);
  const color = useCallback<ChromeColorReader>((role) => {
    const byFallback = read.current.get(role.token);
    const known = byFallback?.get(role.fallback);
    if (known !== undefined) return known;
    const el = ref.current;
    const computed = style.current ?? (el && typeof getComputedStyle === 'function' ? getComputedStyle(el) : null);
    style.current = computed;
    const cascade = computed ? (token: string) => computed.getPropertyValue(token).trim() : undefined;
    const answer = resolveChromeColor(role, givenRef.current, cascade);
    // Not kept before the canvas mounts: what its theme says is not known yet.
    if (cascade) {
      const colors = byFallback ?? new Map<string, string>();
      colors.set(role.fallback, answer);
      if (!byFallback) read.current.set(role.token, colors);
    }
    return answer;
  }, [ref, givenRef]);
  useEffect(() => watchThemeOf(() => ref.current, () => { refresh(); requestRedraw(); }), [ref, refresh, requestRedraw]);
  return useMemo(() => ({ color, refresh }), [color, refresh]);
}

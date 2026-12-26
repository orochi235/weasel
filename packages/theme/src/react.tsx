import { colorLiteralToHex, type ColorSource, type Palette } from '@weasel-js/paint';
import React, { createContext, useCallback, useContext, useInsertionEffect, useMemo, useRef, useLayoutEffect } from 'react';
import { applyTheme, themeDeclarations } from './apply/applyTheme';
import { themeTints, type ColorList } from './values/colorListItems';
import { colorSourceCss, colorSourceLiteral, tintListCss } from './values/colorSource';
import { fullAxisChoice, axisChoiceKey, wzlValue, type AxisChoice } from './model/axes';
import { resolveTheme, themeAxes, type ResolvedTheme } from './model/resolveTheme';
import { weaselTheme, type Theme } from './model/theme';
import { useResolvedColorMode } from './apply/useColorMode';
import { resolveUnder } from './apply/resolveUnder';

export {
  useColorModePreference,
  useResolvedColorMode,
  type ColorModePreferenceOptions,
  type ColorModePreferenceState,
  type ColorModeStorage,
} from './apply/useColorMode';
export { isColorModePreference, type ColorMode, type ColorModePreference } from './apply/colorMode';

/** What `<ThemeProvider>` publishes: the theme, the full selection in force, the
 *  fully resolved token record for that pair, and the tint list and palette in force. */
export interface ThemeContextValue {
  readonly theme: Theme;
  readonly selection: AxisChoice;
  readonly resolved: ResolvedTheme;
  readonly tints: ColorList;
  readonly palette: Palette;
}

/**
 * What `<ThemeProvider>` publishes. Provide `null` to hide an outer theme from a subtree's context
 * readers only: CSS below still inherits the outer theme's custom properties, since a context value
 * adds no element to stop them. A boundary whose DOM and canvas must agree wraps its children in a
 * `<ThemeProvider>` of the theme it wants instead.
 */
export const ThemeContext = createContext<ThemeContextValue | null>(null);

const NO_PALETTE: Palette = { entries: [] };

/**
 * The record a {@link ThemeProvider} publishes for `theme` at `selection`, each axis it leaves out at the theme's
 * default. For a host that applies the theme to an element of its own and publishes this through
 * `ThemeContext.Provider`, with no wrapper element. Memoize it: a new record re-renders every reader.
 *
 * `outer` is the theme in force around that element, when there is one: a token `theme` leaves out is then what the
 * element inherits from it, as its CSS does, rather than the built-in theme's.
 */
export function themeContextValue(
  theme: Theme,
  selection?: AxisChoice,
  tints?: ColorList,
  palette: Palette = NO_PALETTE,
  outer?: Pick<ThemeContextValue, 'resolved' | 'selection'> | null,
): ThemeContextValue {
  const full = fullAxisChoice(themeAxes(theme), selection);
  const resolved = outer ? resolveUnder(theme, full, outer) : resolveTheme(theme, full);
  return { theme, selection: full, resolved, tints: tints ?? themeTints(theme), palette };
}

/** `prop` as a React `style` key: a custom property as written, any other camel-cased. */
const styleKey = (prop: string): string => (prop.startsWith('--') ? prop : prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()));

/** Props for `<ThemeProvider>`. */
export interface ThemeProviderProps {
  readonly theme?: Theme;
  /** Axis values, e.g. `{ mode: 'light' }`. A missing axis takes its default. `mode: 'auto'`
   *  follows the OS setting, live; any other value the theme lacks takes the default, and an axis
   *  the theme does not declare is ignored, each with a warning in development. */
  readonly selection?: AxisChoice;
  /** Leave unwarned a selection axis the theme does not declare: for one selection shared across themes on purpose. */
  readonly ignoreUnknownAxes?: boolean;
  /** The colors a `tint` index picks from in this subtree. Absent: the theme's own. */
  readonly tints?: ColorList;
  /** Colors a `ColorRef` names in this subtree, answered before the theme's own names. Absent: none. */
  readonly palette?: Palette;
  /** Applied to the wrapper element, so it can be the layout element too. */
  readonly className?: string;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode;
}

/**
 * Applies a theme to a wrapper element and publishes the resolved record.
 *
 * Consumers that draw outside the DOM (the WebGL HUD) read `resolved` and
 * never touch `getComputedStyle`.
 *
 * The wrapper is a real element in the layout. Pass `className` rather than
 * nesting your own div inside — an anonymous div between a flex parent and
 * its child breaks percentage heights.
 *
 * The theme is in place before any descendant's layout effect, on mount and on
 * a change, in any root (a shadow root or a popout window included), so a child
 * measuring there reads the new theme's CSS: on mount the wrapper's first
 * markup carries the theme's declarations inline, and the provider's layout
 * effect moves them into the rule. A subtree hidden by an Activity keeps its
 * theme, so its children read it again as they are revealed.
 */
export function ThemeProvider({
  theme = weaselTheme,
  selection,
  tints,
  palette = NO_PALETTE,
  ignoreUnknownAxes = false,
  className,
  style,
  children,
}: ThemeProviderProps): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  const axes = themeAxes(theme);
  const autoMode = selection?.mode === 'auto' && !(Object.hasOwn(axes, 'mode') && Object.hasOwn(axes.mode!.values, 'auto'));
  const systemMode = useResolvedColorMode(autoMode ? 'auto' : 'dark');
  const given = autoMode ? { ...selection, mode: systemMode } : selection;
  const full = fullAxisChoice(axes, given);
  // Keyed on the selection's content: callers pass a fresh object every render.
  const key = axisChoiceKey(axes, full);

  // The wrapper's CSS inherits what the theme leaves out from the provider around it, so its record does too.
  const outer = useContext(ThemeContext);
  const value = useMemo<ThemeContextValue>(
    () => themeContextValue(theme, full, tints, palette, outer),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, key, tints, palette, outer],
  );

  // Keyed on the selection as given too: an axis or value applyTheme sets aside changes nothing resolved, and
  // still has to reach applyTheme to be warned of.
  const givenKey = JSON.stringify(Object.entries(given ?? {}));

  // Applying again replaces what the element held, so only the unmount releases.
  const release = useRef<(() => void) | null>(null);
  // The wrapper's first markup carries the theme's declarations inline, so a descendant's layout effect reads them
  // before this provider's, in whatever root the wrapper lands in; the layout effect takes them back off once the
  // rule holds them.
  const firstMarkup = useRef(true);
  const inline = firstMarkup.current ? themeDeclarations(theme, given) : [];
  // Handed the selection as given, not `full`, so applyTheme can warn of what it sets aside.
  const apply = (): void => {
    if (ref.current) release.current = applyTheme(ref.current, theme, given, { ignoreUnknownAxes });
  };
  // Descendants' layout effects run before this one, so a change goes in here, before any of them can measure. On
  // mount the wrapper is not reachable yet, and its inline declarations stand in.
  useInsertionEffect(() => {
    apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, value, ignoreUnknownAxes, givenKey]);
  // Applies as well: the mount's first chance, and StrictMode and Activity rerun layout effects, never insertion effects.
  useLayoutEffect(() => {
    apply();
    if (firstMarkup.current && ref.current) {
      firstMarkup.current = false;
      for (const [prop] of inline) if (!Object.hasOwn(style ?? {}, styleKey(prop))) ref.current.style.removeProperty(prop);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, value, ignoreUnknownAxes, givenKey]);
  // Released with the insertion effect's cleanup, which only a real unmount runs: hiding an Activity or a Suspense
  // boundary runs layout cleanups, and its revealed children measure before this provider's layout effect reapplies.
  useInsertionEffect(() => () => release.current?.(), []);

  const attrs = Object.fromEntries(Object.entries(full).map(([a, v]) => [`data-wzl-${a}`, wzlValue(v)]));
  const wrapperStyle = inline.length > 0 ? ({ ...Object.fromEntries(inline.map(([p, v]) => [styleKey(p), v])), ...style } as React.CSSProperties) : style;
  return (
    <ThemeContext.Provider value={value}>
      <div ref={ref} className={className} style={wrapperStyle} data-wzl-theme={wzlValue(theme.name)} {...attrs}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

/** The theme in force. Throws outside a `<ThemeProvider>`; use
 *  `useThemeOptional` where the provider is not guaranteed. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside a <ThemeProvider>');
  return ctx;
}

/**
 * The theme if one is provided, `null` otherwise.
 *
 * For kit internals that should follow a theme when the app supplies one but
 * must still work in an app that never mounted a provider — `useHud` is the
 * motivating case.
 */
export function useThemeOptional(): ThemeContextValue | null {
  return useContext(ThemeContext);
}

let defaultTints: ThemeContextValue | undefined;

/**
 * The tint list in force and what it resolves against — the nearest
 * `<ThemeProvider>`'s, else the built-in theme's at its defaults. Pass the
 * result as `colorAt`'s context.
 */
export function useTints(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  return (defaultTints ??= {
    theme: weaselTheme,
    selection: fullAxisChoice(themeAxes(weaselTheme)),
    resolved: resolveTheme(weaselTheme),
    tints: themeTints(weaselTheme),
    palette: NO_PALETTE,
  });
}

/**
 * Turns a `ColorSource` into a CSS color under the theme, tints, and palette in
 * force: `colorSourceCss` against `useTints()`. Every component that takes a
 * color writes it through this. `undefined` for no source, and for one nothing
 * answers.
 */
export function useColorCss(): (source: ColorSource | null | undefined) => string | undefined {
  const ctx = useTints();
  return useCallback((source) => (source == null ? undefined : (colorSourceCss(source, ctx) ?? undefined)), [ctx]);
}

/**
 * Turns an index into the tint list in force into a CSS color, wrapping: `tintListCss` against `useTints()`, which no
 * palette entry named `tint` stands in for. `undefined` where it resolves to nothing.
 */
export function useTintCss(): (index: number) => string | undefined {
  const ctx = useTints();
  return useCallback((index) => tintListCss(index, ctx) ?? undefined, [ctx]);
}

/**
 * Turns a `ColorSource` into a hex color under the theme, tints, and palette in force, for a
 * surface drawn without the cascade, such as a scene's paint. `useColorCss` may answer
 * `var(--wzl-…)`, which only the DOM resolves; this answers the value. `undefined` for no
 * source, and for one nothing answers.
 */
export function useColorHex(): (source: ColorSource | null | undefined) => string | undefined {
  const ctx = useTints();
  return useCallback((source) => {
    if (source == null) return undefined;
    const literal = colorSourceLiteral(source, ctx);
    return (literal && colorLiteralToHex(literal)) ?? undefined;
  }, [ctx]);
}

import { getOwn, setOwn } from '@weasel-js/registry';
import { valuesOf, type AxisChoice } from '../model/axes';
import { builtInTokensAt, resolveOwnTokens, themeAxes, themeChain, type ResolvedTheme } from '../model/resolveTheme';
import { weaselTheme, type Theme } from '../model/theme';
import { expandVars } from '../values/boxShadow';

/** What a nested theme's tokens inherit from: the outer provider's resolved record and the selection it holds. */
export interface OuterTokens {
  readonly resolved: Readonly<Record<string, string>>;
  readonly selection: AxisChoice;
}

/**
 * What an element `theme` is applied to at `full` (a full selection) computes for every token, under an element
 * that computes `outer`: the theme's own tokens; each one it leaves out as the outer element computed it, custom
 * tokens included, every `var()` already substituted there; and, where the element stamps a built-in axis at a
 * value the built-in theme has, each built-in token varying along that axis at the built-in value, since
 * `tokens.css`'s bare `[data-wzl-<axis>]` blocks declare those again on it. A built-in token the outer lacks too is
 * the built-in theme's, as `resolveTheme` gives it.
 *
 * @internal
 */
export function resolveUnder(theme: Theme, full: AxisChoice, outer: OuterTokens): ResolvedTheme {
  const own = resolveOwnTokens(theme, full);
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(outer.resolved)) {
    if (Object.hasOwn(own, name)) continue;
    try {
      setOwn(out, name, expandVars(value, outer.resolved));
    } catch {
      // Invalid where it was computed: nothing inherits.
    }
  }
  if (themeChain(theme)[0] !== weaselTheme) {
    const builtInAxes = themeAxes(weaselTheme);
    const known = (sel: AxisChoice) =>
      Object.entries(sel).filter(([a, v]) => Object.hasOwn(builtInAxes, a) && Object.hasOwn(valuesOf(getOwn(builtInAxes, a)!), v));
    const stamped = known(full);
    const sel: AxisChoice = Object.fromEntries([...known(outer.selection), ...stamped]);
    const base = builtInTokensAt(sel);
    // By the value it computes: one written through `var()` varies with what it names.
    const computed = (tokens: Readonly<Record<string, string>>, name: string): string | undefined => {
      const value = getOwn(tokens, name);
      try {
        return value === undefined ? undefined : expandVars(value, tokens);
      } catch {
        return value;
      }
    };
    const varies = (name: string, axis: string): boolean =>
      Object.keys(valuesOf(getOwn(builtInAxes, axis)!)).some((v) => computed(builtInTokensAt({ ...sel, [axis]: v }), name) !== computed(base, name));
    for (const [name, value] of Object.entries(base)) {
      if (Object.hasOwn(own, name)) continue;
      if (!Object.hasOwn(out, name) || stamped.some(([a]) => varies(name, a))) setOwn(out, name, value);
    }
  }
  for (const [name, value] of Object.entries(own)) setOwn(out, name, value);
  return out as ResolvedTheme;
}

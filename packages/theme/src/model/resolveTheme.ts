import { setOwn } from '@weasel-js/registry';
import { axisChoiceKey, fullAxisChoice, mergeAxes, type AxisDefs, type AxisChoice } from './axes.ts';
import { tokensAt } from './chainTokens.ts';
import { resolveTokens } from './dtcg/resolve.ts';
import type { TokenName } from '../generated/themes.ts';
import { weaselTheme, type Theme } from './theme.ts';

/** The output of `resolveTheme`: every token of a theme, for one selection, keyed
 *  by CSS custom-property name and flattened to a final CSS value. */
export type ResolvedTheme = Readonly<Record<TokenName, string>>;

/** Root-first, so the leaf theme's tokens land last. */
export function themeChain(theme: Theme): Theme[] {
  const out: Theme[] = [];
  for (let t: Theme | null = theme; t; t = t.extends) out.unshift(t);
  return out;
}

/** Every axis the chain declares. An axis declared more than once keeps every value; a descendant's value entries and default win. */
export function themeAxes(theme: Theme): AxisDefs {
  return themeChain(theme).reduce<AxisDefs>((axes, t) => mergeAxes(axes, t.axes), {});
}

/** `selection` less any axis `theme` does not declare: what a caller holding one selection for whichever theme it is
 *  given passes to `applyTheme` or `<ThemeProvider>`. */
export function declaredAxisChoice(theme: Theme, selection: AxisChoice): AxisChoice {
  const axes = themeAxes(theme);
  return Object.fromEntries(Object.entries(selection).filter(([axis]) => Object.hasOwn(axes, axis)));
}

/**
 * The tokens `theme` itself resolves at `selection`, keyed by custom-property name: none of the built-in tokens it
 * leaves out. For a caller that declares or lists a theme's own tokens, as `applyTheme` does.
 *
 * @internal
 */
export function resolveOwnTokens(theme: Theme, selection: AxisChoice = {}): Readonly<Record<string, string>> {
  const sel = fullAxisChoice(themeAxes(theme), selection);
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(resolveTokens(tokensAt(themeChain(theme), sel)))) out[`--wzl-${name}`] = value;
  return out;
}

const builtIns = new Map<string, Readonly<Record<string, string>>>();

/**
 * The built-in theme's tokens at `selection`, each built-in axis it leaves out at its default, cached per selection.
 *
 * @internal
 */
export function builtInTokensAt(selection: AxisChoice): Readonly<Record<string, string>> {
  const full = fullAxisChoice(themeAxes(weaselTheme), selection);
  const key = axisChoiceKey(themeAxes(weaselTheme), full);
  let tokens = builtIns.get(key);
  if (!tokens) builtIns.set(key, (tokens = resolveOwnTokens(weaselTheme, full)));
  return tokens;
}

/**
 * `own` with every built-in token it lacks taken from `builtIn`, which is called only when `theme` does not extend
 * the built-in theme: one that does resolves every built-in token itself.
 *
 * @internal
 */
export function withBuiltInTokens(theme: Theme, own: Readonly<Record<string, string>>, builtIn: () => Readonly<Record<string, string>>): ResolvedTheme {
  if (themeChain(theme)[0] === weaselTheme) return own as ResolvedTheme;
  const out: Record<string, string> = { ...own };
  for (const [name, value] of Object.entries(builtIn())) if (!Object.hasOwn(out, name)) setOwn(out, name, value);
  return out as ResolvedTheme;
}

/**
 * Merge the extends chain at a selection, resolve every alias, and key the
 * result by CSS custom-property name. A missing or unknown axis value takes the
 * axis default, and a theme in the chain reads a value it never declared at its
 * own default for that axis.
 *
 * Every built-in token is there: one a theme leaves out (a theme extending
 * `null`) is the built-in theme's at the same selection, each axis that theme
 * does not declare at its default, as a document loading `tokens.css` shows it.
 *
 * Pure — no DOM. An unresolvable reference throws rather than falling back.
 */
export function resolveTheme(theme: Theme, selection: AxisChoice = {}): ResolvedTheme {
  const sel = fullAxisChoice(themeAxes(theme), selection);
  return withBuiltInTokens(theme, resolveOwnTokens(theme, sel), () => builtInTokensAt(sel));
}

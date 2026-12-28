import type { TokenEntry } from '@weasel-js/labkit';
import { getOwn } from '@weasel-js/registry';
import { type AxisChoice, resolveTheme, type Theme, THEME_SOURCES, TOKEN_MANIFEST, weaselTheme } from '@weasel-js/theme';
import { bakeChain } from '@weasel-js/theme/engine';
import { useMemo } from 'react';
import { scaleSources } from './themeScales';
import type { CssVarReport } from '../../protocol/messages';
import { DEFAULT_THEME, type ThemeChain, type TrialTheme } from './trialTheme';

const LISTED: ReadonlySet<string> = new Set(TOKEN_MANIFEST.map((token) => token.name));

/** `chain`'s theme and every one it extends, baked as the runtime takes them. */
function runtimeTheme({ definition, lookup }: ThemeChain): Theme {
  return bakeChain(definition, lookup).reduce<Theme | null>(
    (parent, baked) => ({
      name: baked.name,
      extends: parent,
      axes: baked.axes,
      tokens: baked.tokens,
      ...(baked.ramps !== undefined ? { ramps: baked.ramps } : {}),
      ...(baked.tints !== undefined ? { tints: baked.tints } : {}),
    }),
    null,
  )!;
}

/** What `chain`'s theme gives each token at `selection`; nothing for a theme with no definition. */
function themed(chain: ThemeChain | undefined, selection: AxisChoice): Readonly<Record<string, string>> {
  if (!chain) return {};
  // The definition the page was built from is already baked.
  const built = chain.definition === getOwn(THEME_SOURCES, DEFAULT_THEME) ? weaselTheme : runtimeTheme(chain);
  return resolveTheme(built, selection);
}

/**
 * The theme's tokens as a trial shows them: each at the value its frame reports, which includes every theme token the
 * trial's root gives a value, or, until a report arrives or for one it does not report, at what the trial's theme
 * gives it at the trial's axis values. A step the theme adds to a scale is listed with the default theme's. A theme with no definition gives nothing, so such a token shows unset, as
 * does a weasel hook nothing sets other than at its kit fallback.
 */
export function useThemeTokens(theme: TrialTheme, vars: readonly CssVarReport[]): TokenEntry[] {
  const { name, chain, selection } = theme;
  const resolved = useMemo(() => themed(chain, selection), [chain, selection]);
  return useMemo(() => {
    const reported = new Map(vars.map((v) => [v.name, v.value]));
    const added = scaleSources(theme).flatMap(({ group, tokens }) =>
      tokens.filter((token) => !LISTED.has(token)).map((token) => ({ name: token, type: 'dimension', group, defaultValue: '', description: '' })),
    );
    return [...TOKEN_MANIFEST, ...added].map((token) => ({
      name: token.name,
      type: token.type,
      group: token.group,
      value: reported.get(token.name) ?? getOwn(resolved, token.name) ?? (name === DEFAULT_THEME ? token.defaultValue : ''),
      description: token.description,
    }));
  }, [vars, resolved, name, theme]);
}

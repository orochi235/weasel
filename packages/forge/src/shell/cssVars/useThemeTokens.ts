import type { TokenEntry } from '@weasel-js/labkit';
import { getOwn } from '@weasel-js/registry';
import { type AxisChoice, resolveTheme, type Theme, THEME_SOURCES, type ThemeDefinition, TOKEN_MANIFEST, weaselTheme } from '@weasel-js/theme';
import { bakeChain } from '@weasel-js/theme/engine';
import { useMemo } from 'react';
import type { CssVarReport } from '../../protocol/messages';
import { DEFAULT_THEME, generatedDefinition, type TrialTheme } from './trialTheme';

/** The definition of `name` a trial shows: the one this page last wrote, or the one it was built from. */
const lookup = (name: string): ThemeDefinition | undefined => generatedDefinition(name) ?? getOwn(THEME_SOURCES, name);

/** `definition` and every theme it extends, baked as the runtime takes them. */
function runtimeTheme(definition: ThemeDefinition): Theme {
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

/** What `definition` gives each token at `selection`; nothing for a theme with no definition. */
function themed(definition: ThemeDefinition | undefined, selection: AxisChoice): Readonly<Record<string, string>> {
  if (!definition) return {};
  // The definition the page was built from is already baked.
  const built = definition === getOwn(THEME_SOURCES, DEFAULT_THEME) ? weaselTheme : runtimeTheme(definition);
  return resolveTheme(built, selection);
}

/**
 * The theme's tokens as a trial shows them: each at the value its frame reports, which includes every theme token the
 * trial's root gives a value, or, until a report arrives or for one it does not report, at what the trial's theme
 * gives it at the trial's axis values. A theme with no definition gives nothing, so such a token shows unset, as
 * does a weasel hook nothing sets other than at its kit fallback.
 */
export function useThemeTokens(theme: TrialTheme, vars: readonly CssVarReport[]): TokenEntry[] {
  const { name, definition, selection } = theme;
  const resolved = useMemo(() => themed(definition, selection), [definition, selection]);
  return useMemo(() => {
    const reported = new Map(vars.map((v) => [v.name, v.value]));
    return TOKEN_MANIFEST.map((token) => ({
      name: token.name,
      type: token.type,
      group: token.group,
      value: reported.get(token.name) ?? getOwn(resolved, token.name) ?? (name === DEFAULT_THEME ? token.defaultValue : ''),
      description: token.description,
    }));
  }, [vars, resolved, name]);
}

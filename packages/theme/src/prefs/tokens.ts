// Every token of a theme as the prefs bridge reads it: what it is, and the CSS it resolves to at each selection.

import { getOwn, setOwn } from '@weasel-js/registry';
import { enumerateAxisChoices, isByAxis, axisChoiceKey, type AxisDefs, type AxisChoice } from '../model/axes.ts';
import { tokensAt } from '../model/chainTokens.ts';
import { refTarget } from '../model/dtcg/resolve.ts';
import { TOKEN_MANIFEST, type TokenManifestEntry } from '../generated/manifest.ts';
import { TOKEN_HOOKS, type TokenHook } from '../hooks.ts';
import { resolveOwnTokens, themeAxes, themeChain } from '../model/resolveTheme.ts';
import type { Theme } from '../model/theme.ts';
import { tokenGroupOf } from '../model/tokenGroup.ts';

const PREFIX = '--wzl-';

/** One token of a theme, named without `--wzl-`. */
export interface TokenRow {
  readonly name: string;
  readonly type: string;
  readonly group: string;
  readonly description: string;
  /** The CSS it resolves to, by `axisChoiceKey`. */
  readonly css: Readonly<Record<string, string>>;
  /** Axes its pref is scoped by even where its CSS does not differ along them: every `scope` its definitions give. */
  readonly scope?: readonly string[];
  /** The override hook it is, where it is one. */
  readonly hook?: TokenHook;
}

/** A theme's tokens and the axes they were resolved along. */
export interface TokenTable {
  readonly axes: AxisDefs;
  readonly rows: readonly TokenRow[];
}

const MANIFEST = new Map<string, TokenManifestEntry>(TOKEN_MANIFEST.map((entry) => [entry.name.slice(PREFIX.length), entry]));
const HOOKS = new Map<string, TokenHook>(TOKEN_HOOKS.map((hook) => [hook.name, hook]));

/** The override hook named `name` (without `--wzl-`), or `undefined` for a theme token. */
export const tokenHookFor = (name: string): TokenHook | undefined => HOOKS.get(name);

/**
 * What a hook reads as where nothing sets it, as the prefs hold it: its fallback, or nothing for one whose fallback is
 * no value to pin (`noPinDefault`) or is no single value (`varies`, whose reads fall back differently). Where this is
 * empty, an empty value is the hook left unset and anything typed is a pin.
 */
export const hookUnsetCss = (hook: TokenHook): string => (hook.noPinDefault || hook.varies ? '' : hook.value);

type DeclaredToken = { type?: string; description?: string; scope?: readonly string[] } | undefined;

/** Every definition a `{ by, … }` value holds, in record order. */
function branchesOf(varying: unknown): DeclaredToken[] {
  if (!isByAxis(varying)) return [varying as DeclaredToken];
  return Object.entries(varying).flatMap(([key, member]) => (key === 'by' ? [] : branchesOf(member)));
}

/** The type and description each token was first declared with, root theme first, and every axis any of its
 *  definitions asks its pref be scoped by. A pin's type is `unknown`. */
function declared(theme: Theme): Map<string, { type: string | undefined; description: string; scope: readonly string[] }> {
  const out = new Map<string, { type: string | undefined; description: string; scope: readonly string[] }>();
  for (const link of themeChain(theme)) {
    for (const [name, varying] of Object.entries(link.tokens)) {
      for (const token of branchesOf(varying)) {
        const had = out.get(name);
        out.set(name, {
          type: had?.type ?? (token?.type !== 'unknown' ? token?.type : undefined),
          description: had?.description || token?.description || '',
          scope: [...new Set([...(had?.scope ?? []), ...(token?.scope ?? [])])],
        });
      }
    }
  }
  return out;
}

/**
 * Every token `theme` resolves, then every override hook it leaves alone, each
 * with its CSS at every selection of the theme's axes. A hook reads as
 * {@link hookUnsetCss} at all of them.
 */
export function tokenTable(theme: Theme): TokenTable {
  const axes = themeAxes(theme);
  const resolved = enumerateAxisChoices(axes).map(
    (selection): [string, Record<string, string>] => [axisChoiceKey(axes, selection), { ...resolveOwnTokens(theme, selection) }],
  );
  const own = declared(theme);
  const names = new Set<string>();
  for (const [, tokens] of resolved) for (const name of Object.keys(tokens)) names.add(name.slice(PREFIX.length));

  const rows: TokenRow[] = [];
  for (const name of names) {
    const listed = MANIFEST.get(name);
    const hook = HOOKS.get(name);
    const said = own.get(name);
    const css: Record<string, string> = {};
    for (const [key, tokens] of resolved) {
      const value = getOwn(tokens, PREFIX + name);
      // A hook a `by` leaves out at some selection draws its fallback there.
      const drawn = value ?? (hook ? hookUnsetCss(hook) : undefined);
      if (drawn !== undefined) setOwn(css, key, drawn);
    }
    rows.push({
      name,
      type: said?.type ?? listed?.type ?? 'string',
      group: listed?.group ?? tokenGroupOf(name),
      description: said?.description || listed?.description || '',
      css,
      ...(said?.scope.length ? { scope: said.scope } : {}),
      ...(hook ? { hook } : {}),
    });
  }
  for (const [name, listed] of MANIFEST) {
    const hook = HOOKS.get(name);
    if (!hook || names.has(name)) continue;
    const css = Object.fromEntries(resolved.map(([key]) => [key, hookUnsetCss(hook)]));
    rows.push({ name, type: listed.type, group: listed.group, description: listed.description, css, hook });
  }
  return { axes, rows };
}

/** Every token each token of `theme` follows at some selection, directly or through another, by name. */
export function tokenTargets(theme: Theme): (name: string) => ReadonlySet<string> {
  const chain = themeChain(theme);
  const direct = new Map<string, Set<string>>();
  for (const selection of enumerateAxisChoices(themeAxes(theme))) {
    for (const [name, token] of Object.entries(tokensAt(chain, selection))) {
      const target = refTarget(token.value);
      if (target === null) continue;
      const held = direct.get(name);
      if (held) held.add(target);
      else direct.set(name, new Set([target]));
    }
  }
  return (name) => {
    // A set is walked as it grows, so what each target follows in turn is reached too.
    const reached = new Set(direct.get(name));
    for (const target of reached) for (const next of direct.get(target) ?? []) reached.add(next);
    return reached;
  };
}

/**
 * `row`'s CSS at `selection`. Where the theme resolves it at only some
 * selections, the rest read as the default selection's CSS, else the first.
 */
export function rowCssAt(row: Pick<TokenRow, 'css'>, axes: AxisDefs, selection: AxisChoice): string | undefined {
  return getOwn(row.css, axisChoiceKey(axes, selection)) ?? getOwn(row.css, axisChoiceKey(axes, {})) ?? Object.values(row.css)[0];
}

/**
 * `at(selection)` over every selection of `axes`, as a value split only by
 * the axes it differs along, the first axis outermost. `split` builds one
 * level from an axis and what each of its values holds.
 */
export function foldAxes(
  axes: AxisDefs,
  at: (selection: AxisChoice) => unknown,
  split: (axis: string, members: Record<string, unknown>) => unknown,
): unknown {
  const entries = Object.entries(axes);
  const walk = (i: number, selection: AxisChoice): unknown => {
    if (i === entries.length) return at(selection);
    const [axis, def] = entries[i]!;
    const members = Object.keys(def.values).map((value): [string, unknown] => [value, walk(i + 1, { ...selection, [axis]: value })]);
    const first = JSON.stringify(members[0]![1]);
    return members.every(([, member]) => JSON.stringify(member) === first) ? members[0]![1] : split(axis, Object.fromEntries(members));
  };
  return walk(0, {});
}

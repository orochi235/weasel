import { isPrefScope, PREF_ELSE, prefLeaves, type PrefEnum, type PrefGroup, type PrefLeaf, type PrefScope } from '@weasel-js/prefs';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { AxisChoice, Varying } from '../model/axes.ts';
import type { PinValue } from '../model/definition.ts';
import type { Theme } from '../model/theme.ts';
import { defineFollowable } from './followable.ts';
import { cssOfPref, prefOfCss } from './leaf.ts';
import { scopeByAxis, themeAxisOf, themeTokenOf } from './schema.ts';
import { foldAxes, hookUnsetCss, rowCssAt, tokenHookFor, tokenTable } from './tokens.ts';

/** What the bridge reads of a store over a {@link themePrefsSchema}: any `PrefsStore` is one. */
export interface ThemePrefsSource {
  schema: PrefGroup;
  get(path: string): unknown;
  scope(path: string): PrefScope | undefined;
  isSet(path: string): boolean;
}

/** The options of the selector at `path`: an axis's enum. */
type OptionsOf = (path: string) => readonly string[];

function optionsIn(schema: PrefGroup): OptionsOf {
  const leaves = prefLeaves(schema);
  return (path) => {
    const leaf = leaves.get(path);
    return leaf?.kind === 'enum' ? (leaf as PrefEnum).options.map((option) => option.value) : [];
  };
}

/**
 * What makes a leaf's value no pin, for an override hook. `empty`: the hook is shown empty where unset (its fallback
 * is no value to pin, or `varies` along its reads), so only an empty value is unset. Otherwise `fallback`, the hook's
 * one fallback in the leaf's own form, is no pin where the base theme also leaves the hook at it (`auto`, the leaf's
 * `auto.value`, says where), since kit CSS resolves that fallback per element and a pin would freeze it where the
 * theme is applied. Where the base pins the hook to something else, the fallback typed is a pin, or the base's stays.
 */
interface HookUnset {
  readonly empty: boolean;
  readonly fallback: unknown;
  readonly auto: unknown;
}

function hookUnsetOf(leaf: PrefLeaf, name: string): HookUnset | undefined {
  const hook = tokenHookFor(name);
  if (!hook) return undefined;
  const css = hookUnsetCss(hook);
  return { empty: css === '', fallback: prefOfCss(leaf, css) ?? css, auto: leaf.auto?.value };
}

/** Whether `value`, a leaf value or a split of them, is `want` at every selection agreeing with `at`, by selector path. */
function isEverywhere(value: unknown, at: Readonly<Record<string, string>>, want: unknown): boolean {
  if (!isPrefScope(value)) return value === want;
  const fixed = getOwn(at, value.$by);
  const members = fixed !== undefined && Object.hasOwn(value.$in, fixed)
    ? [getOwn(value.$in, fixed)]
    : [...Object.values(value.$in), ...(Object.hasOwn(value, PREF_ELSE) ? [value[PREF_ELSE]] : [])];
  return members.every((member) => isEverywhere(member, at, want));
}

/**
 * `held` in theme's `{ by, … }` form, each option without a value of its own given the scope's shared one, and an
 * option whose own value is no pin given none. `at` is the selection, by selector path, `held` applies at. An empty
 * value is no pin, and nor is a split left with no member.
 */
function pinOf(leaf: PrefLeaf, held: unknown, options: OptionsOf, unset: HookUnset | undefined, at: Readonly<Record<string, string>>): Varying<PinValue> | undefined {
  if (!isPrefScope(held)) {
    const css = cssOfPref(leaf, held);
    if (css === '') return undefined;
    if (unset === undefined || unset.empty) return css;
    const own = prefOfCss(leaf, css) ?? css;
    return own === unset.fallback && isEverywhere(unset.auto, at, unset.fallback) ? undefined : css;
  }
  const out: Record<string, unknown> = {};
  const put = (value: string, member: unknown): void => {
    const pin = pinOf(leaf, member, options, unset, { ...at, [held.$by]: value });
    if (pin !== undefined) setOwn(out, value, pin);
    else Reflect.deleteProperty(out, value);
  };
  const shared = Object.hasOwn(held, PREF_ELSE);
  for (const value of shared ? options(held.$by) : []) put(value, held[PREF_ELSE]);
  for (const [value, member] of Object.entries(held.$in)) put(value, member);
  return Object.keys(out).length === 0 ? undefined : ({ by: themeAxisOf(held.$by) ?? held.$by, ...out } as Varying<PinValue>);
}

/** The value of each axis as the store has it set: the selection to resolve or apply its theme at. */
export function themePrefsSelection(store: ThemePrefsSource): AxisChoice {
  const out: Record<string, string> = {};
  for (const path of prefLeaves(store.schema).keys()) {
    const axis = themeAxisOf(path);
    if (axis !== undefined) setOwn(out, axis, store.get(path) as string);
  }
  return out;
}

/**
 * Every token leaf the store has a value of its own for, as `pins` for a
 * `ThemeDefinition`: a split value in theme's `{ by, … }` form, a color as
 * hex, a number in its unit, and a string as it is held. A leaf following its
 * default is no pin, so the token keeps its rule in the theme the pins go
 * over: an alias left alone still follows a primitive that was pinned. Nor
 * is an override hook left unset: empty, for one shown empty where unset, or
 * else held at its own fallback where the base theme leaves it there too.
 */
export function themePrefsPins(store: ThemePrefsSource): Record<string, Varying<PinValue>> {
  const out: Record<string, Varying<PinValue>> = {};
  const options = optionsIn(store.schema);
  for (const [path, leaf] of prefLeaves(store.schema)) {
    if (themeAxisOf(path) !== undefined || !store.isSet(path)) continue;
    const name = themeTokenOf(path);
    const pin = pinOf(leaf, store.scope(path) ?? store.get(path), options, hookUnsetOf(leaf, name), {});
    if (pin !== undefined) setOwn(out, name, pin);
  }
  return out;
}

/**
 * `base` with the store's pins over it. `name` defaults to `base`'s with `-prefs` after it. A pin whose reference
 * cannot be followed over `base`, to a token not defined at a selection or around a cycle the pins make, is left
 * out at the selections where it fails, and reported once in development: a form mid-edit still renders, and the
 * rest of the theme reads as if that pin were not there. {@link themePrefsPins} still reports it.
 */
export function themeFromPrefs(store: ThemePrefsSource, base: Theme, name = `${base.name}-prefs`): Theme {
  return defineFollowable(name, base, themePrefsPins(store));
}

/** Whether `held`, a leaf's stored value, gives it one at `now`: a split names `now`'s option or has a shared member. */
function holdsAt(held: unknown, now: AxisChoice): boolean {
  if (!isPrefScope(held)) return true;
  const axis = themeAxisOf(held.$by);
  const option = axis === undefined ? undefined : getOwn(now, axis);
  if (option !== undefined && Object.hasOwn(held.$in, option)) return holdsAt(getOwn(held.$in, option), now);
  return Object.hasOwn(held, PREF_ELSE) && holdsAt(held[PREF_ELSE], now);
}

/** What {@link themePrefsValues} reads beside the pins. */
export interface ThemePrefsValuesSource extends ThemePrefsSource {
  values(): Record<string, unknown>;
  scopes(): ReadonlyMap<string, PrefScope>;
}

/**
 * The store's values and scopes as a form shows them, with every leaf that
 * follows its default read from the pinned theme, where the store reads it
 * from `base`. They differ for an alias of a token that was pinned: `accent`
 * after `accent-base` is set. A split leaf with no member at the store's
 * selection reads its value there from the pinned theme too, keeping the
 * scope it holds. Shaped as `store.values()` and `store.scopes()`.
 */
export function themePrefsValues(
  store: ThemePrefsValuesSource,
  base: Theme,
): { values: Record<string, unknown>; scopes: ReadonlyMap<string, PrefScope> } {
  const { axes, rows } = tokenTable(themeFromPrefs(store, base));
  const byName = new Map(rows.map((row) => [row.name, row]));
  const now = themePrefsSelection(store);
  const values: Record<string, unknown> = { ...store.values() };
  const scopes = new Map(store.scopes());
  const copied = new Set<string>();
  for (const [path, leaf] of prefLeaves(store.schema)) {
    if (themeAxisOf(path) !== undefined) continue;
    const set = store.isSet(path);
    if (set && holdsAt(store.scope(path), now)) continue;
    const row = byName.get(themeTokenOf(path));
    if (!row || Object.values(row.css).some((text) => prefOfCss(leaf, text) === undefined)) continue;
    if (!set) {
      const held = foldAxes(axes, (selection) => prefOfCss(leaf, rowCssAt(row, axes, selection)), scopeByAxis);
      if (isPrefScope(held)) scopes.set(path, held);
      else scopes.delete(path);
    }
    const value = prefOfCss(leaf, rowCssAt(row, axes, now));
    const dot = path.indexOf('.');
    if (dot < 0) {
      setOwn(values, path, value);
      continue;
    }
    const group = path.slice(0, dot);
    if (!copied.has(group)) {
      copied.add(group);
      setOwn(values, group, { ...(getOwn(values, group) as Record<string, unknown>) });
    }
    setOwn(getOwn(values, group) as Record<string, unknown>, path.slice(dot + 1), value);
  }
  return { values, scopes };
}

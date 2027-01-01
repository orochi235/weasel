import { useCallback, useId, useMemo, useState } from 'react';
import type { PrefsFormScope } from '@weasel-js/prefs/react';
import {
  isPrefScope,
  PREF_ELSE,
  prefLeafLacks,
  prefLeafAt,
  prefScopeOptionValue,
  prefScopeValue,
  prefStoredSelectors,
  prefValueAt,
  prefOverrideOptions,
  prefOverridesOf,
  prefScopesOf,
  type PrefChainOf,
  type PrefEnum,
  type PrefGroup,
  type PrefLeaf,
  type PrefScope,
  type PrefSection,
  type PrefSelection,
  type PrefOverrides,
  type PrefOverridesLookup,
} from '@weasel-js/prefs';

/** What a form is given to draw and edit the values its leaves hold split. */
export interface PrefSplitProps {
  /** What each split leaf holds, by the path its value is stored at: `store.scopes()`. A pref with `scopes`
   *  and is named here draws a marker for the option each of its selectors is set to, and opens to a control
   *  for every option. `values` still holds the one value such a pref reads as. */
  scopes?: ReadonlyMap<string, PrefScope>;
  /** An edit of one value of a scoped pref: the one `at` names, an option for each selector the value is
   *  split by. Without it a split row does not open. An edit of the row itself goes to `onChange`. */
  onChangeAt?: (path: string, value: unknown, at: PrefSelection) => void;
  /** The options each option of a selector follows: `store.chainOf`. A row for one with no value of its own shows what
   *  it follows. Without it, each shows the shared value. */
  chainOf?: PrefChainOf;
  /** What the one row standing for the options a pref's overrides leave out, and that follow none they name, is
   *  called. Default `Others`. */
  othersLabel?: string;
  /** Paths of the split rows open to their values before the reader opens or shuts one. Which are open is the
   *  form's own state from then on. Default: none. */
  defaultSplitOpen?: readonly string[];
}

/** What a form's rows read to draw split values: the form's props, its schema's selectors, and which rows are open. */
export interface SplitCtx extends Omit<PrefSplitProps, 'defaultSplitOpen'> {
  /** The option of the selector the whole form is on, whose rows are then split by the others alone. */
  on?: SplitOn;
  /** What each selector is set to. */
  current: unknown;
  /** The leaf a `scopes` entry names. `aliased` asks the schema the form's aliases point into. */
  selectorAt: (path: string, aliased: boolean) => PrefLeaf | undefined;
  /** The paths of the rows open to their values. */
  opened: ReadonlySet<string>;
  setOpen: (path: string, open: boolean) => void;
  /** The `id` of the element the row at `path` opens to, unique to this form. */
  bodyId: (path: string) => string;
}

/** One selector and the option of it a form is on, `PREF_ELSE` for the shared value. */
export interface SplitOn {
  selector: string;
  option: string;
  /** Whether the form can edit the value a leaf has at an option of the other selectors. Left out, it can edit each. */
  canEditAt?: PrefsFormScope['canEditAt'];
}

/** One selector a pref's value is split by. */
export interface SplitLevel {
  /** The selector's path. */
  by: string;
  /** The selector pref's name. */
  name: string;
  /** A row each: the options with a value of their own, one for each group the pref's overrides name, standing for the
   *  options that follow it, then, where the overrides leave some out, one labeled `othersLabel` standing for all of
   *  those, which share one value. */
  options: ReadonlyArray<{ value: string; label: string }>;
  /** The label of the option the selector is set to. */
  current: string;
}

/** How one pref's value is split, and how it may yet be. */
export interface SplitShape {
  /** The selectors the value is split by, outermost first. */
  levels: SplitLevel[];
  scope: PrefScope | undefined;
}

/** One value of a split value: the option chosen at each level, and what the scope holds there. */
export interface SplitMember {
  at: PrefSelection;
  /** The label of the option at each level, outermost first. */
  labels: string[];
  value: unknown;
}

/**
 * The form's split state, for its rows. Undefined for a form given nothing to split with, whose rows then draw
 * as they always did.
 */
export function useSplitRows(
  props: PrefSplitProps, schema: PrefGroup, over: PrefGroup | PrefSection | undefined, current: unknown, on?: SplitOn,
): SplitCtx | undefined {
  const { scopes, onChangeAt, chainOf, othersLabel } = props;
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(props.defaultSplitOpen));
  const formId = useId();
  const { selector, option, canEditAt } = on ?? {};
  const setOpen = useCallback((path: string, open: boolean) => {
    setOpened((was) => {
      if (was.has(path) === open) return was;
      const next = new Set(was);
      if (open) next.add(path);
      else next.delete(path);
      return next;
    });
  }, []);
  return useMemo(() => {
    if (scopes === undefined) return undefined;
    const selectorAt = (path: string, aliased: boolean): PrefLeaf | undefined =>
      prefLeafAt(aliased ? (over ?? schema) : schema, path) ??
      (over === undefined ? undefined : prefLeafAt(aliased ? schema : over, path));
    const bodyId = (path: string): string => `${formId}split-${path}`;
    return { scopes, onChangeAt, chainOf, othersLabel, current, ...(selector === undefined ? {} : { on: { selector, option: option!, canEditAt } }), selectorAt, opened, setOpen, bodyId };
  }, [scopes, onChangeAt, chainOf, othersLabel, current, selector, option, canEditAt, schema, over, opened, setOpen, formId]);
}

/**
 * How `pref`'s value is split, read from the scope it holds and the selectors its `scopes` names. `selectorAt`
 * finds a selector's leaf, and `values` says what each is set to. Null for a pref that names no usable selector. `on` is
 * the selector the form is on an option of: it is no level, and the value is split as it is at that option.
 */
export function splitShape(
  pref: PrefLeaf,
  scope: PrefScope | undefined,
  selectorAt: (path: string) => PrefLeaf | undefined,
  values: unknown,
  othersLabel = 'Others',
  chainOf?: PrefChainOf,
  on?: SplitOn,
): SplitShape | null {
  const axes = prefScopesOf(pref).map((scope) => scope.selector).filter((selector) => selector !== on?.selector);
  if (!axes.length) return null;
  const by = prefStoredSelectors(on ? scopeOn(scope, on, (selector) => prefOverridesOf(pref, selector), chainOf) : scope);
  const levels: SplitLevel[] = [];
  for (const path of axes) {
    const leaf = selectorAt(path);
    if (leaf?.kind !== 'enum' || prefLeafLacks(leaf) !== undefined) continue;
    const selector = leaf as PrefEnum;
    if (!by.has(path)) continue;
    const set = prefValueAt(values, path);
    const value = typeof set === 'string' ? set : selector.default;
    const all = selector.options.map((option) => ({ value: option.value, label: option.label }));
    const overrides = prefOverridesOf(pref, path);
    const list = overrides && prefOverrideOptions(overrides);
    levels.push({ by: path, name: selector.name, options: list ? listedRows(selector, list, othersLabel, (option) => chainOf?.(path, option) ?? [option]) : all, current: all.find((o) => o.value === value)?.label ?? String(value) });
  }
  return levels.length === 0 ? null : { levels, scope };
}

/** `stored` as it is split at the option `on` names: each scope of that selector gives way to what the option reads there. */
export function scopeOn(stored: unknown, on: SplitOn, overridesOf?: PrefOverridesLookup, chainOf?: PrefChainOf): unknown {
  if (!isPrefScope(stored)) return stored;
  if (stored.$by === on.selector) return scopeOn(prefScopeOptionValue(stored, on.option, undefined, overridesOf, chainOf), on, overridesOf, chainOf);
  const inside = (value: unknown): unknown => scopeOn(value, on, overridesOf, chainOf);
  return {
    ...stored,
    $in: Object.fromEntries(Object.entries(stored.$in).map(([option, value]) => [option, inside(value)])),
    ...(Object.hasOwn(stored, PREF_ELSE) ? { [PREF_ELSE]: inside(stored[PREF_ELSE]) } : {}),
  };
}

/** The rows of a closed list: each option it names, each group it names, read and written at the first option that follows
 *  it, and the rest as one, `othersLabel`, at its own first. */
function listedRows({ options, groups = [] }: PrefEnum, list: readonly string[], othersLabel: string, chainFrom: (option: string) => readonly string[]): SplitLevel['options'] {
  const rows: { value: string; label: string }[] = [];
  const drawn = new Set<string>();
  let shared: { value: string; label: string } | undefined;
  for (const { value, label } of options) {
    const nearest = chainFrom(value).find((id) => list.includes(id));
    if (nearest === undefined) shared ??= { value, label: othersLabel };
    else if (nearest === value) rows.push({ value, label });
    else if (!drawn.has(nearest) && !options.some((option) => option.value === nearest)) {
      drawn.add(nearest);
      rows.push({ value, label: groups.find((group) => group.value === nearest)?.label ?? nearest });
    }
  }
  return shared ? [...rows, shared] : rows;
}

/** What a split row is called: the pref's name and the selectors its value is split by. */
export function splitName(name: string, levels: readonly SplitLevel[]): string {
  return `${name} by ${levels.map((level) => level.name).join(' and ')}`;
}

/**
 * The value under one option of `level`, further in from `outer`; an option the scope holds nothing for reads as
 * `absent`. `overridesOf` gives the pref's override lists, and `chainOf` the options one with no value of its own follows.
 * It is read at the option the form is `on`, which `at` leaves out: the form adds it to what it writes.
 */
export function splitMember(
  scope: PrefScope, outer: SplitMember | undefined, level: SplitLevel, option: { value: string; label: string }, absent: unknown,
  overridesOf?: (selector: string) => PrefOverrides | undefined, chainOf?: PrefChainOf, on?: SplitOn,
): SplitMember {
  const at = { ...outer?.at, [level.by]: option.value };
  return { at, labels: [...(outer?.labels ?? []), option.label], value: prefScopeValue(scope, on ? { ...at, [on.selector]: on.option } : at, absent, overridesOf, chainOf) };
}

// The rows of a form bound to one scope: whether each leaf holds its own value
// at the option, and where it comes from. Pure.

import { getOwn } from '@weasel-js/registry';
import { isPrefScope, type PrefGroup, type PrefSelection, PREF_ELSE, prefOverrideOptions, prefOverridesOf } from '@weasel-js/prefs-schema';
import { prefScopeSupplier } from '@weasel-js/prefs-schema/internal';
import { type FormLeaf, formLeaves, optionLabel, type PrefScopeHeld, suppliedHere } from './formLeaf';
import { type FormPlaces, formPlaces } from './formPlace';
import type { PrefsStore } from './store';

export type { PrefScopeHeld };

/** Which scope a form reads and writes, and what it calls the options. */
export interface PrefsScopeOptions {
  /** The selector, by its path, whose options are the scopes. */
  selector: string;
  /** The option the form is on. Left out, the shared value. */
  option?: string;
  /** What the form calls an option, or `undefined` for one it leaves out of `differ`. Default: the label of an enum's option
   *  or group, else the id. It may be written inline: it is asked again at each render, of the options the rows name and of
   *  the form's own, and the form changes only where an answer has. */
  label?: (id: string) => string | undefined;
  /** What the form calls the shared value. Default `'All'`. */
  sharedLabel?: string;
}

/** One option of a selector, and what a leaf reads there. */
export interface PrefScopeValue {
  option: string;
  value: unknown;
}

/** Where one leaf's value comes from, in a form bound to one scope. */
export interface PrefScopeRow {
  /** Whether the option has its own value here, stored or given by the schema, or holds one for some option of a selector
   *  inside it. True too for the shared value of a leaf that the form's layer, of several, itself marks auto. */
  own: boolean;
  /** The option supplying the value, or `PREF_ELSE` for the shared one. */
  from: string;
  /** What the form reads after a reset, the option that supplies it, and whether the schema gives that option it. Absent
   *  where a reset would change nothing, or is not offered since the row is `held`. */
  afterReset?: { value: unknown; from: string; proposed: boolean };
  /** The options below that hold a value of their own, and what each reads, less those `label` leaves out. */
  differ: readonly PrefScopeValue[];
  /** Why an edit could not stay in the scope: `onChange` writes nothing to such a row. The values it is split into have
   *  answers of their own, in `PrefsFormScope.canEditAt`. */
  held?: PrefScopeHeld;
}

/** What a form bound to one scope is told of it. */
export interface PrefsFormScope {
  selector: string;
  /** The option the form is on; `undefined` for the shared value. */
  option: string | undefined;
  /** A row for each leaf the selector splits, and for no other. */
  rows: ReadonlyMap<string, PrefScopeRow>;
  /** What to call an option, and `PREF_ELSE`: `undefined` for one the app leaves out. A row's `from` may still name it, and is
   *  then shown by its id. */
  label: (id: string) => string | undefined;
  /** Whether the form can edit the value the leaf at `path` has under the options `at` names of its other selectors, as a
   *  split row opens to one for each: whether an edit there is read back, and changes what no option reads that doesn't
   *  follow the form's. `onChangeAt` does nothing where it can't. A row held by a selector may still have values that can be
   *  edited; one held for any other reason, or by its layer, has none. Another function once an answer may differ. */
  canEditAt: (path: string, at: PrefSelection) => boolean;
}

/** The scope rows of what a form reads, each `differ` whole. */
export function scopeRowsOf(store: PrefsStore<PrefGroup>, places: FormPlaces, leaves: ReadonlyMap<string, FormLeaf>): ReadonlyMap<string, PrefScopeRow> {
  const { selector, asked } = places;
  const rows = new Map<string, PrefScopeRow>();
  for (const [path, { place, origin, from, isAtReset, afterReset: then, held }] of leaves) {
    if (selector === undefined || !place.split) continue;
    const isHere = from === asked && (origin.from === 'proposed' || ((!places.layered || origin.from === 'value') && suppliedHere(store, places, path, origin)));
    const afterReset = then && { value: then.value, from: getOwn(then.origin.at, selector) ?? PREF_ELSE, proposed: then.origin.from === 'proposed' };
    const differ = store.overrides(path as never, selector, place.read)
      .map((option): PrefScopeValue => ({ option, value: store.get(path as never, { ...place.read, at: { ...place.read.at, [selector]: option } }) }));
    rows.set(path, {
      own: isHere || !isAtReset, from, ...(afterReset ? { afterReset } : {}),
      differ, ...(held ? { held } : {}),
    });
  }
  return rows;
}

/** `rows` without the options `isHidden` says a form leaves out; `rows` itself where it names none. */
export function withoutHidden(rows: ReadonlyMap<string, PrefScopeRow>, isHidden: (id: string) => boolean): ReadonlyMap<string, PrefScopeRow> {
  if (![...rows.values()].some(({ differ }) => differ.some(({ option }) => isHidden(option)))) return rows;
  return new Map([...rows].map(([path, row]) => [path, { ...row, differ: row.differ.filter(({ option }) => !isHidden(option)) }]));
}

/** What `options` calls `id`, an option of its selector or `PREF_ELSE`. */
export function scopeLabel(places: Pick<FormPlaces, 'leaves'>, { selector, label, sharedLabel = 'All' }: PrefsScopeOptions, id: string): string | undefined {
  if (id === PREF_ELSE) return sharedLabel;
  return label ? label(id) : optionLabel(places, selector, id);
}

/** Every option `rows` name. */
export const optionsNamed = (rows: ReadonlyMap<string, PrefScopeRow>): ReadonlySet<string> =>
  new Set([...rows.values()].flatMap(({ from, differ, afterReset }) => [from, ...differ.map(({ option }) => option), ...(afterReset ? [afterReset.from] : [])]));

/** The rows of a form over `store` bound to one scope, and in a store of several layers to one of those: `layer`, by default
 *  the one a plain write goes to. */
export function prefScopeRows<S extends PrefGroup>(store: PrefsStore<S>, options: PrefsScopeOptions & { layer?: string }): ReadonlyMap<string, PrefScopeRow> {
  const over = store as unknown as PrefsStore<PrefGroup>;
  const places = formPlaces(over, options);
  const rows = scopeRowsOf(over, places, formLeaves(over, places));
  return withoutHidden(rows, (id) => scopeLabel(places, options, id) === undefined);
}

/** How many prefs hold a value of their own at each option of `options`' selector, `PREF_ELSE` for the shared value, in the
 *  layer `prefScopeRows` reads. A count includes a preference held under any outer option, even when its current row does
 *  not show that value. An option that holds none is left out. */
export function prefScopeCounts<S extends PrefGroup>(store: PrefsStore<S>, options: Omit<PrefsScopeOptions, 'option'> & { layer?: string }): ReadonlyMap<string, number> {
  const over = store as unknown as PrefsStore<PrefGroup>;
  const places = formPlaces(over, options);
  const { selector } = options;
  const counts = new Map<string, number>();
  for (const [path, leaf] of places.leaves) {
    const place = places.placeOf(path, leaf);
    if (!place.split || over.isAuto(path as never, place.read)) continue;
    const found = new Set<string>();
    const lists = (by: string) => prefOverridesOf(leaf, by);
    const visit = (held: unknown, at: PrefSelection): void => {
      if (isPrefScope(held) && held.$by !== selector) {
        const { $by, $in } = held;
        const list = lists($by);
        const proposed = list && !Array.isArray(list) ? prefOverrideOptions(list) : [];
        for (const option of new Set([...Object.keys($in), ...proposed, PREF_ELSE])) {
          const member = prefScopeSupplier(held, option, lists, over.chainOf).value;
          visit(member, { ...at, [$by]: option });
        }
        return;
      }
      const read = { ...place.read, at };
      for (const option of over.overrides(path as never, selector, read)) found.add(option);
      if (found.has(PREF_ELSE)) return;
      const origin = over.origin(path as never, read);
      const isHere = getOwn(origin.at, selector) === PREF_ELSE && (origin.from === 'proposed' || suppliedHere(over, places, path, origin));
      if (isHere || !over.isAtReset(path, { ...place.reset, at: { ...place.reset?.at, ...at } })) found.add(PREF_ELSE);
    };
    visit(over.scope(path as never, place.read), place.read.at!);
    for (const option of found) {
      if (scopeLabel(places, options, option) !== undefined) counts.set(option, (counts.get(option) ?? 0) + 1);
    }
  }
  return counts;
}

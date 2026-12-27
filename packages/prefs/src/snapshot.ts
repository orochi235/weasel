// What a store reads at one moment: every leaf's stored value repaired, and
// the value each resolves to under the selectors' own values. Rebuilt when a
// record changes, reusing what it read from the records that did not.

import { getOwn } from '@weasel-js/registry';
import type { OwnedRecordCache } from '@weasel-js/storage';
import { blendPref, type PrefBlend } from './blend';
import { assignPrefValueAt, setOwnPrefValue, mapScopeValues, prefStoredDefault, selectionWeights, weighScope } from '@weasel-js/prefs-schema/internal';
import { prefScopedDefault, isPrefScope, type PrefScope, type PrefSelection, type PrefWeights, type PrefValidator, repairPrefValue, type PrefLeaf } from '@weasel-js/prefs-schema';
import { leafRecordOf, readableScope, repairMember } from './leafRecord';
import { prefStartsAuto } from './autoReset';
import { repairedOverridesOf, selectorsReadBy } from './repairedOverrides';
import { optionsOf, readSelectorsOf, type SelectorSource } from './selectors';

export interface Snapshot {
  /** Each leaf's value as read: a split one folded under `selection`. */
  byPath: Map<string, unknown>;
  /** Each leaf's stored value, repaired: a scope where it is split. */
  held: Map<string, unknown>;
  /** What each split leaf holds, by its path. */
  scopes: ReadonlyMap<string, PrefScope>;
  /** The option each selector is set to. */
  selection: PrefSelection;
  /** The leaves split by each selector, by the selector's path. */
  splitUnder: Map<string, string[]>;
  tree: Record<string, unknown>;
  unset: ReadonlySet<string>;
  /** The leaves now auto, unpinned. */
  auto: ReadonlySet<string>;
}

/** What a store reads its snapshots from. */
export interface SnapshotSource extends SelectorSource {
  leaves: ReadonlyMap<string, PrefLeaf>;
  cache: OwnedRecordCache;
  validators?: Readonly<Record<string, PrefValidator>>;
  blends?: Readonly<Record<string, PrefBlend>>;
}

/**
 * What `stored` reads as for `leaf`: a scope with each value repaired, else
 * the value repaired. A scope by any selector of the schema reads, not only
 * one the pref declares, so a value stored before its scopes changed reads as
 * it did until its first write rebuilds it. A scope split by a selector the
 * schema lacks, or by one twice, reads as `unreadable`.
 */
export function readStored(
  source: Pick<SnapshotSource, 'selectors' | 'readSelectors' | 'admitted' | 'validators'>,
  leaf: PrefLeaf,
  stored: unknown,
  unreadable: () => unknown = () => prefStoredDefault(leaf),
): unknown {
  if (!isPrefScope(stored)) return repairPrefValue(leaf, stored, source.validators);
  const read = readableScope(source, leaf, stored);
  return read === undefined ? unreadable() : mapScopeValues(read, (member) => repairMember(leaf, member, source.validators));
}

/** `held` folded under `weights`: itself where it is not split. A tie goes to the option its selector lists first. */
export function resolveHeld(source: Partial<Pick<SnapshotSource, 'blends' | 'selectors' | 'readSelectors' | 'admitted' | 'validators'>>, leaf: PrefLeaf, held: unknown, weights: PrefWeights): unknown {
  if (!isPrefScope(held)) return held;
  const selectors = source.selectors ? { ...source, selectors: source.selectors } : undefined;
  const order = selectors && ((path: string) => optionsOf(selectors, path));
  return blendPref(leaf, weighScope(held, weights, prefStoredDefault(leaf), repairedOverridesOf(leaf, source.validators), order), source.blends);
}

/** What the leaf at `path`, holding `held`, reads under `selection`. A selector reads the option `selection` settled
 *  on, never folded again, so that what it reads and what it splits agree where selectors split each other. */
export function valueUnder(source: SnapshotSource, path: string, leaf: PrefLeaf, held: unknown, selection: PrefSelection, weights: PrefWeights): unknown {
  return readSelectorsOf(source).has(path) ? getOwn(selection, path) : resolveHeld(source, leaf, held, weights);
}

/** What a pinned leaf holding nothing holds: its split default, repaired, where it has one; else what it stores at its default. */
function pinnedUnsetHeld(source: Pick<SnapshotSource, 'selectors' | 'readSelectors' | 'admitted' | 'validators'>, leaf: PrefLeaf): unknown {
  const scope = prefScopedDefault(leaf);
  return scope === undefined ? prefStoredDefault(leaf) : readStored(source, leaf, scope);
}

/** What an auto leaf holds: its `auto.value`, repaired. A store computes nothing else, so else `undefined`. */
export function autoHeldOf(source: Pick<SnapshotSource, 'selectors' | 'readSelectors' | 'admitted' | 'validators'>, leaf: PrefLeaf): unknown {
  const declared = leaf.auto?.value;
  return declared === undefined ? undefined : readStored(source, leaf, declared, () => undefined);
}

/** What a leaf with nothing stored holds: auto where its schema starts it so, else pinned. */
export function unsetHeldOf(source: Pick<SnapshotSource, 'selectors' | 'readSelectors' | 'admitted' | 'validators'>, leaf: PrefLeaf): unknown {
  return prefStartsAuto(leaf) ? autoHeldOf(source, leaf) : pinnedUnsetHeld(source, leaf);
}

/** The record of each leaf that has one. */
type LeafRecords = ReadonlyMap<string, unknown>;

const sameRecords = (a: LeafRecords, b: LeafRecords): boolean =>
  a.size === b.size && [...a].every(([path, record]) => b.has(path) && Object.is(b.get(path), record));

/** The store's snapshots. */
export interface Snapshots {
  /** The records as they are now: the same snapshot until a leaf's record changes, whether or not the store has heard
   *  of the change yet. */
  current(): Snapshot;
  /** `current`, with the snapshot this last answered, or the first read since where it has answered none. */
  advance(): { before: Snapshot; now: Snapshot };
}

export function createSnapshots(source: SnapshotSource): Snapshots {
  const { leaves, cache } = source;
  let snapshot: Snapshot | null = null;
  let announced: Snapshot | null = null;
  let revision = -1;
  let records: LeafRecords = new Map();
  const unsetScopes = new Map<string, unknown>();
  const unsetHeld = (path: string, leaf: PrefLeaf): unknown => {
    if (!unsetScopes.has(path)) unsetScopes.set(path, pinnedUnsetHeld(source, leaf));
    return unsetScopes.get(path);
  };
  const autoValues = new Map<string, unknown>();
  const autoHeld = (path: string, leaf: PrefLeaf): unknown => {
    if (!autoValues.has(path)) autoValues.set(path, autoHeldOf(source, leaf));
    return autoValues.get(path);
  };

  /** The snapshot of `next`, keeping what `last`, the snapshot of `previous`, read from the records still the same. */
  const build = (next: LeafRecords, previous: LeafRecords, last: Snapshot | null): Snapshot => {
    const held = new Map<string, unknown>();
    const unset = new Set<string>();
    const auto = new Set<string>();
    for (const [path, leaf] of leaves) {
      if (last && previous.get(path) === next.get(path)) {
        held.set(path, last.held.get(path));
        if (last.unset.has(path)) unset.add(path);
        if (last.auto.has(path)) auto.add(path);
        continue;
      }
      const stored = leafRecordOf(source, leaf, next.get(path));
      if (stored.is === 'unset') unset.add(path);
      if (stored.is === 'auto' || (stored.is === 'unset' && prefStartsAuto(leaf))) {
        held.set(path, autoHeld(path, leaf));
        auto.add(path);
        continue;
      }
      if (stored.is === 'value') held.set(path, readStored(source, leaf, stored.value));
      else held.set(path, stored.is === 'empty' ? undefined : unsetHeld(path, leaf));
    }

    const selection = resolveSelection(source, held);
    const weights = selectionWeights(selection);
    const byPath = new Map<string, unknown>();
    const splitUnder = new Map<string, string[]>();
    const scopes = new Map<string, PrefScope>();
    const tree: Record<string, unknown> = {};
    for (const [path, leaf] of leaves) {
      const value = held.get(path);
      if (isPrefScope(value)) scopes.set(path, value);
      for (const selector of selectorsReadBy(value, repairedOverridesOf(leaf, source.validators))) splitUnder.set(selector, [...(splitUnder.get(selector) ?? []), path]);
      const read = valueUnder(source, path, leaf, value, selection, weights);
      byPath.set(path, read);
      assignPrefValueAt(tree, path, read);
    }
    return { byPath, held, scopes, selection, splitUnder, tree, unset, auto };
  };

  const current = (): Snapshot => {
    if (snapshot && revision === cache.revision) return snapshot;
    revision = cache.revision;
    const next = new Map([...leaves.keys()].filter((path) => cache.has(path)).map((path) => [path, cache.get(path)]));
    if (!snapshot || !sameRecords(next, records)) {
      snapshot = build(next, records, snapshot);
      announced ??= snapshot;
    }
    records = next;
    return snapshot;
  };
  return {
    current,
    advance: () => {
      const now = current();
      const before = announced ?? now;
      announced = now;
      return { before, now };
    },
  };
}

/** The option each selector reads: the one `at` names, else what it holds, a legacy scoped one folded under `weights`
 *  and its dependencies' options, resolved first. A selector `weights` names settles what is split by it whatever
 *  option it reads, so nothing waits for it. */
export function resolveSelection(source: SnapshotSource, held: ReadonlyMap<string, unknown>, at: PrefSelection = {}, weights: PrefWeights = {}): PrefSelection {
  const selectors = readSelectorsOf(source);
  const selection: Record<string, string> = { ...selectionAt(selectors, {}, at, source.admitted) };
  const visiting = new Set<string>();
  // A selector holding no option, as an enum defaulting to `undefined` does, selects none: its scopes read their shared value.
  const select = (path: string, option: unknown): void => {
    if (typeof option === 'string') setOwnPrefValue(selection, path, option);
  };
  const resolve = (path: string): void => {
    if (Object.hasOwn(selection, path)) return;
    const leaf = source.leaves.get(path);
    const options = selectors.get(path);
    if (!leaf || !options) return;
    const value = held.get(path);
    if (!isPrefScope(value)) {
      select(path, value);
      return;
    }
    if (visiting.has(path)) {
      select(path, leaf.default);
      return;
    }
    visiting.add(path);
    for (const dependency of selectorsReadBy(value, repairedOverridesOf(leaf, source.validators))) if (getOwn(weights, dependency) === undefined) resolve(dependency);
    const read = resolveHeld(source, leaf, value, weightsUnder(selectors, selection, weights, source.admitted));
    if (!Object.hasOwn(selection, path)) select(path, options.includes(read as string) ? read : leaf.default);
    visiting.delete(path);
  };
  for (const path of selectors.keys()) resolve(path);
  return selection;
}

/**
 * The weights a read is made under: `given` for each selector it names, the
 * options in the selector's own order, and all of every other selector's on
 * the option `selection` has it at. An admitted selector neither names reads its
 * shared member.
 */
export function weightsUnder(
  selectors: ReadonlyMap<string, readonly string[]>,
  selection: PrefSelection,
  given: PrefWeights,
  admitted: ReadonlySet<string> = new Set(),
): PrefWeights {
  const out: Record<string, Record<string, number>> = {};
  for (const [path, options] of selectors) {
    const own = getOwn(given, path);
    const option = getOwn(selection, path);
    // A selector with no option selected is left out, so its scopes read their shared value.
    if (own) setOwnPrefValue(out, path, Object.fromEntries(options.filter((o) => (getOwn(own, o) ?? 0) > 0).map((o) => [o, getOwn(own, o)!])));
    else if (option !== undefined) setOwnPrefValue(out, path, { [option]: 1 });
  }
  for (const path of admitted) {
    if (Object.hasOwn(given, path)) setOwnPrefValue(out, path, { ...given[path] });
    else {
      const option = getOwn(selection, path);
      if (option !== undefined) setOwnPrefValue(out, path, { [option]: 1 });
    }
  }
  return out;
}

/** `selection` with each selector `at` names set to the option it gives, where that is one of the selector's; any option of an admitted one. */
export function selectionAt(
  selectors: ReadonlyMap<string, readonly string[]>,
  selection: PrefSelection,
  at: PrefSelection,
  admitted: ReadonlySet<string> = new Set(),
): PrefSelection {
  const out: Record<string, string> = { ...selection };
  for (const [path, option] of Object.entries(at)) {
    if (selectors.get(path)?.includes(option) || (admitted.has(path) && typeof option === 'string')) setOwnPrefValue(out, path, option);
  }
  return out;
}

// What a store reads at one moment: every leaf's stored value repaired, and
// the value each resolves to under the selectors' own values. Rebuilt when a
// record changes, reusing what it read from the records that did not.

import { deepEqual, getOwn } from '@weasel-js/registry';
import { blendPref, type PrefBlend } from './blend';
import { assignPrefValueAt, declaredSelectorsOf, setOwnPrefValue, prefOverridesLookup, prefStoredSelectors, repairScope, selectionWeights, weighScope } from '@weasel-js/prefs-schema/internal';
import { prefScopedDefault, isPrefScope, PREF_ELSE, type PrefChainOf, type PrefScope, type PrefSelection, type PrefWeights, type PrefValidator, repairPrefValue, type PrefLeaf } from '@weasel-js/prefs-schema';
import { leafRecordOf } from './leafRecord';
import { prefStartsAuto } from './autoReset';
import type { StoreCache } from './layers';
import { repairedOverridesOf } from './repairedOverrides';
import type { ScopeReach } from './scopeReset';

export interface Snapshot {
  /** Each leaf's value as read: a split one folded under `selection`. */
  byPath: Map<string, unknown>;
  /** Each leaf's stored value, repaired: a scope where it is split. */
  held: Map<string, unknown>;
  /** What the selectors' options are read from: `held`, or, for a read that leaves a store's nearer layers out, what
   *  every layer holds, so that a pref is still read under the options in use. */
  selectorsHeld: ReadonlyMap<string, unknown>;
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
  /** The trees read under other options than the selectors' own, by the options named. Every one is kept, since a reader
   *  through `useSyncExternalStore` renders without end where its tree is made anew. */
  underAt: Map<string, Record<string, unknown>>;
}

/** What a store reads its snapshots from. */
export interface SnapshotSource {
  leaves: ReadonlyMap<string, PrefLeaf>;
  cache: StoreCache;
  /** The options of each leaf a value may be split by. */
  selectors: ReadonlyMap<string, readonly string[]>;
  /** The options of every leaf a stored scope may be split by and still read, declared or not; `selectors` where absent. */
  readSelectors?: ReadonlyMap<string, readonly string[]>;
  /** The admitted selectors: paths the schema admits as no pref, whose options the app names. */
  admitted?: ReadonlySet<string>;
  /** The groups of each leaf a value may be split by: a scope holds a value for one, and the leaf is never set to it. */
  groups?: ReadonlyMap<string, readonly string[]>;
  /** The options each option of a selector follows; absent where none follows another. */
  chainOf?: PrefChainOf;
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
  source: HeldSource,
  leaf: PrefLeaf,
  stored: unknown,
  unreadable: () => unknown = () => leaf.default,
): unknown {
  const repair = (value: unknown): unknown => repairPrefValue(leaf, value, source.validators);
  if (!isPrefScope(stored)) return repair(stored);
  const read = repairScope(stored, knownSelectorsOf(source), (path) => holdersOf(source, path), repair, prefOverridesLookup(leaf));
  return read === undefined ? unreadable() : read;
}

type SelectorSource = Pick<SnapshotSource, 'selectors' | 'readSelectors' | 'admitted' | 'groups'>;
/** What reading a stored value takes. */
type HeldSource = SelectorSource & Pick<SnapshotSource, 'validators'>;

/** The selectors a read folds by: every leaf a stored scope may be split by, declared or not. */
export const readSelectorsOf = (source: Pick<SnapshotSource, 'selectors' | 'readSelectors'>): ReadonlyMap<string, readonly string[]> =>
  source.readSelectors ?? source.selectors;

/** Every selector a stored scope may be split by and still read: the schema's, declared or admitted. */
export const knownSelectorsOf = (source: SelectorSource): string[] => [...readSelectorsOf(source).keys(), ...(source.admitted ?? [])];

/** A selector's options: `null` for an admitted one, and `undefined` for a path that is neither. */
export const optionsOf = (source: SelectorSource, path: string): readonly string[] | null | undefined =>
  readSelectorsOf(source).get(path) ?? (source.admitted?.has(path) ? null : undefined);

/** What a scope by the selector at `path` may hold a value for: its options and then its groups, as {@link optionsOf} answers. */
export const holdersOf = (source: SelectorSource, path: string): readonly string[] | null | undefined => {
  const options = optionsOf(source, path);
  const groups = source.groups?.get(path);
  return options && groups ? [...options, ...groups] : options;
};

/** Which selectors a write reaches every option below of: each one its `at` names, or those of them listed. */
export type ScopeCascade = boolean | readonly string[];

/** What of `leaf` a reset at the options `at` names reaches, read under `selection`; `undefined` where `at` names none of
 *  a selector the leaf is split by. */
export function scopeReachOf(
  source: SelectorSource & Pick<SnapshotSource, 'chainOf'>, leaf: PrefLeaf, selection: PrefSelection, at: PrefSelection, cascade: ScopeCascade = false,
): ScopeReach | undefined {
  const known = knownSelectorsOf(source);
  const selectors = (declaredSelectorsOf(leaf) ?? []).filter((path) => known.includes(path));
  const named = new Set(Object.keys(selectionAt(readSelectorsOf(source), {}, at, source.admitted, source.groups)));
  if (!selectors.some((path) => named.has(path))) return undefined;
  const along = new Set(typeof cascade === 'boolean' ? (cascade ? named : []) : cascade.filter((path) => named.has(path)));
  return { selectors, under: selection, named, cascade: along, overridesOf: prefOverridesLookup(leaf), holdersOf: (path) => holdersOf(source, path), chainOf: source.chainOf };
}

/** `held` folded under `weights`: itself where it is not split. A tie goes to the option its selector lists first. */
export function resolveHeld(source: Partial<Pick<SnapshotSource, 'blends' | 'selectors' | 'readSelectors' | 'admitted' | 'validators' | 'chainOf'>>, leaf: PrefLeaf, held: unknown, weights: PrefWeights): unknown {
  if (!isPrefScope(held)) return held;
  const selectors = source.selectors ? { ...source, selectors: source.selectors } : undefined;
  const order = selectors && ((path: string) => optionsOf(selectors, path));
  return blendPref(leaf, weighScope(held, weights, leaf.default, repairedOverridesOf(leaf, source.validators), order, source.chainOf), source.blends);
}

/** The option the selector at `path` itself reads in `now` with the selectors at `selection`. It is the one `selection`
 *  settled on, never folded again, so that what it reads and what it splits agree where selectors split each other;
 *  except with nearer layers left out, where it is what the layers read hold. */
export function selectorOption(source: SnapshotSource, now: Pick<Snapshot, 'held' | 'selectorsHeld'>, path: string, selection: PrefSelection): string | undefined {
  if (now.selectorsHeld === now.held) return getOwn(selection, path);
  const leaf = source.leaves.get(path)!;
  const read = resolveHeld(source, leaf, now.held.get(path), selectionWeights(selection));
  return (readSelectorsOf(source).get(path)!.includes(read as string) ? read : leaf.default) as string | undefined;
}

/** What a pinned leaf holding nothing holds: its split default, repaired, where it has one; else its default. */
export function pinnedUnsetHeld(source: HeldSource, leaf: PrefLeaf): unknown {
  const scope = prefScopedDefault(leaf);
  return scope === undefined ? leaf.default : readStored(source, leaf, scope);
}

/** What an auto leaf holds: its `auto.value`, repaired. A store computes nothing else, so else `undefined`. */
export function autoHeldOf(source: HeldSource, leaf: PrefLeaf): unknown {
  const declared = leaf.auto?.value;
  return declared === undefined ? undefined : readStored(source, leaf, declared, () => undefined);
}

/** What a leaf with nothing stored holds: auto where its schema starts it so, else pinned. */
export function unsetHeldOf(source: HeldSource, leaf: PrefLeaf): unknown {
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
  /** Read again after `chainOf` changed what it answers: the paths of the leaves whose current value that changed.
   *  With none, `current` stays the same snapshot, less the trees it read under other options. */
  reread(): string[];
  /** Read again after the layer at `layer` was given another cache: the paths of the leaves to tell of, those whose current
   *  value that changed, and those with a change left untold until a notice of the old cache's, which is not awaited. */
  replaced(layer: number): string[];
}

/** The snapshots of a store with one layer. */
export interface RecordSnapshots extends Snapshots {
  /** `current`, with the snapshot this last answered, or the first read since where it has answered none. */
  advance(): { before: Snapshot; now: Snapshot };
}

/** Adds to `told`, the leaves a change reached and who made it, each leaf split by one of them. */
export function reachSplit(told: Map<string, 'local' | 'remote'>, before: Snapshot, now: Snapshot): void {
  // A selector holding a scope by another changes whatever it splits too, so follow each path a change reaches.
  const reach = (name: string, origin: 'local' | 'remote'): void => {
    for (const path of [...(before.splitUnder.get(name) ?? []), ...(now.splitUnder.get(name) ?? [])]) {
      if (told.has(path)) continue;
      told.set(path, origin);
      reach(path, origin);
    }
  };
  for (const [name, origin] of [...told]) reach(name, origin);
}

/** What each leaf holds, which have nothing stored, and which are auto. */
export type LeavesHeld = Pick<Snapshot, 'held' | 'unset' | 'auto'>;

/** The snapshot of `leaves`. Given `whole`, the snapshot of every layer, it is one of fewer, read under the options
 *  `whole` is. */
export function snapshotOf(source: SnapshotSource, { held, unset, auto }: LeavesHeld, whole?: Snapshot): Snapshot {
  const selectorsHeld = whole ? whole.held : held;
  const selection = whole ? whole.selection : resolveSelection(source, held);
  const weights = selectionWeights(selection);
  const readSelectors = readSelectorsOf(source);
  const byPath = new Map<string, unknown>();
  const splitUnder = new Map<string, string[]>();
  const scopes = new Map<string, PrefScope>();
  const tree: Record<string, unknown> = {};
  for (const [path, leaf] of source.leaves) {
    const value = held.get(path);
    if (isPrefScope(value)) scopes.set(path, value);
    for (const selector of prefStoredSelectors(value)) splitUnder.set(selector, [...(splitUnder.get(selector) ?? []), path]);
    const read = readSelectors.has(path) ? selectorOption(source, { held, selectorsHeld }, path, selection) : resolveHeld(source, leaf, value, weights);
    byPath.set(path, read);
    assignPrefValueAt(tree, path, read);
  }
  return { byPath, held, selectorsHeld, scopes, selection, splitUnder, tree, unset, auto, underAt: new Map() };
}

export function createSnapshots(source: SnapshotSource): RecordSnapshots {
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
      const stored = leafRecordOf(next, path, leaf);
      if (stored.is === 'unset') unset.add(path);
      if (stored.is === 'auto' || (stored.is === 'unset' && prefStartsAuto(leaf))) {
        held.set(path, autoHeld(path, leaf));
        auto.add(path);
        continue;
      }
      if (stored.is !== 'value') {
        held.set(path, stored.is === 'empty' ? undefined : unsetHeld(path, leaf));
        continue;
      }
      const same = last && previous.has(path) && previous.get(path) === next.get(path);
      held.set(path, same ? last.held.get(path) : readStored(source, leaf, stored.value, () => unsetHeld(path, leaf)));
    }
    return snapshotOf(source, { held, unset, auto });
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
  const advance = (): { before: Snapshot; now: Snapshot } => {
    const now = current();
    const before = announced ?? now;
    announced = now;
    return { before, now };
  };
  const changedIn = (before: Snapshot, now: Snapshot): string[] =>
    [...leaves.keys()].filter((path) => !deepEqual(before.byPath.get(path), now.byPath.get(path)));
  return {
    current,
    advance,
    replaced: () => {
      const { before, now } = advance();
      return changedIn(before, now);
    },
    reread: () => {
      const before = snapshot;
      if (!before) return [];
      const now = build(records, records, before);
      const changed = changedIn(before, now);
      if (changed.length > 0) snapshot = now;
      else before.underAt.clear();
      return changed;
    },
  };
}

/** Resolve legacy scoped selectors after their dependencies, including hypothetical selector values. */
export function resolveSelection(source: SnapshotSource, held: ReadonlyMap<string, unknown>, at: PrefSelection = {}): PrefSelection {
  const selectors = readSelectorsOf(source);
  const selection: Record<string, string> = { ...selectionAt(selectors, {}, at, source.admitted, source.groups) };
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
    for (const dependency of prefStoredSelectors(value)) resolve(dependency);
    const read = resolveHeld(source, leaf, value, selectionWeights(selection));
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

/** `selection` with each selector `at` names set to the option it gives, where that is one of the selector's, one of
 *  its groups, or `PREF_ELSE`; any option of an admitted one. */
export function selectionAt(
  selectors: ReadonlyMap<string, readonly string[]>,
  selection: PrefSelection,
  at: PrefSelection,
  admitted: ReadonlySet<string> = new Set(),
  groups?: ReadonlyMap<string, readonly string[]>,
): PrefSelection {
  const out: Record<string, string> = { ...selection };
  for (const [path, option] of Object.entries(at)) {
    const options = selectors.get(path);
    const taken = options
      ? options.includes(option) || option === PREF_ELSE || groups?.get(path)?.includes(option)
      : admitted.has(path) && typeof option === 'string';
    if (taken) setOwnPrefValue(out, path, option);
  }
  return out;
}

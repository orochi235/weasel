// What a store writes: a value encoded for storage, into the value the
// selectors name where the pref is scoped.

import { compositeKey, setOwn } from '@weasel-js/registry';
import { prefChildrenOf, prefSectionLeaves, type PrefList, isPrefScope, PREF_ELSE, type PrefScope, type PrefSelection, type PrefMap, type PrefOverridesLookup, type PrefLeaf, type PrefObject, prefOverridesOf, prefScopedDefault, prefVariantOf, type PrefUnion, prefObjectField, prefObjectWithField } from '@weasel-js/prefs-schema';
import { dropUnlisted, mapScopeValues, prefStoredDefault, writeDeclared, prefOverridesLookup } from '@weasel-js/prefs-schema/internal';
import { autoHeldOf, type Snapshot, type SnapshotSource } from './snapshot';
import { prefCanAuto, prefStartsAuto } from './autoReset';
import { canPinEmpty, emptyMemberOf, isEmptyMember, leafRecordOf, readableScope, type LeafRecord } from './leafRecord';
import { mapProposed, proposes } from './repairedOverrides';
import { writtenSelectorsOf } from './selectors';
import { migratedRecords, type PrefsMigration } from './migrate';
import { autoRecord, emptyRecord, stampRecord } from './stamp';

/** JSON storage cannot keep an infinity; `repairPrefValue` reads these back. */
const encodeInfinity = (leaf: PrefLeaf, value: unknown): unknown => {
  if (leaf.kind === 'number') return value === Infinity || value === -Infinity ? String(value) : value;
  // A list or map that declares no item (an app's validator reads it) holds entries nothing here describes.
  const { item } = leaf as Partial<PrefList | PrefMap>;
  if (leaf.kind === 'list' && Array.isArray(value)) return item ? value.map((entry) => encodeInfinity(item, entry)) : value;
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const held = value as Record<string, unknown>;
  if (leaf.kind === 'map') {
    if (!item) return value;
    return Object.fromEntries(Object.entries(held).map(([key, entry]) => [key, encodeInfinity(item, entry)]));
  }
  const fields = leaf.kind === 'union' ? prefVariantOf(leaf as PrefUnion, held)?.[1] : leaf;
  if (fields?.kind !== 'object') return value;
  let out: Record<string, unknown> = held;
  for (const [key, field] of prefSectionLeaves(prefChildrenOf(fields as PrefObject))) {
    const at = prefObjectField(held, key);
    if (at === undefined) continue;
    const encoded = encodeInfinity(field, at);
    if (encoded !== at) out = prefObjectWithField(fields as PrefObject, out, key, encoded);
  }
  return out;
};

/** How `member`, one option's value, is stored: an infinity by name, and an option held empty as such. */
const encodeMember = (leaf: PrefLeaf, member: unknown): unknown => (member === undefined ? emptyMemberOf(leaf) : encodeInfinity(leaf, member));

/** `held` with every member `gone` of left out, `undefined` unless told: an option written clear reads as one never written.
 *  `undefined` where nothing is left, unless a closed list would then answer with a value it proposes. */
const dropCleared = (held: unknown, overrides?: PrefOverridesLookup, gone = (member: unknown): boolean => member === undefined): unknown => {
  if (!isPrefScope(held)) return gone(held) ? undefined : held;
  const $in: Record<string, unknown> = {};
  for (const [option, member] of Object.entries(held.$in)) {
    const kept = dropCleared(member, overrides, gone);
    if (kept !== undefined) setOwn($in, option, kept);
  }
  const rest = Object.hasOwn(held, PREF_ELSE) ? dropCleared(held[PREF_ELSE], overrides, gone) : undefined;
  if (Object.keys($in).length === 0 && rest === undefined && !proposes(overrides?.(held.$by))) return undefined;
  const out: PrefScope = { $by: held.$by, $in };
  return rest === undefined ? out : { ...out, [PREF_ELSE]: rest };
};

/** What the writes of a store are made over. */
export interface PrefWritesSource {
  /** What the store reads its snapshots from. */
  source: SnapshotSource;
  /** The schema version a value written is in, stamped on its record. */
  version: number;
  /** What brings the records a late first read finds to `version`. */
  migrations: readonly PrefsMigration[];
  /** The option each selector is set to, read as a write is made. */
  selection: (at?: PrefSelection) => PrefSelection;
  warnIfClosed: (path: string | undefined) => void;
}

/** A store's `set`. */
export function prefWrites({ source, version, migrations, selection, warnIfClosed }: PrefWritesSource): {
  set: (path: string, value: unknown, write?: { at?: PrefSelection }) => void;
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
} {
  const { leaves, cache } = source;
  /** The leaf's split default as stored, where it has one it can hold. */
  const unsetScope = (leaf: PrefLeaf): unknown => {
    const scope = prefScopedDefault(leaf);
    const read = scope === undefined ? undefined : readableScope(source, leaf, scope);
    return read === undefined ? undefined : mapScopeValues(read, (member) => encodeMember(leaf, member));
  };
  /** The leaf's override lists, each value one proposes as a record holds it: a write into one stores its others. */
  const storedOverridesOf = (leaf: PrefLeaf): PrefOverridesLookup => {
    return (selector) => mapProposed(leaf, selector, prefOverridesOf(leaf, selector), (value) => encodeMember(leaf, value), (value) => readableScope(source, leaf, value) !== undefined);
  };
  /** The record of `held`, stored as it is. Nothing held is no record, which a stamp would turn into one. */
  const recordOf = (held: unknown): unknown => (held === undefined ? undefined : stampRecord(held, version));
  const holdsNothing = (leaf: PrefLeaf, held: unknown): boolean =>
    dropCleared(held, prefOverridesLookup(leaf), (member) => member === undefined || isEmptyMember(leaf, member)) === undefined;
  /** The record of a leaf left holding nothing: an empty pin where having no record would read as something else. */
  const nothingOf = (leaf: PrefLeaf): unknown => {
    const unsetReadsEmpty = !prefStartsAuto(leaf) && prefStoredDefault(leaf) === undefined && holdsNothing(leaf, unsetScope(leaf));
    return canPinEmpty(leaf) && !unsetReadsEmpty ? emptyRecord(version) : undefined;
  };
  /** The record of `held` with its cleared members left out. */
  const clearedRecordOf = (leaf: PrefLeaf, held: unknown): unknown => {
    const kept = dropCleared(held, prefOverridesLookup(leaf));
    return kept === undefined ? nothingOf(leaf) : recordOf(kept);
  };
  /** What a write to one option of a split leaf stored as `record` is made on top of, as stored; `undefined` for
   *  nothing held. */
  const baseOf = (leaf: PrefLeaf, record: LeafRecord): unknown => {
    if (record.is === 'value') return record.value;
    if (record.is === 'empty') return emptyMemberOf(leaf);
    if (record.is === 'unset' && !prefStartsAuto(leaf)) return unsetScope(leaf);
    const held = autoHeldOf(source, leaf);
    if (held === undefined && !canPinEmpty(leaf)) return unsetScope(leaf);
    return mapScopeValues(held, (member) => encodeMember(leaf, member));
  };
  /** The record of a split leaf stored as `record` once the value `under` names is `value`, already encoded. */
  const editedRecordOf = (leaf: PrefLeaf, record: LeafRecord, value: unknown, under: PrefSelection, now: PrefSelection): unknown => {
    const had = baseOf(leaf, record);
    const defaults = value === undefined && leaf.defaultScope !== undefined ? unsetScope(leaf) : undefined;
    const next = writeDeclared(
      had, writtenSelectorsOf(source, leaf), under, now, value, encodeMember(leaf, prefStoredDefault(leaf)), storedOverridesOf(leaf), had !== undefined, defaults,
    );
    if (value !== undefined) return recordOf(next);
    return holdsNothing(leaf, next) ? nothingOf(leaf) : clearedRecordOf(leaf, next);
  };
  const set = (path: string, value: unknown, write?: { at?: PrefSelection }): void => {
    warnIfClosed(path);
    const leaf = leaves.get(path);
    if (!leaf) {
      console.warn(`[prefs] no leaf at "${path}"; ignoring the write`);
      return;
    }
    if (isPrefScope(value)) {
      if (readableScope(source, leaf, value) === undefined) {
        console.warn(`[prefs] "${path}" was given a value split by a selector this schema does not have, or by one twice; ignoring the write`);
        return;
      }
      cache.set(path, clearedRecordOf(leaf, dropUnlisted(mapScopeValues(value, (member) => encodeInfinity(leaf, member)), prefOverridesLookup(leaf))));
      return;
    }
    const stored = encodeInfinity(leaf, value);
    if (writtenSelectorsOf(source, leaf).length === 0) {
      // Holding nothing would read as the leaf's default or Auto.
      cache.set(path, stored === undefined && canPinEmpty(leaf) ? emptyRecord(version) : recordOf(stored));
      return;
    }
    const now = selection();
    const under = write?.at ? selection(write.at) : now;
    const edited = (record: unknown): unknown => editedRecordOf(leaf, leafRecordOf(source, leaf, record), stored, under, now);
    const record = edited(cache.get(path));
    cache.edit(path, record, {
      // `now` too: the first edit made again settles what a value split some other way becomes, by what was read then.
      key: compositeKey([under, now].map((selection) => compositeKey(Object.entries(selection).flat()))),
      onto: (records) => {
        const read = migratedRecords(records, migrations);
        return read ? edited(read.get(path)) : record;
      },
    });
  };
  return {
    set,
    pin: (path, leaf, held) => {
      if (held === undefined && canPinEmpty(leaf)) cache.set(path, emptyRecord(version));
      else cache.set(path, recordOf(mapScopeValues(held, (member) => encodeMember(leaf, member))));
    },
  };
}

/** A store's `setAuto`. */
export function autoWrite({ source: { leaves, cache }, version, current, pin, warnIfClosed }: Pick<PrefWritesSource, 'source' | 'version' | 'warnIfClosed'> & {
  current: () => Snapshot;
  pin: (path: string, leaf: PrefLeaf, held: unknown) => void;
}): (path: string, next: boolean) => void {
  return (path, next) => {
    warnIfClosed(path);
    const leaf = leaves.get(path);
    if (!leaf || !prefCanAuto(leaf)) {
      console.warn(`[prefs] "${path}" cannot be auto; ignoring the write`);
      return;
    }
    const now = current();
    if (now.auto.has(path) === next) return;
    if (!next) {
      const held = now.held.get(path);
      pin(path, leaf, held === undefined && !canPinEmpty(leaf) ? prefStoredDefault(leaf) : held);
    }
    else if (prefStartsAuto(leaf)) cache.delete(path);
    else cache.set(path, autoRecord(version));
  };
}

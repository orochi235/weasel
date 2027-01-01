// What a write stores in a store with one layer: a value encoded for storage,
// into the value the selectors name where the pref is scoped, beside what the
// schema gives it.

import { compositeKey } from '@weasel-js/registry';
import { isPrefScope, type PrefSelection, type PrefOverridesLookup, type PrefLeaf, prefOverridesOf, prefScopedDefault } from '@weasel-js/prefs-schema';
import { dropUnlisted, mapScopeValues, PREF_NO_MEMBER, prefStoredDefault, writeDeclared, prefOverridesLookup } from '@weasel-js/prefs-schema/internal';
import type { RecordEdit } from '@weasel-js/storage';
import { prefStartsAuto } from './autoReset';
import { dropCleared, encodeValue, encodeMember } from './encodeStored';
import type { LayerCache } from './layers';
import { canPinEmpty, emptyMemberOf, isEmptyMember, leafRecordOf, readableScope, storedAsMember, type LeafRecord } from './leafRecord';
import { migratedRecords, type PrefsMigration } from './migrated';
import { mapProposed } from './repairedOverrides';
import { resetScope, type ScopeReach } from './scopeReset';
import { type SelectorSource, writtenSelectorsOf } from './selectors';
import { autoHeldOf, scopeReachOf, type ScopeCascade, type SnapshotSource } from './snapshot';
import { emptyRecord, stampRecord } from './stamp';

/** How a write lands: at the options `at` names, and with `cascade` on those below them too. */
export interface LeafWrite {
  at?: PrefSelection;
  cascade?: ScopeCascade;
}

/** A change to one record, and how it is made again on what a late first read finds there. */
export interface RecordWrite {
  record: unknown;
  was: unknown;
  made(record: unknown): unknown;
  edit: RecordEdit;
}

/** What tells one edit of a record from another: what it does, the options it is made at, those read as it is made, and the
 *  selectors it cascades along. An older split is made over by what was read then, so an edit under other options is another. */
export const editKey = (does: 'set' | 'clear' | 'reset', under: PrefSelection, now: PrefSelection, reach: ScopeReach | undefined): string =>
  compositeKey([does, ...[under, now].map((selection) => compositeKey(Object.entries(selection).flat())), compositeKey([...(reach?.cascade ?? [])])]);

/** The change `edited` makes to `was`, the record at `path`: `undefined` for one it leaves as it is. */
export function recordWrite(
  path: string, was: unknown, key: string, migrations: readonly PrefsMigration[], edited: (record: unknown) => { record: unknown } | undefined,
): RecordWrite {
  const made = (record: unknown): unknown => {
    const next = edited(record);
    return next ? next.record : record;
  };
  const record = made(was);
  const onto: RecordEdit['onto'] = (records) => {
    const read = migratedRecords(records, migrations);
    return read ? made(read.get(path)) : record;
  };
  return { record, was, made, edit: { key, onto } };
}

/** Whether `value`, a scope given for the leaf at `path`, is split in a way no store can read, warning if so. */
export function refusesScope(source: SelectorSource, path: string, leaf: PrefLeaf, value: unknown): boolean {
  if (readableScope(source, leaf, value) !== undefined) return false;
  console.warn(`[prefs] "${path}" was given a value split by a selector this schema does not have, or by one twice; ignoring the write`);
  return true;
}

/** What the writes of a store with one layer are made over. */
export interface PrefWritesSource {
  /** What the store reads its snapshots from. */
  source: SnapshotSource;
  /** The layer's own. */
  cache: LayerCache;
  /** The schema version a value written is in, stamped on its record. */
  version: number;
  /** What brings the records a late first read finds to `version`. */
  migrations: readonly PrefsMigration[];
  /** The option each selector is set to, read as a write is made. */
  selection: (at?: PrefSelection) => PrefSelection;
}

/** The `set` of a store with one layer. */
export function prefWrites({ source, cache, version, migrations, selection }: PrefWritesSource): {
  set: (path: string, leaf: PrefLeaf, value: unknown, write?: LeafWrite) => void;
  pinRecord: (leaf: PrefLeaf, held: unknown) => unknown;
  /** The record of `stored`, already as a record holds it: none, `undefined`, for nothing. */
  recordOf: (stored: unknown) => unknown;
  /** The leaf's split default as a record holds it, where it has one it can hold. */
  unsetScope: (leaf: PrefLeaf) => unknown;
  /** What an option of the leaf reads where nothing is shared, as a record holds it. */
  unsharedOf: (leaf: PrefLeaf) => unknown;
  storedOverridesOf: (leaf: PrefLeaf) => PrefOverridesLookup;
} {
  /** The leaf's split default as stored, where it has one it can hold. */
  const unsetScope = (leaf: PrefLeaf): unknown => {
    const scope = prefScopedDefault(leaf);
    const read = scope === undefined ? undefined : readableScope(source, leaf, scope);
    return read === undefined ? undefined : mapScopeValues(read, (member) => encodeMember(leaf, member));
  };
  const unsharedOf = (leaf: PrefLeaf): unknown => encodeMember(leaf, prefStoredDefault(leaf));
  /** The leaf's override lists, each value one proposes as a record holds it: a write into one stores its others. */
  const storedOverridesOf = (leaf: PrefLeaf): PrefOverridesLookup => {
    return (selector) => mapProposed(leaf, selector, prefOverridesOf(leaf, selector), (value) => encodeMember(leaf, value), (value) => readableScope(source, leaf, value) !== undefined);
  };
  // Nothing held is no record, which a stamp would turn into one.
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
    if (record.is === 'value') return storedAsMember(leaf, record.value);
    if (record.is === 'empty') return emptyMemberOf(leaf);
    if (record.is === 'unset' && !prefStartsAuto(leaf)) return unsetScope(leaf);
    const held = autoHeldOf(source, leaf);
    if (held === undefined && !canPinEmpty(leaf)) return unsetScope(leaf);
    return mapScopeValues(held, (member) => encodeMember(leaf, member === undefined && !canPinEmpty(leaf) ? prefStoredDefault(leaf) : member));
  };
  /** The record of a split leaf stored as `record` once the value `under` names is `value`, already encoded, and the options
   *  below it that `reach` cascades to are put back. */
  const editedRecordOf = (leaf: PrefLeaf, record: LeafRecord, value: unknown, under: PrefSelection, now: PrefSelection, reach?: ScopeReach): { record: unknown } | undefined => {
    // Every option is empty already.
    if (value === undefined && record.is === 'empty') return undefined;
    const had = baseOf(leaf, record);
    const unshared = unsharedOf(leaf);
    const defaults = value === undefined && leaf.defaultScope !== undefined ? unsetScope(leaf) : undefined;
    const wrote = writeDeclared(had, writtenSelectorsOf(source, leaf), under, now, value, unshared, storedOverridesOf(leaf), had !== undefined, source.chainOf, had === undefined ? PREF_NO_MEMBER : unshared, defaults);
    const next = reach?.cascade.size ? resetScope(wrote, unsetScope(leaf) ?? PREF_NO_MEMBER, { ...reach, belowOnly: true, unshared }) : wrote;
    if (value !== undefined) return { record: recordOf(next) };
    return { record: holdsNothing(leaf, next) ? nothingOf(leaf) : clearedRecordOf(leaf, next) };
  };

  return {
    set: (path, leaf, value, write) => {
      if (isPrefScope(value)) {
        if (refusesScope(source, path, leaf, value)) return;
        cache.set(path, clearedRecordOf(leaf, dropUnlisted(mapScopeValues(value, (member) => encodeMember(leaf, member)), prefOverridesLookup(leaf))));
        return;
      }
      const stored = encodeValue(leaf, value);
      if (writtenSelectorsOf(source, leaf).length === 0) {
        // Holding nothing would read as the leaf's default or Auto.
        cache.set(path, stored === undefined && canPinEmpty(leaf) ? emptyRecord(version) : recordOf(stored));
        return;
      }
      const now = selection();
      const under = write?.at ? selection(write.at) : now;
      const reach = write?.at && write.cascade ? scopeReachOf(source, leaf, under, write.at, write.cascade) : undefined;
      const { record, edit } = recordWrite(path, cache.get(path), editKey(value === undefined ? 'clear' : 'set', under, now, reach), migrations,
        (was) => editedRecordOf(leaf, leafRecordOf(source, leaf, was), stored, under, now, reach));
      cache.edit(path, record, edit);
    },
    recordOf,
    unsetScope,
    unsharedOf,
    storedOverridesOf,
    pinRecord: (leaf, held) => {
      if (held === undefined && canPinEmpty(leaf)) return emptyRecord(version);
      const pinned = mapScopeValues(held, (member) => encodeMember(leaf, member === undefined && !canPinEmpty(leaf) ? prefStoredDefault(leaf) : member));
      // A split with no value at any option reads the default, which is then what is pinned.
      const isBare = prefStoredDefault(leaf) !== undefined && dropCleared(pinned, prefOverridesLookup(leaf)) === undefined;
      return recordOf(isBare ? unsharedOf(leaf) : pinned);
    },
  };
}

// What a write stores in one layer among several: only what was written to it, on
// top of what the layer's own record holds.

import { getOwn } from '@weasel-js/registry';
import { prefOverrideOptions, isPrefScope, PREF_ELSE, type PrefScope, type PrefSelection, type PrefLeaf } from '@weasel-js/prefs-schema';
import { mapScopeValues, PREF_NO_MEMBER, prefScopeSupplier, prefStoredDefault, prefOverridesLookup } from '@weasel-js/prefs-schema/internal';
import { dropCleared, emptyOf, encodeValue, encodeMember } from './encodeStored';
import { holdsValue, keptOf, withoutEmptied } from './layeredSource';
import { askLayers } from './layerQueries';
import { fitsPrefLeaf, type LayerCache } from './layers';
import { canPinEmpty, isEmptyMember, type LeafRecord, leafRecordOf, readableScope, storedAsMember } from './leafRecord';
import type { PrefsMigration } from './migrated';
import { repairedOverridesOf } from './repairedOverrides';
import { scopeGivenBy } from './scopeQueries';
import { type LayerReach, ownMemberOf, resetScope, schemaAt, type ScopeReach, stopsOf, withMember } from './scopeReset';
import { writtenSelectorsOf } from './selectors';
import { resolveSelection, scopeReachOf, type Snapshot, type SnapshotSource } from './snapshot';
import { emptyRecord, recordValue, stampRecord } from './stamp';
import { editKey, type LeafWrite, recordWrite, refusesScope } from './storeWrites';

/** What a record marked empty holds, for every option. */
const PINNED_EMPTY = Symbol('pinned empty');

/** What one layer of several holds for a leaf. */
export interface OwnHeld {
  is: LeafRecord['is'];
  /** The value as its record has it, or {@link PINNED_EMPTY}: `PREF_NO_MEMBER` where it has none a store can read. */
  stored: unknown;
  /** `stored` with what does not fit the leaf left out. */
  kept: unknown;
  layer: LayerReach;
}

/** What one layer's `record` holds for the leaf. */
export function ownHeldOf(source: SnapshotSource, leaf: PrefLeaf, record: unknown): OwnHeld {
  const kept = (held: unknown): unknown => {
    if (held === PREF_NO_MEMBER) return held;
    const scoped = isPrefScope(held);
    return keptOf(source, leaf, held, (value) =>
      value === PINNED_EMPTY || fitsPrefLeaf(leaf, value, source.validators, scoped) ? value : PREF_NO_MEMBER);
  };
  const layer: LayerReach = { schema: scopeGivenBy(source, leaf), kept, holds: (held) => holdsValue(kept(held)) };
  const { is } = leafRecordOf(source, leaf, record);
  // The whole of it, with the options no read reaches: a reset of another leaves them there.
  const value = is === 'value' ? recordValue(record) : is === 'empty' ? PINNED_EMPTY : PREF_NO_MEMBER;
  const stored = isPrefScope(value) || layer.holds(value) ? value : PREF_NO_MEMBER;
  return { is, stored, kept: kept(stored), layer };
}

/** What pinning the leaf in one layer among several stores for `held`, which it reads as while auto: a value for every
 *  option its record would otherwise leave to a layer behind it. `PREF_NO_MEMBER` where `held` is nothing at every one. */
export function pinnedOf(source: SnapshotSource, leaf: PrefLeaf, held: unknown): unknown {
  const { chainOf } = source;
  const lists = repairedOverridesOf(leaf, source.validators);
  const filled = (value: unknown, schema: unknown): unknown => {
    if (value === PREF_NO_MEMBER) return encodeMember(leaf, prefStoredDefault(leaf));
    if (value === undefined) return canPinEmpty(leaf) ? emptyOf(leaf) : encodeMember(leaf, prefStoredDefault(leaf));
    if (!isPrefScope(value)) return encodeValue(leaf, value);
    const by = value.$by;
    return [...new Set([...Object.keys(value.$in), ...stopsOf(schema, by, lists), PREF_ELSE])].reduce<PrefScope>((out, option) =>
      withMember(out, option, filled(prefScopeSupplier(value, option, lists, chainOf).value, schemaAt(schema, by, option, lists, chainOf))), { $by: by, $in: {} });
  };
  const whole = held === undefined ? PREF_NO_MEMBER : filled(held, scopeGivenBy(source, leaf));
  return holdsValue(whole) ? whole : PREF_NO_MEMBER;
}

/** What the writes of one layer among several are made over. */
export interface OwnWritesSource {
  source: SnapshotSource;
  /** The layer's own. */
  cache: LayerCache;
  /** What every layer together reads as. */
  current: () => Snapshot;
  /** The schema version a value written is in. */
  version: number;
  /** What brings the records a late first read finds to `version`. */
  migrations: readonly PrefsMigration[];
}

/** The `set` of one layer among several. It stores the option written, on top of what the layer's own record holds. */
export function ownWrites({ source, cache, current, version, migrations }: OwnWritesSource): {
  set: (path: string, leaf: PrefLeaf, value: unknown, write?: LeafWrite) => void;
  /** Pins the leaf at `held`, what it reads as while auto. */
  pinRecord: (leaf: PrefLeaf, held: unknown) => unknown;
} {
  const { chainOf } = source;
  /** The record of `stored`: none for `PREF_NO_MEMBER`. */
  const recordOf = (stored: unknown): unknown => (stored === undefined || stored === PREF_NO_MEMBER ? undefined : stampRecord(stored, version));
  const store = (path: string, stored: unknown): void => cache.set(path, recordOf(stored));
  const storeEmpty = (path: string, leaf: PrefLeaf): void => cache.set(path, canPinEmpty(leaf) ? emptyRecord(version) : undefined);

  /** `held` without the options no read reaches, nor any split that empties: its option follows again. */
  const reached = (leaf: PrefLeaf, held: unknown): unknown => (isPrefScope(held) ? withoutEmptied(readableScope(source, leaf, held), held) : held);

  /**
   * What the layer holds once `next` is written where `under` names, `now` being the options read then, `PREF_NO_MEMBER` leaving nothing there. It is split
   * as the pref declares, and further only by what the layer or the schema already splits. Nothing the schema gives is
   * copied in: an option it gives a value, or a list proposes one for, takes a plain value being split only because it
   * read that value. Clearing an option that held nothing answers `stored` itself, unchanged.
   */
  const written = (leaf: PrefLeaf, own: Pick<OwnHeld, 'stored' | 'kept' | 'layer'>, under: PrefSelection, now: PrefSelection, next: unknown): unknown => {
    const lists = repairedOverridesOf(leaf, source.validators);
    /** The option a write at `option` lands on: its nearest that a closed list names, else the shared value. */
    const landing = (by: string, option: string | undefined): string => {
      if (option === undefined || option === PREF_ELSE) return PREF_ELSE;
      const list = lists(by);
      const named = list && prefOverrideOptions(list);
      return (chainOf ? chainOf(by, option) : [option]).find((id) => !named || named.includes(id)) ?? PREF_ELSE;
    };
    const splitBy = (by: string, shared: unknown, schema: unknown): PrefScope => {
      const scope: PrefScope = { $by: by, $in: {} };
      return shared === PREF_NO_MEMBER ? scope : stopsOf(schema, by, lists).reduce((out, option) => withMember(out, option, shared), withMember(scope, PREF_ELSE, shared));
    };
    /** What the schema itself holds at the very option. */
    const givenOf = (schema: unknown, by: string, option: string): unknown => {
      if (isPrefScope(schema) && schema.$by === by && Object.hasOwn(schema.$in, option)) return schema.$in[option];
      const { proposed, value } = prefScopeSupplier({ $by: by, $in: {} }, option, lists);
      return proposed ? value : PREF_NO_MEMBER;
    };
    const walk = (stored: unknown, kept: unknown, schema: unknown, [by, ...inner]: readonly string[]): unknown => {
      if (by === undefined) return next;
      const isSplit = isPrefScope(stored) && stored.$by === by;
      const read = (): unknown => {
        const { index, value } = askLayers([kept], schema, now, lists, chainOf);
        return index < 0 ? PREF_NO_MEMBER : value;
      };
      const scope = isSplit ? stored : splitBy(by, isPrefScope(kept) ? read() : kept, schema);
      const option = landing(by, getOwn(under, by));
      const was = ownMemberOf(scope, by, option);
      const held = isSplit ? (isPrefScope(kept) ? ownMemberOf(kept, by, option) : PREF_NO_MEMBER) : was;
      const splits = held === PREF_NO_MEMBER && next !== PREF_NO_MEMBER ? givenOf(schema, by, option) : held;
      const goesOn = option === PREF_ELSE || (isPrefScope(splits) && splits.$by === inner[0]);
      const member = goesOn ? walk(held === PREF_NO_MEMBER ? held : was, held, schemaAt(schema, by, option, lists, chainOf), inner) : next;
      if (next !== PREF_NO_MEMBER) return withMember(scope, option, member);
      const left = isPrefScope(member) && !own.layer.holds(member) ? PREF_NO_MEMBER : member;
      return left === was ? stored : withMember(scope, option, left);
    };
    return walk(own.stored, own.kept, own.layer.schema, writtenSelectorsOf(source, leaf));
  };

  /** What `record` becomes once `next` is written where `under` names, and what `reach` cascades to below it is put back;
   *  `undefined` where that changes nothing. */
  const edited = (leaf: PrefLeaf, record: unknown, next: unknown, under: PrefSelection, now: PrefSelection, reach?: ScopeReach): { record: unknown } | undefined => {
    const own = ownHeldOf(source, leaf, record);
    // Every option reads nothing already.
    if (own.is === 'empty' && next !== PREF_NO_MEMBER && isEmptyMember(leaf, next)) return undefined;
    // Marked empty, it holds that for every option, and keeps it at each but the one written.
    const unsplit = own.is === 'empty' ? emptyOf(leaf) : PREF_NO_MEMBER;
    const base = own.is === 'value' ? { ...own, stored: storedAsMember(leaf, reached(leaf, own.stored)), kept: storedAsMember(leaf, own.kept) } : { ...own, stored: unsplit, kept: unsplit };
    const wrote = written(leaf, base, under, now, next);
    const left = reach?.cascade.size ? resetScope(wrote, PREF_NO_MEMBER, { ...reach, belowOnly: true, layer: own.layer }) : wrote;
    if (next !== PREF_NO_MEMBER) return { record: recordOf(left) };
    return left !== base.stored || own.is === 'auto' ? { record: recordOf(own.layer.holds(left) ? left : PREF_NO_MEMBER) } : undefined;
  };

  return {
    set: (path, leaf, value, write) => {
      if (isPrefScope(value)) {
        if (refusesScope(source, path, leaf, value)) return;
        const whole = dropCleared(reached(leaf, mapScopeValues(value, (member) => encodeMember(leaf, member))), prefOverridesLookup(leaf));
        if (whole === undefined) storeEmpty(path, leaf);
        else store(path, holdsValue(whole) ? whole : PREF_NO_MEMBER);
        return;
      }
      const encoded = encodeValue(leaf, value);
      if (writtenSelectorsOf(source, leaf).length === 0) {
        if (encoded === undefined) storeEmpty(path, leaf);
        else store(path, encoded);
        return;
      }
      const { selection: now, selectorsHeld } = current();
      const under = write?.at ? resolveSelection(source, selectorsHeld, write.at) : now;
      const reach = write?.at && write.cascade ? scopeReachOf(source, leaf, under, write.at, write.cascade) : undefined;
      const next = encoded === undefined ? emptyOf(leaf) : encoded;
      const { record, edit } = recordWrite(path, cache.get(path), editKey('set', under, now, reach), migrations, (was) => edited(leaf, was, next, under, now, reach));
      cache.edit(path, record, edit);
    },
    pinRecord: (leaf, held) => {
      const whole = pinnedOf(source, leaf, held);
      if (whole !== PREF_NO_MEMBER) return recordOf(whole);
      return canPinEmpty(leaf) ? emptyRecord(version) : recordOf(encodeValue(leaf, prefStoredDefault(leaf)));
    },
  };
}

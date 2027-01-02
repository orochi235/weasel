// The cache of a layer whose storage a person edits by hand. Its records are
// migrated in memory, and nothing is stored until the app writes. What storage
// then holds is migrated by that write, as it is made: the person may have
// changed it since it was last read here.

import { createEmitter } from '@weasel-js/registry';
import { cloneEqualNow, type OwnedRecordCache, type RecordChange, type RecordEdit, type StorageAdapter } from '@weasel-js/storage';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { createLockChanges, EDIT_FILE_LOCKS, type FileLockEdits, type LockChanges } from './lockChanges';
import { bringUp, type MigrationFault, type PrefsMigration } from './migrated';
import type { PrefsFileAdapter } from './prefsFile';
import { readRecord, stampRecord } from './stamp';

/** Storage a person edits. No version record in it means the current version, and the store writes only because the app does.
 *  It gives each record that is not at the current version with a stamp, as its version record alone may change under those
 *  held. */
type HandEditedStorage = Pick<PrefsFileAdapter, 'handEdited' | 'amending'> & StorageAdapter;

export const isHandEdited = (storage: StorageAdapter): storage is HandEditedStorage => (storage as { handEdited?: unknown }).handEdited === true;

type Records = ReadonlyMap<string, unknown>;

/** `found` as `migrations` leave it, and what that changes. */
const broughtUp = (found: Records, migrations: readonly PrefsMigration[]) =>
  bringUp([...found], found.has(VERSION_RECORD) ? found.get(VERSION_RECORD) : migrations.length, migrations);

/** Whether two records say the same, one with no stamp being at version `target`. */
function isSame(a: unknown, b: unknown, target: number): boolean {
  if (a === undefined || b === undefined) return a === b;
  const [x, y] = [readRecord(a, target), readRecord(b, target)];
  return x.at === y.at && cloneEqualNow(x.value, y.value);
}

/** Those of the app's writes to `raw` that have not landed, over what storage holds under their names. */
function createOwnWrites(raw: OwnedRecordCache, locks: LockChanges) {
  const stored = new Map<string, unknown>();
  /** Once `raw` is done, what is written to it never lands. */
  let isDone = false;
  return {
    done: () => { isDone = true; },
    isDone: () => isDone,
    names: () => stored.keys(),
    /** Take note that `name` is about to be written. */
    add(name: string): void {
      if (!stored.has(name)) stored.set(name, raw.get(name));
    },
    /** Take note that storage was changed to hold `record` under `name`, which is still being written. */
    overrule(name: string, record: unknown): void {
      stored.set(name, record);
    },
    forgetLanded(): void {
      if (!isDone) for (const name of [...stored.keys()]) if (!raw.pending(name)) stored.delete(name);
    },
    /** What storage holds. */
    under(): Map<string, unknown> {
      return withRecords(raw.entries(), stored);
    },
    /** `records` with those written. */
    over(records: Records): Map<string, unknown> {
      return withRecords(records, new Map([...stored.keys()].map((name) => [name, name === LOCKS_RECORD ? locks.over(records) : raw.get(name)])));
    },
  };
}

function withRecords(records: Iterable<[string, unknown]>, changes: Records): Map<string, unknown> {
  const out = new Map(records);
  for (const [name, record] of changes) {
    if (record === undefined) out.delete(name);
    else out.set(name, record);
  }
  return out;
}

/** What `raw` holds as `migrations` leave it, with the app's writes over that, and what of it no notice has told of yet. */
function createMigratedRecords(raw: OwnedRecordCache, migrations: readonly PrefsMigration[], locks: LockChanges) {
  const target = migrations.length;
  const own = createOwnWrites(raw, locks);
  const untold = new Map<string, RecordChange>();
  let held: Records = new Map();
  let fault: MigrationFault | undefined;
  let seen: number | undefined;
  /** Whether storage was read, and has once been without a fault. */
  let isRead = false;
  let wasGood = false;

  /** `found` at this build's version, which with no version record is what it is at already. */
  const atThisVersion = (found: Records): Records => {
    const { records, fault: why } = broughtUp(found, migrations);
    return why ? records : records.set(VERSION_RECORD, target);
  };
  /** What storage says but for the app's writes: what it last did, while a fault keeps it from being migrated. */
  const migrate = (): Records => {
    const up = broughtUp(own.under(), migrations);
    fault = up.fault;
    if (fault) return wasGood ? held : up.records;
    wasGood ||= isRead;
    // They are at this version, whatever storage says until the app writes.
    return up.records.set(VERSION_RECORD, target);
  };
  /** Reads `raw` as it is now, which may have changed ahead of its notice. */
  const upToDate = (): void => {
    const revision = raw.revision;
    const read = isRead || raw.writable;
    if (revision === seen && read === isRead) return;
    seen = revision;
    isRead = read;
    own.forgetLanded();
    const was = held;
    held = own.over(migrate());
    for (const name of new Set([...was.keys(), ...held.keys()])) {
      if (!isSame(was.get(name), held.get(name), target)) untold.set(name, { name, value: held.get(name), origin: untold.get(name)?.origin ?? 'remote' });
    }
  };
  upToDate();
  untold.clear();
  /** Has `raw` hold the locks as they are read, for the next write of them to be told from what it holds. */
  const seedLocks = (): void => {
    upToDate();
    raw.seed([[LOCKS_RECORD, held.get(LOCKS_RECORD)]]);
  };

  return {
    done: own.done,
    now(): Records {
      upToDate();
      return held;
    },
    /** Why storage can't be migrated to this build's version, where it can't. */
    fault(): MigrationFault | undefined {
      upToDate();
      return fault;
    },
    /** Whether what is read is what storage said before the fault. */
    isKept: () => wasGood,
    /** The app's own write of one, made again by `edit`, given one, on what a late first read finds. Deleting one that isn't
     *  there does nothing, once that can be told. */
    write(name: string, record: unknown, edit?: RecordEdit): void {
      upToDate();
      if (isRead && (record === undefined ? !held.has(name) : edit && Object.is(record, held.get(name)))) return;
      if (name === LOCKS_RECORD) locks.made(held, record);
      own.add(name);
      untold.set(name, { name, value: record, origin: 'local' });
      // It may be there only by an older name, and `raw` deletes only what it holds.
      if (record === undefined && !raw.has(name)) raw.seed([[name, null]]);
      if (edit) raw.edit(name, record, { key: edit.key, onto: (records) => edit.onto(atThisVersion(records)) });
      else raw.set(name, record);
    },
    editLocks(paths: readonly string[], isLocked: boolean): void {
      upToDate();
      own.add(LOCKS_RECORD);
      locks.request(paths, isLocked);
      const record = locks.over(held);
      untold.set(LOCKS_RECORD, { name: LOCKS_RECORD, value: record, origin: 'local' });
      // Even an empty list must reach the adapter's amendment to remove locks in an unread file.
      raw.set(LOCKS_RECORD, record ?? stampRecord([], target));
    },
    /** Take note of changes to storage that `raw` left out, as it is still writing those records. */
    overruled(changes: readonly [string, unknown][]): void {
      for (const [name, record] of changes) own.overrule(name, record);
      // What is read may change, though nothing `raw` holds does.
      raw.seed(changes.map(([name]) => [name, raw.get(name)]));
      if (changes.some(([name]) => name === LOCKS_RECORD)) seedLocks();
    },
    /** Take note that the app's changes to the locks landed. */
    locksLanded(): void {
      const left = locks.landed();
      if (!left || own.isDone()) return;
      own.overrule(LOCKS_RECORD, left.record);
      seedLocks();
    },
    hasWrites(): boolean {
      own.forgetLanded();
      return !own.names().next().done;
    },
    hasNews(): boolean {
      upToDate();
      return untold.size > 0;
    },
    /** What changed since this was last asked. */
    news(): RecordChange[] {
      upToDate();
      const changes = [...untold.values()];
      untold.clear();
      return changes;
    },
  };
}

/** What a layer that a person edits is opened from. */
export interface HandEditedOptions {
  prefix: string;
  /** What the layer is called, in what is warned of it. */
  layer: string;
  migrations: readonly PrefsMigration[];
  /** Opens the cache of the records as `storage` holds them. */
  open(storage: StorageAdapter): OwnedRecordCache;
}

/**
 * The cache of a layer kept in `storage`, read as `migrations` leave its records and written through. It raises a notice for each
 * of the cache under it, of the migrated records that changed, which may be none.
 *
 * Records this build can't bring to its own version are a fault, which lasts until a person puts it right: meanwhile what was
 * read before it stands, or the records as they are where nothing was, the cache is not `writable`, and what is written
 * to it waits.
 */
export function openHandEdited(storage: HandEditedStorage, { prefix, layer, migrations, open }: HandEditedOptions): OwnedRecordCache {
  const target = migrations.length;
  const locks = createLockChanges(target);
  const current = storage.amending(prefix, (found, written) => {
    const { records: now, changes, fault } = broughtUp(found, migrations);
    if (fault) throw new Error(`[prefs] the layer "${layer}" ${fault[0]}`, { cause: fault[1] });
    const amended = new Map(changes.filter(([name]) => !written.has(name)));
    if (written.has(LOCKS_RECORD)) {
      const next = locks.sending(now);
      const before = now.get(LOCKS_RECORD);
      if (written.size === 1 && changes.length === 0 && isSame(before, next, target)) {
        return [[LOCKS_RECORD, found.get(LOCKS_RECORD)]];
      }
      amended.set(LOCKS_RECORD, next);
    }
    if (found.get(VERSION_RECORD) !== target) amended.set(VERSION_RECORD, target);
    return amended;
  });
  /** Hears when a write of the locks has landed, before `raw` does. */
  const heardOf = async (key: string, write: () => Promise<void>): Promise<void> => {
    const isLocks = key === prefix + LOCKS_RECORD;
    if (isLocks) locks.begin();
    await write();
    if (isLocks) records.locksLanded();
  };
  const raw = open({
    ...current,
    set: (key, value) => heardOf(key, () => current.set(key, value)),
    delete: (key) => heardOf(key, () => current.delete(key)),
  });
  const records = createMigratedRecords(raw, migrations, locks);
  const told = createEmitter<[RecordChange[]]>();

  /** The fault last warned of, until it is put right. */
  let warned: string | undefined;
  /** Warns of a fault that has come, and sends what waited on one that has gone. Answers whether either was so. */
  const heedFault = (): boolean => {
    const [why, ...more] = records.fault() ?? [];
    const now = why && [why, ...more].map(String).join();
    if (now === warned) return false;
    const isGone = now === undefined;
    warned = now;
    if (isGone) {
      if (records.hasWrites()) void raw.flush();
    } else {
      console.warn(`[prefs] the layer "${layer}" ${why}; until that is put right ${records.isKept() ? 'what was read before stands' : 'it is read as it is'}, and nothing is saved to it`, ...more);
    }
    return true;
  };
  const cache = {
    get: (name: string) => records.now().get(name),
    set: (name: string, record: unknown) => records.write(name, record),
    edit: records.write,
    delete: (name: string) => records.write(name, undefined),
  };
  heedFault();
  raw.subscribe(() => {
    heedFault();
    told.emit(records.news());
  });
  raw.onOverruled((changes) => {
    records.overruled(changes);
    const isHeeded = heedFault();
    // `raw` took none of them, so it may raise no notice.
    if (isHeeded || records.hasNews()) raw.seed([], 'remote');
  });

  const ended = <T>(end: () => T) => (): T => {
    records.done();
    return end();
  };
  const view: OwnedRecordCache & FileLockEdits = {
    ...cache,
    [EDIT_FILE_LOCKS]: records.editLocks,
    prefix: raw.prefix,
    get revision() {
      records.now();
      return raw.revision;
    },
    get writable() {
      return raw.writable && !records.fault();
    },
    // Its own are told as `raw`'s are.
    notices: raw.notices,
    has: (name) => records.now().has(name),
    entries: (namePrefix = '') => [...records.now()].filter(([name]) => name.startsWith(namePrefix)),
    seed: raw.seed,
    subscribe: told.subscribe,
    sameStored: raw.sameStored,
    onOverruled: raw.onOverruled,
    pending: raw.pending,
    flush: raw.flush,
    read: raw.read,
    whenRead: raw.whenRead,
    close: ended(raw.close),
    stopWriting: ended(raw.stopWriting),
    detached: () => {
      const copy = raw.detached();
      const now = records.now();
      copy.seed([...copy.entries().filter(([name]) => !now.has(name)).map(([name]): [string, unknown] => [name, undefined]), ...now]);
      return copy;
    },
  };
  return view;
}

// The cache of a layer whose storage a person edits by hand. Its records are
// migrated in memory, and nothing is stored until the app writes: what was
// migrated goes along with that.

import { createEmitter } from '@weasel-js/registry';
import { cloneEqualNow, type OwnedRecordCache, type RecordChange, type StorageAdapter } from '@weasel-js/storage';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { foundLateLocks, settleLateLocks } from './lateLocks';
import { bringUp, faultOf, type MigrationFault, type PrefsMigration } from './migrated';
import { readRecord } from './stamp';

/** Whether a person edits what `storage` holds. Then no version record means the current version, and the store writes
 *  only because the app does. Such storage gives each record that is not at the current version with a stamp, as its version
 *  record alone may change under those held. */
export const isHandEdited = (storage: StorageAdapter): boolean => (storage as { handEdited?: unknown }).handEdited === true;

export interface HandEditedCache extends OwnedRecordCache {
  /** From here until what it answers is called, something writes to the cache: records this build can't bring to its own
   *  version stop it saving, as they are never to be written over. */
  written(): () => void;
  /** Warns where the records are read as stored because this build can't bring them to its version. */
  warnOfFault(): void;
}

type Records = ReadonlyMap<string, unknown>;

/** The migrated records the app's writes took with them that have not landed, the version aside. */
function createCarried(raw: OwnedRecordCache) {
  /** What each held before it was migrated. */
  const before = new Map<string, unknown>();
  /** Those the app wrote itself, which count over any edit made meanwhile, as they do in any storage. */
  const written = new Set<string>();
  const forgetLanded = (): void => {
    for (const names of [before, written]) for (const name of [...names.keys()]) if (!raw.pending(name)) names.delete(name);
  };
  return {
    take(names: Iterable<string>): void {
      forgetLanded();
      for (const name of names) if (name !== VERSION_RECORD && !before.has(name)) before.set(name, raw.get(name));
    },
    write(name: string): void {
      before.delete(name);
      written.add(name);
    },
    /** What to store instead, where a person changed records to `edited` while these were on their way: what `migrate` makes
     *  of them as edited. */
    corrected(edited: Records, migrate: (records: [string, unknown][]) => Records): [string, unknown][] {
      forgetLanded();
      if (![...edited.keys()].some((name) => before.has(name))) return [];
      for (const name of before.keys()) if (edited.has(name)) before.set(name, edited.get(name));
      const next = migrate([...before].filter(([, record]) => record !== undefined));
      // One it holds that was not migrated is newer than what is.
      const names = [...new Set([...before.keys(), ...next.keys()])].filter((name) => !written.has(name) && (before.has(name) || !raw.has(name)));
      for (const name of names) if (!before.has(name)) before.set(name, undefined);
      return names.map((name) => [name, next.get(name)]);
    },
  };
}

/** Whether two records say the same, one with no stamp being at version `target`. */
function isSame(a: unknown, b: unknown, target: number): boolean {
  if (a === undefined || b === undefined) return a === b;
  const [x, y] = [readRecord(a, target), readRecord(b, target)];
  return x.at === y.at && cloneEqualNow(x.value, y.value);
}

/** What `raw` holds as `migrations` leave it, and what of that no notice has told of yet. */
function createMigratedRecords(raw: OwnedRecordCache, migrations: readonly PrefsMigration[]) {
  const target = migrations.length;
  const untold = new Map<string, RecordChange>();
  let held: Records = new Map();
  let due: [string, unknown][] = [];
  let fault: MigrationFault | undefined;
  let seen: number | undefined;
  /** Several records of `raw` are being changed, and are not to be read until all have. */
  let isPartway = false;

  const versionNow = (): unknown => (raw.has(VERSION_RECORD) ? raw.get(VERSION_RECORD) : target);
  /** Migrates what `raw` holds now, which may have changed ahead of its notice. */
  const upToDate = (): void => {
    if (isPartway || raw.revision === seen) return;
    seen = raw.revision;
    const was = held;
    const up = bringUp(raw.entries(), versionNow(), migrations);
    // They are at this version, whatever `raw` is still to be told.
    if (!up.fault) up.records.set(VERSION_RECORD, target);
    ({ records: held, changes: due, fault } = up);
    for (const name of new Set([...was.keys(), ...held.keys()])) {
      if (!isSame(was.get(name), held.get(name), target)) untold.set(name, { name, value: held.get(name), origin: untold.get(name)?.origin ?? 'remote' });
    }
  };
  upToDate();
  untold.clear();

  return {
    versionNow,
    now(): Records {
      upToDate();
      return held;
    },
    /** What bringing `raw` up to date changes, which the app's next write takes with it. */
    due(): readonly [string, unknown][] {
      upToDate();
      return due;
    },
    /** Why they are as `raw` holds them, where this build can't migrate them. */
    fault(): MigrationFault | undefined {
      upToDate();
      return fault;
    },
    /** Puts `changes` in `raw` together: a notice of one before the last says nothing of the rest. */
    put(changes: readonly (readonly [string, unknown])[]): void {
      // Deleting what is not there raises no notice, and the last of these has to.
      changes.filter(([name, record]) => record !== undefined || raw.has(name)).forEach(([name, record], i, { length }) => {
        isPartway = i < length - 1;
        raw.set(name, record);
      });
    },
    /** The app's own write of one. */
    write(name: string, record: unknown): void {
      untold.set(name, { name, value: record, origin: 'local' });
      raw.set(name, record);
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

/** `raw`, the cache of the layer called `layer`, read as `migrations` leave its records and written through. It raises a notice
 *  for each of `raw`'s, of the migrated records that changed, which may be none. */
export function handEditedCache(raw: OwnedRecordCache, layer: string, migrations: readonly PrefsMigration[]): HandEditedCache {
  const target = migrations.length;
  const told = createEmitter<[RecordChange[]]>();
  const records = createMigratedRecords(raw, migrations);
  const carried = createCarried(raw);
  let isWritten = false;
  /** Something was written before `raw` was read. */
  let isEarly = false;

  const said = new Set<string>();
  const heed = ([why, ...more]: MigrationFault): void => {
    const text = `[prefs] the layer "${layer}" ${why}; ${isWritten ? 'reading it as it is, and saving nothing to it' : 'reading it as it is'}`;
    if (!said.has(text)) console.warn(text, ...more);
    said.add(text);
    if (isWritten) raw.stopWriting();
  };
  const warnOfFault = (): void => {
    const fault = records.fault();
    if (fault) heed(fault);
  };

  /** Puts what is migrated in `raw`, to go to storage with the write that calls for it. */
  const carry = (): void => {
    isEarly = !raw.writable;
    if (isEarly || records.fault()) return;
    const changes = [...(raw.get(VERSION_RECORD) === target ? [] : [[VERSION_RECORD, target] as const]), ...records.due()];
    carried.take(changes.map(([name]) => name));
    records.put(changes);
  };
  const set = (name: string, record: unknown): void => {
    if (record === undefined && raw.writable && !records.now().has(name)) return;
    carry();
    carried.write(name);
    records.write(name, record);
  };

  raw.subscribe(() => {
    warnOfFault();
    // Read at last: what was written before goes with what is migrated.
    if (isEarly && raw.writable) carry();
    told.emit(records.news());
  });
  raw.onOverruled((changes) => {
    const edited = new Map(changes);
    const version = edited.get(VERSION_RECORD);
    const newer = version === undefined ? undefined : faultOf(version, target);
    if (newer) return heed(newer);
    if (edited.get(LOCKS_RECORD) !== undefined) foundLateLocks(raw, edited.get(LOCKS_RECORD), migrations, version ?? records.versionNow());
    // One being migrated was edited: the edit counts, though what was migrated without it is on its way.
    const corrected = carried.corrected(edited, (entries) => bringUp(entries, target, migrations).records);
    records.put(corrected.filter(([name, record]) => !isSame(raw.get(name), record, target)));
  });
  const locksHeld = { get: (name: string) => records.now().get(name), set, delete: (name: string) => set(name, undefined) };
  void raw.whenRead().then(() => {
    // A file with nothing in it raises no notice.
    if (isEarly && raw.writable) carry();
    // Sent at once: a list without the stored ones may be on its way.
    if (settleLateLocks(locksHeld, target)) void raw.flush();
  });

  return {
    prefix: raw.prefix,
    get revision() {
      records.now();
      return raw.revision;
    },
    get writable() {
      return raw.writable;
    },
    // Its own are told as `raw`'s are.
    notices: raw.notices,
    has: (name) => records.now().has(name),
    get: locksHeld.get,
    entries: (namePrefix = '') => [...records.now()].filter(([name]) => name.startsWith(namePrefix)),
    set,
    delete: locksHeld.delete,
    seed: raw.seed,
    subscribe: told.subscribe,
    sameStored: raw.sameStored,
    onOverruled: raw.onOverruled,
    pending: raw.pending,
    flush: raw.flush,
    read: raw.read,
    whenRead: raw.whenRead,
    close: raw.close,
    stopWriting: raw.stopWriting,
    detached: () => {
      const copy = raw.detached();
      const now = records.now();
      copy.seed([...copy.entries().filter(([name]) => !now.has(name)).map(([name]): [string, unknown] => [name, undefined]), ...now]);
      return copy;
    },
    written: () => {
      isWritten = true;
      warnOfFault();
      return () => {
        isWritten = false;
      };
    },
    warnOfFault,
  };
}

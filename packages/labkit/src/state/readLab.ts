import { isPlainObject } from '@weasel-js/registry';
import type { OwnedRecordCache, StorageAdapter } from '@weasel-js/storage';
import {
  CURRENT_DOCUMENT_VERSION,
  deleteConfirmed,
  emptyDocument,
  holdsWritten,
  labDocumentKey,
  legacyKeys,
  MIGRATIONS,
  normalizeDocument,
  parseStored,
  quarantineDocument,
  quarantineKey,
  readLegacyDocument,
  runMigrations,
} from './document';
import {
  documentOfRecords,
  LAYOUT_RECORD,
  type LabMeta,
  labPrefix,
  META_RECORD,
  parseRecordName,
  recordsOfDocument,
} from './labRecords';
import { holdRecords } from './labStorage';
import type { OpenLabStoreOptions } from './openLabStore';
import { ownCopy } from './sharedRecords';
import type { LabDocument, LabMode } from './types';

/** A stored lab as opening reads it: its document, and each trial's stored order. */
export interface ReadLab {
  doc: LabDocument;
  orders: Map<string, number>;
  hasStoredMode: boolean;
  /** Records to write once the store is bound, so storage holds the lab as it was read. */
  rewrite?: [string, unknown][];
}

function emptyLab(mode: LabMode): ReadLab {
  return { doc: emptyDocument(mode), orders: new Map(), hasStoredMode: false };
}

function ordersOf(doc: LabDocument): Map<string, number> {
  return new Map(doc.trials.map((t, i) => [t.id, i]));
}

/** Read the lab `records` hold, folding storage from before records existed into them. */
export async function readLab(
  options: OpenLabStoreOptions,
  records: OwnedRecordCache,
): Promise<ReadLab> {
  const mode = options.initialMode ?? 'auto';
  if (!records.writable) return emptyLab(mode);

  const joined = documentOfRecords(ownEntries(records));
  if (!joined) {
    if (!(await foldAliased(options, records))) return emptyLab(mode);
    return foldOldStorage(options, records);
  }
  return labOfJoined(joined, mode, records);
}

/** The records as this lab's own copies: another lab open on them holds the cache's. */
function ownEntries(records: OwnedRecordCache): [string, unknown][] {
  return records.entries().map(([name, value]) => [name, ownCopy(value)]);
}

/** The lab records joined into `joined` hold, migrated; empty, with writing stopped, when they will not migrate. */
function labOfJoined(
  joined: NonNullable<ReturnType<typeof documentOfRecords>>,
  mode: LabMode,
  records: OwnedRecordCache,
): ReadLab {
  const outcome = runMigrations(joined.doc, MIGRATIONS, CURRENT_DOCUMENT_VERSION);
  if (outcome.ok) {
    const doc = normalizeDocument(outcome.doc, mode);
    // Stored in the new shape and stamped with the new version, so a tab on the older labkit stops writing.
    const rewrite = outcome.migrated ? recordsOfDocument(doc, joined.orders) : undefined;
    return { doc, orders: joined.orders, hasStoredMode: true, ...(rewrite ? { rewrite } : {}) };
  }
  const why =
    outcome.reason === 'future' ? 'are from a newer version of labkit' : 'failed to migrate';
  console.warn(`[labkit] lab records ${why}; starting empty and leaving them alone`, outcome.error);
  records.stopWriting();
  return emptyLab(mode);
}

/** The records a first write left without the meta it writes last, as a current lab whose meta is
 *  written at binding; the empty lab when there are none. */
function labWithoutMeta(records: OwnedRecordCache, mode: LabMode): ReadLab {
  const held = records.entries().some(([name]) => {
    const kind = parseRecordName(name)?.kind;
    return kind !== undefined && kind !== 'value';
  });
  const meta: [string, unknown] = [
    META_RECORD,
    { version: CURRENT_DOCUMENT_VERSION, mode } satisfies LabMeta,
  ];
  const joined = held ? documentOfRecords([...ownEntries(records), meta]) : null;
  if (!joined) return emptyLab(mode);
  return { ...labOfJoined(joined, mode, records), hasStoredMode: false, rewrite: [meta] };
}

/** Fold every old lab whose keys, never encoded, sit among this one's records into records of its own, and forget
 *  them here: `lk:a%3Ab:layout` is both the layout of lab `a:b` and the old one of lab `a%3Ab`. Answers false, with
 *  writing stopped, where one could not be moved. */
async function foldAliased(
  { storage, storageKey }: OpenLabStoreOptions,
  records: OwnedRecordCache,
): Promise<boolean> {
  for (const at of aliasedAt(records, storageKey)) {
    const alias = records.prefix.slice('lk:'.length) + at;
    const theirKey = alias.slice(0, -1);
    if (!(await foldOther(storage, theirKey))) {
      console.warn(
        `[labkit] could not move the old storage of lab "${theirKey}" out of the records of "${storageKey}"; not persisting`,
      );
      records.stopWriting();
      return false;
    }
    records.seed([...OLD_BUCKETS, 'doc'].map((bucket) => [at + bucket, undefined]));
  }
  return true;
}

const OLD_BUCKETS = ['workspaces', 'saves', 'layout', 'theme'];

/** Where among `records`' names an old lab's keys sit: what goes before the bucket in each. Its tiles, or its one
 *  document, tell it from a trial or snapshot whose id is a bucket's name. A layout alone is this lab's own. */
function aliasedAt(records: OwnedRecordCache, storageKey: string): string[] {
  const found: string[] = [];
  // Straight under the prefix are this lab's own old keys, unless its key was encoded. Only a layout is then at risk.
  const encoded = records.prefix !== `lk:${storageKey}:`;
  if (encoded && records.has('workspaces') && records.has(LAYOUT_RECORD)) found.push('');
  for (const at of ['trial:', 'save:']) {
    const tiles = records.has(`${at}workspaces`);
    if (
      (tiles && !isPlainObject(parseStored(records.get(`${at}workspaces`)))) ||
      isOldDocument(parseStored(records.get(`${at}doc`)))
    ) {
      found.push(at);
    }
  }
  return found;
}

/** Whether `value` is a version-3 document or older, rather than a trial or snapshot, which has no version. */
function isOldDocument(value: unknown): boolean {
  return isPlainObject(value) && typeof value.version === 'number' && !('id' in value);
}

/** Fold the old lab under `storageKey` into its records and delete its old keys; whether both are confirmed. */
async function foldOther(storage: StorageAdapter, storageKey: string): Promise<boolean> {
  const prefix = labPrefix(storageKey);
  try {
    const theirs = await holdRecords(storage, prefix);
    await readLab({ storage, storageKey }, theirs);
    const usable = theirs.writable;
    const sent = await theirs.close();
    // Storage is asked, not the cache: a fold writes meta there only once every other record has read back.
    if (!usable || !sent || (await storage.get(prefix + META_RECORD)) === undefined) return false;
  } catch {
    return false;
  }
  return deleteConfirmed(storage, [labDocumentKey(storageKey), ...legacyKeys(storageKey)]);
}

/** Run `fold` holding the exclusive Web Lock `name`, so two tabs opening one lab fold its old storage one at a
 *  time. Where there are no Web Locks (an insecure context, jsdom) it runs unlocked, and two folds can still meet. */
function exclusively<T>(name: string, fold: () => Promise<T>): Promise<T> {
  const locks: LockManager | undefined =
    typeof navigator === 'undefined' ? undefined : (navigator.locks as LockManager | undefined);
  return locks ? (locks.request(name, { mode: 'exclusive' }, () => fold()) as Promise<T>) : fold();
}

/** Fold a version-3 document, or the four keys before it, into records, under a lock named for the records. The
 *  old keys are deleted only once every record has been read back. */
function foldOldStorage(options: OpenLabStoreOptions, records: OwnedRecordCache): Promise<ReadLab> {
  return exclusively(`labkit:fold:${records.prefix}`, async () => {
    // The open that held the lock before this one has folded and deleted the old keys: what it wrote stands.
    const done = await foldedElsewhere(options.storage, records, options.initialMode ?? 'auto');
    return done ?? foldOldStorageNow(options, records);
  });
}

async function foldOldStorageNow(
  options: OpenLabStoreOptions,
  records: OwnedRecordCache,
): Promise<ReadLab> {
  const { storage, storageKey } = options;
  const mode = options.initialMode ?? 'auto';
  // An old key that is also one of this lab's record names: the layout bucket is the layout record when the
  // storage key needs no encoding. It holds a live record unless another old bucket says the lab is old.
  const ownRecord = (key: string): boolean =>
    key.startsWith(records.prefix) && parseRecordName(key.slice(records.prefix.length)) !== null;

  let raw: unknown;
  let oldKeys: string[];
  let theirs: Set<string>;
  try {
    theirs = await othersRecords(
      storage,
      [labDocumentKey(storageKey), quarantineKey(storageKey), ...legacyKeys(storageKey)],
      records.prefix,
    );
    const get = (key: string): Promise<unknown> =>
      theirs.has(key) ? Promise.resolve(undefined) : storage.get(key);
    const stored = await get(labDocumentKey(storageKey));
    if (stored !== undefined) {
      raw = stored;
      oldKeys = [labDocumentKey(storageKey)];
    } else {
      const legacy = legacyKeys(storageKey).filter((key) => !theirs.has(key));
      const values = new Map<string, unknown>();
      for (const key of legacy) values.set(key, await storage.get(key));
      const present = legacy.filter((key) => values.get(key) !== undefined);
      if (present.every(ownRecord)) return labWithoutMeta(records, mode);
      raw = await readLegacyDocument(async (key) => values.get(key), storageKey, mode);
      oldKeys = legacy;
      if (raw === null) return labWithoutMeta(records, mode);
    }
  } catch (error) {
    console.warn(
      `[labkit] could not read the old storage for "${storageKey}"; not persisting`,
      error,
    );
    records.stopWriting();
    return emptyLab(mode);
  }

  const setAside = async (value: unknown, why: string, error?: unknown): Promise<ReadLab> => {
    const quarantined =
      !theirs.has(quarantineKey(storageKey)) &&
      (await quarantineDocument(storage, storageKey, value));
    if (!quarantined) {
      console.warn(
        `[labkit] ${why} and could not be quarantined; leaving it in place and not persisting`,
        error,
      );
      records.stopWriting();
      return emptyLab(mode);
    }
    console.warn(
      `[labkit] ${why}; quarantined it and opening whatever records the lab already holds`,
      error,
    );
    await deleteConfirmed(
      storage,
      oldKeys.filter((key) => !ownRecord(key)),
    );
    // Records an interrupted fold wrote are recovered, as a first write left without meta is, with the meta
    // written at binding, so this open, the next and another tab all read the same lab.
    return labWithoutMeta(records, mode);
  };

  const parsed = parseStored(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return setAside(raw, 'lab document is unparseable');
  }
  const outcome = runMigrations(
    parsed as Record<string, unknown>,
    MIGRATIONS,
    CURRENT_DOCUMENT_VERSION,
  );
  if (!outcome.ok) {
    if (outcome.reason === 'future') {
      console.warn(
        '[labkit] lab document is from a newer version of labkit; starting empty and leaving it alone',
      );
      records.stopWriting();
      return emptyLab(mode);
    }
    return setAside(parsed, 'lab document failed to migrate', outcome.error);
  }

  const done = await foldedElsewhere(storage, records, mode);
  if (done) return done;
  const doc = normalizeDocument(outcome.doc, mode);
  const entries = recordsOfDocument(doc);
  records.seed(entries);
  if (await writeConfirmed(storage, records.prefix, entries)) {
    // The old layout bucket and the layout record share a key when the storage
    // key needs no encoding.
    const written = new Set(entries.map(([name]) => records.prefix + name));
    await deleteConfirmed(
      storage,
      oldKeys.filter((key) => !written.has(key)),
    );
  } else {
    // Writing on would put down records with no meta beside them, which the next open folds
    // the old storage over.
    console.warn(
      `[labkit] keeping the old storage for "${storageKey}": could not confirm its records were written; not persisting`,
    );
    records.stopWriting();
  }
  return { doc, orders: ordersOf(doc), hasStoredMode: true };
}

/** The lab another open folded while this one read the old storage, which it wrote meta for last:
 *  what it wrote, and what was edited since, stands. Null while there is no meta. */
async function foldedElsewhere(
  storage: StorageAdapter,
  records: OwnedRecordCache,
  mode: LabMode,
): Promise<ReadLab | null> {
  const { prefix } = records;
  // A lab sharing these records holds edits storage may not have yet.
  const shared = (): ReadLab | null => {
    const held = documentOfRecords(ownEntries(records));
    return held && labOfJoined(held, mode, records);
  };
  try {
    const meta = await storage.get(prefix + META_RECORD);
    const folded = shared();
    if (folded || meta === undefined) return folded;
    const entries = (await storage.list(prefix)).map(([key, value]): [string, unknown] => [
      key.slice(prefix.length),
      value,
    ]);
    const since = shared();
    if (since) return since;
    const joined = documentOfRecords(entries);
    if (!joined) return null;
    records.seed(entries);
    return labOfJoined(joined, mode, records);
  } catch {
    return null;
  }
}

/** Which of `keys`, a lab's keys from before records, are another lab's live records: `lk:<E>:<name>`,
 *  where `E` is not this lab's encoded key, `name` is a record name, and `lk:<E>:meta` is stored. The
 *  old keys were never encoded, so a storage key holding `:` or `%` can name one. */
async function othersRecords(
  storage: StorageAdapter,
  keys: string[],
  prefix: string,
): Promise<Set<string>> {
  const theirs = new Set<string>();
  for (const key of keys) {
    const end = key.indexOf(':', 'lk:'.length);
    if (!key.startsWith('lk:') || end < 0) continue;
    const owner = key.slice(0, end + 1);
    if (owner === prefix || !parseRecordName(key.slice(owner.length))) continue;
    if ((await storage.get(owner + META_RECORD)) !== undefined) theirs.add(key);
  }
  return theirs;
}

/** Write `entries` and read every one back; `meta`, which says the records are whole, goes down
 *  only once every other record has read back. */
async function writeConfirmed(
  storage: StorageAdapter,
  prefix: string,
  entries: [string, unknown][],
): Promise<boolean> {
  const body = entries.filter(([name]) => name !== META_RECORD);
  const meta = entries.filter(([name]) => name === META_RECORD);
  try {
    return (
      (await writeReadBack(storage, prefix, body)) && (await writeReadBack(storage, prefix, meta))
    );
  } catch {
    return false;
  }
}

async function writeReadBack(
  storage: StorageAdapter,
  prefix: string,
  entries: [string, unknown][],
): Promise<boolean> {
  for (const [name, value] of entries) await storage.set(prefix + name, value);
  const back = new Map(await storage.list(prefix));
  for (const [name, value] of entries) {
    if (!(await holdsWritten(storage, value, back.get(prefix + name)))) return false;
  }
  return true;
}

import { createPart, getOwn, isPlainObject } from '@weasel-js/registry';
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

const foldingOn = createPart((_storage: StorageAdapter) => new Map<string, Promise<ReadLab>>());

/** Read the lab `records` hold, folding storage from before records existed into them. */
export async function readLab(
  options: OpenLabStoreOptions,
  records: OwnedRecordCache,
): Promise<ReadLab> {
  const mode = options.initialMode ?? 'auto';
  const folds = foldingOn(options.storage);
  const pending = folds.get(records.prefix);
  if (pending) await pending;
  if (!pending && !records.writable) return emptyLab(mode);

  const joined = documentOfRecords(ownEntries(records));
  if (joined) return labOfJoined(joined, mode, records);
  if (!records.writable) return emptyLab(mode);

  const fold = async () =>
    (await foldAliased(options, records)) ? foldOldStorage(options, records) : emptyLab(mode);
  const underway = fold();
  folds.set(records.prefix, underway);
  try {
    return await underway;
  } finally {
    folds.delete(records.prefix);
  }
}

/** The records as this lab's own copies: another lab open on them holds the cache's. */
function ownEntries(records: OwnedRecordCache): [string, unknown][] {
  return copyEntries(records.entries());
}

function copyEntries(entries: [string, unknown][]): [string, unknown][] {
  return entries.map(([name, value]) => [name, ownCopy(value)]);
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
    const rewrite = outcome.migrated
      ? copyEntries(recordsOfDocument(doc, joined.orders))
      : undefined;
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
  const groups =
    records.prefix === `lk:${storageKey}:` ? ['trial:', 'save:'] : ['', 'trial:', 'save:'];
  for (const at of groups) {
    const theirKey = (records.prefix.slice('lk:'.length) + at).slice(0, -1);
    const old = legacyEntries(theirKey, records.prefix, false, (key) =>
      records.get(key.slice(records.prefix.length)),
    );
    if (old.size === 0) continue;
    if (!(await foldOther(storage, theirKey, [...old.keys()]))) {
      console.warn(
        `[labkit] could not move the old storage of lab "${theirKey}" out of the records of "${storageKey}"; not persisting`,
      );
      records.stopWriting();
      return false;
    }
    records.seed([...old.keys()].map((key) => [key.slice(records.prefix.length), undefined]));
  }
  return true;
}

/** Old buckets under a lab's literal key, with records belonging to the encoded prefix removed. */
function legacyEntries(
  storageKey: string,
  owner: string,
  hasMeta: boolean,
  get: (key: string) => unknown,
): Map<string, unknown> {
  const buckets = legacyKeys(storageKey);
  const entries = new Map<string, unknown>();
  const overlapsLayout = buckets.find((key) => key === owner + LAYOUT_RECORD);
  for (const key of [...buckets, labDocumentKey(storageKey)]) {
    const value = get(key);
    if (value === undefined) continue;
    const record = parseRecordName(key.slice(owner.length));
    if (key.startsWith(owner)) {
      if (
        (record?.kind === 'trial' || record?.kind === 'save') &&
        isPlainObject(value) &&
        getOwn(value, 'id') === record.id &&
        typeof getOwn(value, 'instrumentName') === 'string'
      )
        continue;
      if (key === overlapsLayout && isPlainObject(value)) continue;
    }
    entries.set(key, value);
  }
  // An object alone at a shared layout key belongs to the current records.
  if (overlapsLayout && !hasMeta && buckets.some((key) => entries.has(key))) {
    const layout = get(overlapsLayout);
    if (layout !== undefined) entries.set(overlapsLayout, layout);
  }
  return entries;
}

/** Fold the old lab under `storageKey` into its records and delete its old keys; whether both are confirmed. */
async function foldOther(
  storage: StorageAdapter,
  storageKey: string,
  oldKeys: string[],
): Promise<boolean> {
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
  return deleteConfirmed(storage, oldKeys);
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
  let raw: unknown;
  let oldKeys: string[];
  let quarantineAvailable: boolean;
  try {
    const document = labDocumentKey(storageKey);
    const quarantine = quarantineKey(storageKey);
    const values = new Map<string, unknown>();
    for (const key of [document, ...legacyKeys(storageKey)])
      values.set(key, await storage.get(key));
    const owner = document.slice(0, document.indexOf(':', 'lk:'.length) + 1);
    const hasMeta =
      owner !== records.prefix && (await storage.get(owner + META_RECORD)) !== undefined;
    quarantineAvailable = !hasMeta || !parseRecordName(quarantine.slice(owner.length));
    const old = legacyEntries(storageKey, owner, hasMeta, (key) => values.get(key));
    const stored = old.get(document);
    if (stored !== undefined) {
      raw = stored;
      oldKeys = [document];
    } else {
      raw = await readLegacyDocument(async (key) => old.get(key), storageKey, mode);
      oldKeys = [...old.keys()];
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
      quarantineAvailable && (await quarantineDocument(storage, storageKey, value));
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
    await deleteConfirmed(storage, oldKeys);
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
  records.seed(copyEntries(entries));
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
    records.seed(copyEntries(entries));
    return labOfJoined(joined, mode, records);
  } catch {
    return null;
  }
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

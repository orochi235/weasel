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
  readLegacyDocument,
  runMigrations,
} from './document';
import { documentOfRecords, type LabMeta, META_RECORD, recordsOfDocument } from './labRecords';
import type { OpenLabStoreOptions } from './openLabStore';
import type { LabDocument, LabMode } from './types';

/** A stored lab as opening reads it: its document, and each trial's stored order. */
export interface ReadLab {
  doc: LabDocument;
  orders: Map<string, number>;
}

function emptyLab(mode: LabMode): ReadLab {
  return { doc: emptyDocument(mode), orders: new Map() };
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

  const joined = documentOfRecords(records.entries());
  if (!joined) return foldOldStorage(options, records);

  const outcome = runMigrations(joined.doc, MIGRATIONS, CURRENT_DOCUMENT_VERSION);
  if (outcome.ok) {
    return { doc: normalizeDocument(outcome.doc, mode), orders: joined.orders };
  }
  const why =
    outcome.reason === 'future' ? 'are from a newer version of labkit' : 'failed to migrate';
  console.warn(`[labkit] lab records ${why}; starting empty and leaving them alone`, outcome.error);
  records.stopWriting();
  return emptyLab(mode);
}

/** Fold a version-3 document, or the four keys before it, into records. The
 *  old keys are deleted only once every record has been read back. */
async function foldOldStorage(
  options: OpenLabStoreOptions,
  records: OwnedRecordCache,
): Promise<ReadLab> {
  const { storage, storageKey } = options;
  const mode = options.initialMode ?? 'auto';

  let raw: unknown;
  let oldKeys: string[];
  try {
    const stored = await storage.get(labDocumentKey(storageKey));
    if (stored !== undefined) {
      raw = stored;
      oldKeys = [labDocumentKey(storageKey)];
    } else {
      raw = await readLegacyDocument((key) => storage.get(key), storageKey, mode);
      oldKeys = legacyKeys(storageKey);
      if (raw === null) return emptyLab(mode);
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
    if (await quarantineDocument(storage, storageKey, value)) {
      console.warn(`[labkit] ${why}; quarantined it and starting empty`, error);
      await deleteConfirmed(storage, oldKeys);
      records.set(META_RECORD, { version: CURRENT_DOCUMENT_VERSION, mode } satisfies LabMeta);
    } else {
      console.warn(
        `[labkit] ${why} and could not be quarantined; leaving it in place and not persisting`,
        error,
      );
      records.stopWriting();
    }
    return emptyLab(mode);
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
  return { doc, orders: ordersOf(doc) };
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

import { openSessionRecords } from '@weasel-js/editor';
import { createIndexedDbAdapter, type IndexedDbAdapter, type RecordCache } from '@weasel-js/storage';
import { DOC_KEY, FILENAME_KEY } from './docPersistence';
import { LS_KEY, SCENE_HISTORY_KEY } from './sceneLoading';
import { holdSessionRecords } from './sessionRecords';

let opening: Promise<RecordCache | undefined> | null = null;
/** What the session's records are kept in, whose connection closes with them. */
let storage: IndexedDbAdapter | undefined;

/**
 * Open draw's session in IndexedDB, once per page, and resolve when its records can be read: draw's loads read them
 * synchronously from then on. A newer session in `localStorage` is moved across (`openSessionRecords`). Resolves
 * `undefined`, leaving the session in `localStorage`, where IndexedDB will not open.
 */
export function openSession(database = 'weaseldraw'): Promise<RecordCache | undefined> {
  return (opening ??= open(database));
}

async function open(database: string): Promise<RecordCache | undefined> {
  const adapter = createIndexedDbAdapter({ database });
  const records = await openSessionRecords({
    storage: adapter,
    primaryKey: LS_KEY,
    dependentKeys: [SCENE_HISTORY_KEY, DOC_KEY, FILENAME_KEY],
  });
  if (records) {
    storage = adapter;
    holdSessionRecords(records);
  } else adapter.close();
  return records;
}

/** Close the session {@link openSession} opened and forget it, so the next call opens again. For tests. */
export async function closeSession(): Promise<void> {
  const records = await opening;
  opening = null;
  holdSessionRecords(undefined);
  const adapter = storage;
  storage = undefined;
  await records?.close();
  adapter?.close();
}

import { openSessionRecords } from '@weasel-js/editor';
import { createIndexedDbAdapter, type RecordCache } from '@weasel-js/storage';
import { DOC_KEY, FILENAME_KEY } from './docPersistence';
import { LS_KEY, SCENE_HISTORY_KEY } from './sceneLoading';
import { holdSessionRecords } from './sessionRecords';

let opening: Promise<RecordCache | undefined> | null = null;

/**
 * Open draw's session in IndexedDB, once per page, and resolve when its records can be read: draw's loads read them
 * synchronously from then on. A newer session in `localStorage` is moved across (`openSessionRecords`). Resolves
 * `undefined`, leaving the session in `localStorage`, where IndexedDB will not open.
 */
export function openSession(database = 'weaseldraw'): Promise<RecordCache | undefined> {
  return (opening ??= open(database));
}

async function open(database: string): Promise<RecordCache | undefined> {
  const records = await openSessionRecords({
    storage: createIndexedDbAdapter({ database }),
    primaryKey: LS_KEY,
    dependentKeys: [SCENE_HISTORY_KEY, DOC_KEY, FILENAME_KEY],
  });
  if (records) holdSessionRecords(records);
  return records;
}

/** Close the session {@link openSession} opened and forget it, so the next call opens again. For tests. */
export async function closeSession(): Promise<void> {
  const records = await opening;
  opening = null;
  holdSessionRecords(undefined);
  await records?.close();
}

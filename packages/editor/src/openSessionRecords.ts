import { localStorageAdapter, openRecords, type OwnedRecordCache, type RecordCache, type StorageAdapter } from '@weasel-js/storage';
import { writeSession } from './sessionStore';
import { savedAtOf } from './useSessionPersistence';

/** Where `openSessionRecords` opens a session, and the keys that make it up. */
export interface OpenSessionOptions {
  /** Where the session is kept, such as `createIndexedDbAdapter({ database })`. */
  storage: StorageAdapter;
  /** What the records' names are stored under in `storage`, as `openRecords` takes it. Defaults to none. */
  prefix?: string;
  /** The scene's key: its entry's `savedAt` stamp ({@link savedAtOf}) says which copy of the session is newer. */
  primaryKey: string;
  /** The keys of the entries saved beside the scene, such as its undo stack. */
  dependentKeys?: readonly string[];
  /** Where the session was kept before, or is kept where `storage` will not open, each entry under its key as
   *  `readStored` keeps it without records. Defaults to `localStorage`. */
  fallback?: StorageAdapter;
  /** Where a scene found in `fallback` is kept when it lost without being known to be the older: it has no stamp,
   *  and differs. Defaults to `<primaryKey>:set-aside`; one set aside before keeps it, and the next takes `:2`, `:3`
   *  and on after it. */
  setAsideKey?: string;
}

/**
 * Open the session in `storage` and resolve when its records can be read, each entry under its key. A session in
 * `fallback` newer than the one in `storage` is moved across, as it is after a visit where `storage` would not open,
 * and removed from `fallback` once it has landed or lost. Resolves `undefined`, leaving the session in `fallback`,
 * where `storage` will not open or cannot be written, the newer session's move included. The scene entries' stamps decide: the later stamp wins, a
 * stamped copy beats an unstamped one, and the copy in `storage` wins a tie or when neither is stamped. A losing
 * `fallback` scene with no stamp is kept under `setAsideKey` before it goes, unless it is the same scene.
 */
export async function openSessionRecords(options: OpenSessionOptions): Promise<RecordCache | undefined> {
  let records: OwnedRecordCache | undefined;
  try {
    records = await openRecords({ storage: options.storage, prefix: options.prefix ?? '' });
    if (records.writable && (await moveFromFallback(records, options))) return records;
    await giveUp(records);
    return undefined;
  } catch (error) {
    console.warn('weasel: the session would not open; keeping it where it was', error);
    if (records) await giveUp(records).catch(() => {});
    return undefined;
  }
}

async function giveUp(records: OwnedRecordCache): Promise<void> {
  records.stopWriting();
  await records.close();
}

/** Answers false when a newer session in `fallback` failed to move in, so `records` holds the older one. */
async function moveFromFallback(records: RecordCache, options: OpenSessionOptions): Promise<boolean> {
  const { primaryKey, dependentKeys = [], fallback = localStorageAdapter } = options;
  const found = await readFallback(fallback, [primaryKey, ...dependentKeys]);
  const primary = found.find(([key]) => key === primaryKey);
  // Dependents with no scene beside them belong to no session: moving them would load them beside another one.
  if (!primary) {
    await clearFallback(fallback, found);
    return true;
  }
  const dependents = found.filter((entry) => entry !== primary);
  if (records.has(primaryKey)) {
    const kept = records.get(primaryKey);
    if (!fallbackIsNewer(kept, primary[1])) {
      const setAsideKey = options.setAsideKey ?? `${primaryKey}:set-aside`;
      if (savedAtOf(primary[1]) === undefined && !records.sameStored(kept, primary[1]) && !(await setAside(records, setAsideKey, primary[1]))) return true;
      await clearFallback(fallback, found);
      return true;
    }
  }
  // What `storage` holds goes whole, inside the write so a failed one puts it back: an undo stack left from it
  // would load beside the other scene.
  const stale = dependentKeys.filter((key) => records.has(key) && !found.some(([k]) => k === key)).map((key) => [key, undefined] as const);
  if (!(await writeSession(primary, [...dependents, ...stale], records))) return false;
  if (found.every(([key]) => records.has(key) && !records.pending(key))) await clearFallback(fallback, found);
  return true;
}

async function readFallback(fallback: StorageAdapter, keys: readonly string[]): Promise<[string, unknown][]> {
  const found: [string, unknown][] = [];
  for (const key of keys) {
    try {
      const value = await fallback.get(key);
      if (value !== undefined) found.push([key, value]);
    } catch { /* blocked: nothing to move */ }
  }
  return found;
}

async function clearFallback(fallback: StorageAdapter, found: readonly [string, unknown][]): Promise<void> {
  for (const [key] of found) {
    try {
      await fallback.delete(key);
    } catch { /* left behind: the stamps settle it next time */ }
  }
}

/** Keep `scene` under `key`, or `key:2`, `key:3` and on when an earlier scene holds it, and answer whether it landed. */
async function setAside(records: RecordCache, base: string, scene: unknown): Promise<boolean> {
  let key = base;
  for (let n = 2; records.has(key); n++) {
    if (records.sameStored(records.get(key), scene)) return true;
    key = `${base}:${n}`;
  }
  records.set(key, scene);
  await records.flush();
  return records.has(key) && !records.pending(key);
}

/** Whether the scene `fallback` holds was saved after the one in `storage`. A stamped copy was saved by a build that
 *  stamps, after every unstamped one. */
function fallbackIsNewer(inRecords: unknown, inFallback: unknown): boolean {
  const local = savedAtOf(inFallback);
  if (local === undefined) return false;
  const kept = savedAtOf(inRecords);
  return kept === undefined || local > kept;
}

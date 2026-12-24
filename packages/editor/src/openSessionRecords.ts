import { cloneEqualNow, localStorageAdapter, openRecords, type OwnedRecordCache, type RecordCache, type StorageAdapter } from '@weasel-js/storage';
import { writeSession, type SessionEntry } from './sessionStore';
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
 * `fallback` newer than the one in `storage` is moved across, as it is after a visit where `storage` would not open.
 * Resolves `undefined`, leaving the session in `fallback`, where `storage` will not open or cannot be written, or where
 * the newer session could not be read or moved whole; a move cut short is finished on a later open. The scene entries'
 * stamps decide: the later stamp wins, a stamped copy beats an unstamped one, and the copy in `storage` wins a tie or
 * when neither is stamped. A losing `fallback` scene with no stamp is kept under `setAsideKey` before it goes, unless it
 * is the same scene.
 *
 * `fallback` is cleared only once every key was read, the session has landed whole or lost, and a second read finds the
 * same values. `StorageAdapter` has no conditional delete, so a write another tab lands between that read and the
 * delete can still be lost, on an asynchronous `fallback` above all. `fallback` may be `storage` itself; two adapters
 * over one store must not name the same keys.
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

/** Answers false when the session to open is the one in `fallback`, which did not move in whole. */
async function moveFromFallback(records: RecordCache, options: OpenSessionOptions): Promise<boolean> {
  const { primaryKey, dependentKeys = [], fallback = localStorageAdapter } = options;
  if (fallback === options.storage && !options.prefix) return true;
  const keys = [primaryKey, ...dependentKeys];
  const read = await readFallback(fallback, keys);
  if (read.failed.has(primaryKey)) return true;
  // Dependents with no scene beside them belong to no session: moving them would load them beside another one.
  if (read.found.has(primaryKey)) {
    const scene = read.found.get(primaryKey);
    const entries = entriesToMove(records, scene, read, options);
    if (entries) {
      if (read.failed.size > 0 || !(await moveWhole(records, [primaryKey, scene], entries))) return false;
    } else if (read.failed.size === 0 && !(await keepLoser(records, scene, options))) return true;
  }
  if (read.failed.size === 0) await clearFallback(fallback, keys, read.found);
  return true;
}

/** The dependents to write with `scene` when it is to move in, `undefined` for one to remove, or `null` when the
 *  session in `storage` stands. */
function entriesToMove(
  records: RecordCache, scene: unknown, { found, failed }: FallbackRead, { primaryKey, dependentKeys = [] }: OpenSessionOptions,
): SessionEntry[] | null {
  const kept = records.has(primaryKey) ? records.get(primaryKey) : undefined;
  if (kept === undefined || fallbackIsNewer(kept, scene)) {
    // What `storage` holds goes whole, inside the write so a failed one puts it back: an undo stack left from it
    // would load beside the other scene.
    return dependentKeys.filter((key) => found.has(key) || records.has(key)).map((key) => [key, found.get(key)]);
  }
  if (!records.sameStored(kept, scene)) return null;
  // The same scene without a dependent it was saved with is a move that did not finish.
  const missing = dependentKeys.filter((key) => (found.has(key) || failed.has(key)) && !records.has(key));
  return missing.length > 0 ? missing.map((key) => [key, found.get(key)]) : null;
}

/** Write the session and answer whether all of it landed: `writeSession` answers for the scene alone. */
async function moveWhole(records: RecordCache, scene: SessionEntry, dependents: readonly SessionEntry[]): Promise<boolean> {
  if (!(await writeSession(scene, dependents, records))) return false;
  return [scene, ...dependents].every(([key, value]) => value === undefined || (records.has(key) && !records.pending(key)));
}

/** Set the losing `scene` aside if nothing says it is the older, and answer whether it may go from `fallback`. */
async function keepLoser(records: RecordCache, scene: unknown, { primaryKey, setAsideKey }: OpenSessionOptions): Promise<boolean> {
  if (savedAtOf(scene) !== undefined || records.sameStored(records.get(primaryKey), scene)) return true;
  return setAside(records, setAsideKey ?? `${primaryKey}:set-aside`, scene);
}

/** What `fallback` holds under each key, and the keys that could not be read. */
interface FallbackRead {
  readonly found: ReadonlyMap<string, unknown>;
  readonly failed: ReadonlySet<string>;
}

async function readFallback(fallback: StorageAdapter, keys: readonly string[]): Promise<FallbackRead> {
  const found = new Map<string, unknown>();
  const failed = new Set<string>();
  await Promise.all(keys.map(async (key) => {
    try {
      const value = await fallback.get(key);
      if (value !== undefined) found.set(key, value);
    } catch {
      failed.add(key);
    }
  }));
  return { found, failed };
}

/** Remove `was` from `fallback`, or nothing of it when any of its keys has changed since. */
async function clearFallback(fallback: StorageAdapter, keys: readonly string[], was: ReadonlyMap<string, unknown>): Promise<void> {
  if (was.size === 0) return;
  const now = await readFallback(fallback, keys);
  const same = fallback.sameStored?.bind(fallback) ?? cloneEqualNow;
  const unchanged = keys.every((key) => was.has(key) === now.found.has(key) && same(was.get(key), now.found.get(key)));
  if (now.failed.size > 0 || !unchanged) return;
  // One left behind is settled by the stamps next time.
  await Promise.allSettled([...was.keys()].map(async (key) => fallback.delete(key)));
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

/** A change someone else made to one record: its new value, or `undefined`
 *  when it was deleted. */
export type StorageChange = [key: string, value: unknown];

/** Asynchronous keyed storage of structured-clone values, so IndexedDB, the
 *  URL, memory or a server can all back one. Where the storage does not exist
 *  here at all (a browser global missing in a server render, say), its methods
 *  throw or reject with a `StorageAbsentError`, which a record cache does not
 *  retry on its own; any other failure it retries on a backoff. */
export interface StorageAdapter {
  /** `undefined` when the key is absent. */
  get(key: string): Promise<unknown>;
  list(prefix: string): Promise<[string, unknown][]>;
  /** Every record under `prefix`, read without waiting. Only substrates that
   *  can answer synchronously implement it. */
  listSync?(prefix: string): [string, unknown][];
  /** Rejects when the value did not land. `undefined` is no value a key can
   *  hold: setting it deletes the key. Writes, sets and deletes alike, must land
   *  in the order they were made, though the caller does not wait for one before
   *  making the next: a record cache flushing for a page that is going away sends
   *  its newest writes beside a batch still on its way. A server-backed adapter
   *  serializes its requests to keep that order. */
  set(key: string, value: unknown): Promise<void>;
  /** Rejects when the delete did not land. Lands in order with every other write, as `set` does. */
  delete(key: string): Promise<void>;
  /** Whether `read`, read back from this store, is what writing `written` stored. Omit for a store that keeps
   *  structured clones; one that keeps JSON answers with `sameStored`. */
  sameStored?(written: unknown, read: unknown): boolean;
  /** Reports writes under `prefix` made by anyone but this adapter — another
   *  tab, another instance, a server. Omit when the substrate cannot tell. */
  subscribe?(prefix: string, on: (changes: StorageChange[]) => void): () => void;
  /** Whether each change is reported in the order the store took it in: one reported once a write through this adapter
   *  has resolved was made after that write. A record cache then takes it as it comes. Without this, one to a record the
   *  cache wrote lately may be older than what it wrote, and is read back. */
  readonly tellsInOrder?: boolean;
}

/** An adapter `openRecordsSync` can open. */
export type SyncStorageAdapter = StorageAdapter & Required<Pick<StorageAdapter, 'listSync'>>;

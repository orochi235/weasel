/** Storage for the tests of stores opened over layers. Test-only: nothing in the package imports it. */
import { createMemoryAdapter, type StorageAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import { recordValue } from './stamp';

/** A memory adapter over `records` that counts the caches reading and hearing it, and can refuse or hold back writes. */
export function testStorage(records: Record<string, unknown> = {}) {
  const backing = new Map(Object.entries(records));
  const inner = createMemoryAdapter(backing);
  const seen = { reads: 0, live: 0, writes: 0 };
  /** What each write waits for before it lands. */
  const gate = { ready: async (): Promise<void> => {} };
  const send = async (write: () => Promise<void>): Promise<void> => {
    seen.writes++;
    await gate.ready();
    await write();
  };
  const listSync = (prefix: string): [string, unknown][] => {
    seen.reads++;
    return inner.listSync(prefix);
  };
  const storage: SyncStorageAdapter = {
    ...inner,
    listSync,
    list: async (prefix) => listSync(prefix),
    set: (key, value) => send(() => inner.set(key, value)),
    delete: (key) => send(() => inner.delete(key)),
    subscribe: (prefix, on) => {
      seen.live++;
      const stop = inner.subscribe!(prefix, on);
      return () => {
        seen.live--;
        stop();
      };
    },
  };
  return {
    storage, seen, gate, backing,
    /** Another writer's adapter over the same records. */
    peer: createMemoryAdapter(backing),
    /** What is stored under `key`, less its stamp. */
    held: (key: string) => recordValue(backing.get(key)),
  };
}

/** `storage` as a server is: it can't be read at once, and answers once `land` is called. */
export function lateStorage(storage: StorageAdapter) {
  let land = (): void => {};
  const landed = new Promise<void>((resolve) => { land = resolve; });
  const { get, set, delete: remove, subscribe } = storage;
  const late: StorageAdapter = {
    get, set, delete: remove, subscribe,
    list: async (prefix) => {
      await landed;
      return storage.list(prefix);
    },
  };
  return { storage: late, land };
}

/** Lets everything already on its way land. */
export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

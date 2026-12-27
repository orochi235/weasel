import { after } from '@weasel-js/registry';
import { isStorageAbsent } from './absent';
import { createBackoff } from './backoff';
import { cloneEqual } from './cloneEqual';
import { createTransactions } from './indexedDbConnection';
import { createRecent, WRITTEN_MS } from './recent';
import type { StorageAdapter, StorageChange } from './types';

/** Options for `createIndexedDbAdapter`. */
export interface IndexedDbAdapterOptions {
  /** Default `'weasel'`. */
  database?: string;
  /** Default `'records'`. A database that exists without this store gets it
   *  by an upgrade, which waits on other connections to it closing. */
  store?: string;
}

/** What `createIndexedDbAdapter` returns: an adapter whose connection to the database can be closed. */
export interface IndexedDbAdapter extends StorageAdapter {
  /** Close the adapter's connection, which otherwise stays open for as long as the page does. Whoever created the
   *  adapter calls it, once every cache over it has closed. Reads and writes already asked for still finish, and
   *  using the adapter again opens a new connection. */
  close(): void;
}

interface NodeChannel extends BroadcastChannel {
  unref?: () => void;
}

/** Every string key starting with `prefix`: up to, not including, the first string past them all. */
function prefixRange(prefix: string): IDBKeyRange {
  for (let i = prefix.length - 1; i >= 0; i--) {
    const unit = prefix.charCodeAt(i);
    if (unit < 0xffff) return IDBKeyRange.bound(prefix, prefix.slice(0, i) + String.fromCharCode(unit + 1), false, true);
  }
  // IndexedDB orders binary keys right after strings, so the empty one is past every string.
  return IDBKeyRange.bound(prefix, new ArrayBuffer(0), false, true);
}

/** The `BroadcastChannel` name for `store` in `database`, which no other pair of names shares. */
export function channelName(database: string, store: string): string {
  return `weasel-storage:${JSON.stringify([database, store])}`;
}

/** An adapter's channel, named `name`: open while anything subscribes, and closed when the last subscriber stops. */
interface AdapterChannel {
  /** The channel, held open until `release` is called; null where there is no `BroadcastChannel`. */
  hold(): { channel: NodeChannel; release: () => void } | null;
  /** Tell other adapters of `changes`, on the held channel, or on one opened for the message and closed after. */
  post(changes: StorageChange[]): void;
  /** Note a write of this adapter's own to `key`, remembered while the channel is open, for `WRITTEN_MS`. */
  wrote(key: string): void;
  recentlyWrote(key: string): boolean;
}

function createAdapterChannel(name: string): AdapterChannel {
  let channel: NodeChannel | null = null;
  let holders = 0;
  const written = createRecent(WRITTEN_MS);
  const openChannel = (): NodeChannel => {
    const opened = new BroadcastChannel(name) as NodeChannel;
    // Node keeps its event loop alive for an open channel; a browser has no unref.
    opened.unref?.();
    return opened;
  };
  return {
    hold() {
      if (typeof BroadcastChannel === 'undefined') return null;
      channel ??= openChannel();
      const held = channel;
      holders++;
      let released = false;
      const release = (): void => {
        if (released) return;
        released = true;
        if (--holders > 0) return;
        held.close();
        channel = null;
        written.clear();
      };
      return { channel: held, release };
    },
    post(changes) {
      if (typeof BroadcastChannel === 'undefined') return;
      // A subscriber's own channel never hears what it posts, so this adapter's writes reach only others.
      if (channel) {
        channel.postMessage(changes);
        return;
      }
      const once = openChannel();
      try {
        once.postMessage(changes);
      } finally {
        once.close();
      }
    },
    wrote(key) {
      if (channel) written.add(key);
    },
    recentlyWrote: written.has,
  };
}

/** Persist to IndexedDB, which stores structured-clone values natively — typed
 *  arrays, `Map`s, `Blob`s — and holds far more than localStorage. Other tabs
 *  hear writes through a `BroadcastChannel`, each read back from the database
 *  as it arrives. The database opens on first use, and stays open until the
 *  adapter's `close` is called. */
export function createIndexedDbAdapter({
  database = 'weasel',
  store = 'records',
}: IndexedDbAdapterOptions = {}): IndexedDbAdapter {
  const { run, close } = createTransactions(database, store);
  const channel = createAdapterChannel(channelName(database, store));
  let warned = false;
  // Called once the write has committed, so a failure here must not reject it.
  const announce = (changes: StorageChange[]): void => {
    try {
      channel.post(changes);
    } catch (error) {
      if (warned) return;
      warned = true;
      console.warn(`[storage] other tabs will not hear writes to IndexedDB database "${database}"`, error);
    }
  };

  // Noted as the transaction begins and again once it commits: any read that sees the write comes after the first,
  // and the second counts the time from when it landed.
  const write = async (key: string, value: unknown, body: (s: IDBObjectStore) => void): Promise<void> => {
    await run('readwrite', (s) => {
      channel.wrote(key);
      body(s);
      return () => undefined;
    });
    channel.wrote(key);
    announce([[key, value]]);
  };

  const adapter: IndexedDbAdapter = {
    get: (key) =>
      run('readonly', (s) => {
        const request = s.get(key);
        return () => request.result as unknown;
      }),
    list: (prefix) =>
      run('readonly', (s) => {
        const range = prefixRange(prefix);
        const keys = s.getAllKeys(range);
        const values = s.getAll(range);
        return () =>
          keys.result.flatMap((key, i): [string, unknown][] =>
            typeof key === 'string' ? [[key, values.result[i]]] : [],
          );
      }),
    set: async (key, value) => {
      if (value === undefined) return adapter.delete(key);
      // Taken now: the caller may change `value` before the database opens or the write commits, and other tabs
      // hear what was stored.
      const stored = structuredClone(value);
      await write(key, stored, (s) => s.put(stored, key));
    },
    delete: (key) => write(key, undefined, (s) => s.delete(key)),
    close,
  };
  // What the database holds under `keys` now, read in one transaction.
  const readStored = (keys: string[], live: () => boolean): Promise<StorageChange[]> =>
    run('readonly', (s) => {
      const requests = keys.map((key) => [key, s.get(key)] as const);
      return () => requests.map(([key, request]): StorageChange => [key, request.result as unknown]);
    }, () => live() ? undefined : []);

  if (typeof BroadcastChannel !== 'undefined') adapter.subscribe = createSubscribe(channel, readStored);
  return adapter;
}

/** Whether `stored`, read back from a store this adapter has just written too, is one of the values other writers
 *  `announced`. If not, it is this adapter's own later write, or another's whose announcement is still to come. */
async function isAnnounced(stored: unknown, announced: unknown[]): Promise<boolean> {
  for (const value of announced) {
    if (await cloneEqual(value, stored)) return true;
  }
  // One holding what cannot be compared, such as a `CryptoKey`, differs from its own clone too: nothing tells whose
  // `stored` is, and a change reported twice does less harm than one lost.
  for (const value of announced) {
    if (!(await cloneEqual(value, structuredClone(value)))) return true;
  }
  return false;
}

/** A value another adapter announced, and when this one heard it. */
interface Announced {
  value: unknown;
  at: number;
}

/** A `subscribe` hearing other tabs' announcements on `channel`, each read back with `readStored`. */
function createSubscribe(
  channel: AdapterChannel,
  readStored: (keys: string[], live: () => boolean) => Promise<StorageChange[]>,
): NonNullable<StorageAdapter['subscribe']> {
  return (prefix, on) => {
    const held = channel.hold();
    if (!held) return () => {};
    const ch = held.channel;
    let live = true;
    // Every value announced for each key still to be read back in the last `WRITTEN_MS`: announcements can arrive out
    // of commit order. A key that has had an older one dropped is marked, and its read-back taken as another writer's.
    const pending = new Map<string, Announced[]>();
    const dropped = new Set<string>();
    const remember = (key: string, values: Announced[]): void => {
      const since = Date.now() - WRITTEN_MS;
      const all = [...(pending.get(key) ?? []), ...values];
      const kept = all.filter(({ at }) => at >= since);
      if (kept.length < all.length) dropped.add(key);
      pending.set(key, kept);
    };
    let reading = false;
    const waits = createBackoff(100, 5000);
    let cancel: (() => void) | undefined;

    const foreign = async (
      changes: StorageChange[],
      announced: Map<string, Announced[]>,
      unsure: Set<string>,
    ): Promise<StorageChange[]> => {
      const kept: StorageChange[] = [];
      for (const change of changes) {
        const [key, stored] = change;
        const values = (announced.get(key) ?? []).map(({ value }) => value);
        if (!channel.recentlyWrote(key) || unsure.has(key) || (await isAnnounced(stored, values))) kept.push(change);
      }
      return kept;
    };

    async function read(): Promise<void> {
      if (!live || reading || pending.size === 0) return;
      reading = true;
      const announced = new Map(pending);
      const unsure = new Set(dropped);
      pending.clear();
      dropped.clear();
      let changes: StorageChange[];
      try {
        changes = await foreign(await readStored([...announced.keys()], () => live), announced, unsure);
      } catch (error) {
        reading = false;
        if (!live) return;
        for (const key of unsure) dropped.add(key);
        for (const [key, values] of announced) remember(key, values);
        // No wait brings back storage that does not exist here; the next announcement tries again.
        if (isStorageAbsent(error)) return;
        cancel = after(waits.next(), () => {
          cancel = undefined;
          void read();
        });
        return;
      }
      reading = false;
      if (!live) return;
      waits.reset();
      try {
        if (changes.length > 0) on(changes);
      } finally {
        void read();
      }
    }

    const handler = (e: MessageEvent<StorageChange[]>): void => {
      const at = Date.now();
      for (const [key, value] of e.data) {
        if (key.startsWith(prefix)) remember(key, [{ value, at }]);
      }
      if (pending.size === 0) return;
      cancel?.();
      cancel = undefined;
      void read();
    };
    ch.addEventListener('message', handler);
    return () => {
      if (!live) return;
      live = false;
      pending.clear();
      dropped.clear();
      cancel?.();
      ch.removeEventListener('message', handler);
      held.release();
    };
  };
}

/** IndexedDB under the default database and store. */
export const indexedDbAdapter: StorageAdapter = createIndexedDbAdapter();

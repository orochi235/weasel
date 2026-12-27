import { StorageAbsentError } from './absent';

/** `database` at `version`, or at whatever version it has when omitted, with `store` created by an
 *  upgrade. Answers the version it opened at instead when that has no `store`, since only an upgrade
 *  past it can create one. */
function request(database: string, store: string, version: number | undefined): Promise<IDBDatabase | number> {
  return new Promise((resolve, reject) => {
    const req = version === undefined ? indexedDB.open(database) : indexedDB.open(database, version);
    // A blocked open is still pending, and lands once the connections in its way close; until then nothing
    // this adapter holds reads or writes, so say why.
    req.onblocked = () => {
      console.warn(`[storage] IndexedDB database "${database}" waits for another tab to close it before it can add the store "${store}"`);
    };
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(store)) req.result.createObjectStore(store);
    };
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains(store)) {
        resolve(db);
        return;
      }
      db.close();
      resolve(db.version);
    };
    req.onerror = () => reject(req.error);
  });
}

/** A connection to `database` holding `store`, upgrading the database one version to create it. */
async function openWithStore(database: string, store: string): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') throw new StorageAbsentError('[storage] IndexedDB is not available here');
  let db = await request(database, store, undefined);
  // Another connection upgrading first makes the version stale. Each such round still moves the version on, and one
  // store more exists after it, so tries go on while it moves; a few rounds that do not move it end them.
  for (let stalls = 0; typeof db === 'number' && stalls < 3; ) {
    const was: number = db;
    db = await request(database, store, was + 1).catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'VersionError') return request(database, store, undefined);
      throw error;
    });
    stalls = typeof db === 'number' && db <= was ? stalls + 1 : 0;
  }
  if (typeof db === 'number') {
    throw new Error(`[storage] IndexedDB database "${database}" would not take a store "${store}"`);
  }
  return db;
}

/** Runs `body` in one transaction, and answers what the function `body` returned gives once that has committed. Where
 *  `canceled` answers a value, that is the answer and no transaction begins. */
export type RunTransaction = <T>(
  mode: IDBTransactionMode,
  body: (s: IDBObjectStore) => () => T,
  canceled?: () => T | undefined,
) => Promise<T>;

/** Transactions on one store, and the end of the connection they share. */
export interface Transactions {
  run: RunTransaction;
  /** Close the connection, one still opening included, once the transactions already asked for have begun, which
   *  IndexedDB lets finish. A later `run` opens another. */
  close(): void;
}

/** Transactions on `store` in `database`, over one connection opened on first use and again whenever it closes. */
export function createTransactions(database: string, store: string): Transactions {
  let opened: Promise<IDBDatabase> | null = null;
  const forget = (opening: Promise<IDBDatabase>): void => {
    if (opened === opening) opened = null;
  };
  const open = (): Promise<IDBDatabase> => {
    if (opened) return opened;
    const mine: Promise<IDBDatabase> = (async (): Promise<IDBDatabase> => {
      const live = await openWithStore(database, store);
      // The browser closing the connection: site data cleared, or evicted.
      live.onclose = () => forget(mine);
      // Another connection wants to delete or upgrade the database, and
      // waits for as long as this one stays open.
      live.onversionchange = () => {
        live.close();
        forget(mine);
      };
      return live;
    })();
    opened = mine;
    // A failed open is not kept, so the next call tries again.
    mine.catch(() => forget(mine));
    return mine;
  };

  const run = async <T>(
    mode: IDBTransactionMode,
    body: (s: IDBObjectStore) => () => T,
    canceled?: () => T | undefined,
  ): Promise<T> => {
    const opening = open();
    let db = await opening;
    const abandoned = canceled?.();
    if (abandoned !== undefined) return abandoned;
    let tx: IDBTransaction;
    try {
      tx = db.transaction(store, mode);
    } catch {
      // A connection that closed without saying so. One more, on a new one.
      forget(opening);
      db = await open();
      const abandoned = canceled?.();
      if (abandoned !== undefined) return abandoned;
      tx = db.transaction(store, mode);
    }
    return new Promise<T>((resolve, reject) => {
      const result = body(tx.objectStore(store));
      // Every body issues its requests before it returns, so a write can commit now rather than wait for its requests'
      // success events, which a page being torn down may never get back to deliver, aborting the write with it.
      if (mode === 'readwrite') tx.commit?.();
      tx.oncomplete = () => resolve(result());
      // A failed request's error reaches the transaction before `tx.error` is set.
      tx.onerror = (e) => reject((e.target as IDBRequest | null)?.error ?? tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };

  const close = (): void => {
    const closing = opened;
    opened = null;
    // Queued behind every `run` waiting on the same opening, so each has begun its transaction by then.
    closing?.then((db) => db.close(), () => {});
  };

  return { run, close };
}

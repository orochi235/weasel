import { createPart } from '@weasel-js/registry';
import { StorageAbsentError } from './absent';
import { type JsonLossWarner, jsonLossWarner, parse, sameStored, toJson } from './json';
import type { StorageChange, SyncStorageAdapter } from './types';

interface WebStorage {
  adapter: SyncStorageAdapter;
  readNow(key: string): unknown;
  writeNow(key: string, value: unknown): void;
}

function webStorage(area: () => Storage, name: string): WebStorage {
  const warnLoss = jsonLossWarner(name);
  const keysNow = (prefix: string): string[] => {
    const store = area();
    const out: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (key?.startsWith(prefix)) out.push(key);
    }
    return out;
  };
  const listNow = (prefix: string): [string, unknown][] => {
    const store = area();
    const out: [string, unknown][] = [];
    for (const key of keysNow(prefix)) {
      const raw = store.getItem(key);
      if (raw !== null) out.push([key, parse(raw)]);
    }
    return out;
  };
  // The keys each live subscription knows to exist. `clear()` in another tab
  // arrives as one event naming no key, so this is what says what went.
  const subscribers = new Set<{ prefix: string; keys: Set<string> }>();
  const note = (key: string, held: boolean): void => {
    for (const sub of subscribers) {
      if (!key.startsWith(sub.prefix)) continue;
      if (held) sub.keys.add(key);
      else sub.keys.delete(key);
    }
  };
  const readNow = (key: string): unknown => {
    const raw = area().getItem(key);
    return raw === null ? undefined : parse(raw);
  };
  const writeNow = (key: string, value: unknown): void => {
    writeArea(area(), warnLoss, key, value);
    note(key, value !== undefined);
  };
  const adapter: SyncStorageAdapter = {
    get: async (key) => readNow(key),
    list: async (prefix) => listNow(prefix),
    listSync: listNow,
    set: async (key, value) => writeNow(key, value),
    delete: async (key) => writeNow(key, undefined),
    sameStored,
  };
  adapter.subscribe = (prefix, on) => {
    if (typeof window === 'undefined') return () => {};
    // Where the browser refuses site data, reading the area throws; the read that follows reports it.
    let known: string[] = [];
    try {
      known = keysNow(prefix);
    } catch {}
    const sub = { prefix, keys: new Set(known) };
    subscribers.add(sub);
    const heard = (e: StorageEvent): StorageChange[] => {
      const store = e.storageArea;
      if (store === null || store !== area()) return [];
      if (e.newValue === null) warnLoss.prune((key) => store.getItem(key) !== null);
      if (e.key === null) {
        const gone = [...sub.keys].filter((key) => store.getItem(key) === null);
        for (const key of gone) sub.keys.delete(key);
        return gone.map((key) => [key, undefined]);
      }
      if (!e.key.startsWith(prefix)) return [];
      const raw = store.getItem(e.key);
      // A key set and since gone stays known, so the clear or delete still to be heard reports it.
      if (raw === null && e.newValue === null) sub.keys.delete(e.key);
      else sub.keys.add(e.key);
      // Holding anything else, the store was written since: by this page, or by another whose own event follows.
      return raw === e.newValue ? [[e.key, raw === null ? undefined : parse(raw)]] : [];
    };
    const handler = (e: StorageEvent): void => {
      let changes: StorageChange[] = [];
      // The browser can refuse site data after this subscribed; there is then nothing to report.
      try {
        changes = heard(e);
      } catch {}
      if (changes.length > 0) on(changes);
    };
    window.addEventListener('storage', handler);
    return () => {
      subscribers.delete(sub);
      window.removeEventListener('storage', handler);
    };
  };
  return { adapter, readNow, writeNow };
}

/** The area, or a `StorageAbsentError` where the global does not exist, as in a server render. Where it exists and the
 *  browser refuses site data, reading it throws the browser's own error, and the store may yet recover. */
const localArea = (): Storage => {
  if (typeof localStorage === 'undefined') throw new StorageAbsentError('[storage] localStorage does not exist here');
  return localStorage;
};
const sessionArea = (): Storage => {
  if (typeof sessionStorage === 'undefined') throw new StorageAbsentError('[storage] sessionStorage does not exist here');
  return sessionStorage;
};

const local = webStorage(localArea, 'localStorage');
const session = webStorage(sessionArea, 'sessionStorage');
const owners = [
  { read: localArea, storage: local },
  { read: sessionArea, storage: session },
];

/** Persist to `localStorage`, one JSON value per record. Survives a reload and
 *  reaches other tabs through the `storage` event. */
export const localStorageAdapter: SyncStorageAdapter = local.adapter;

/** Persist to `sessionStorage` — survives a reload but not a new tab. Same-origin frames in the tab share it and
 *  hear each other's writes through the `storage` event. */
export const sessionStorageAdapter: SyncStorageAdapter = session.adapter;

/** A store shaped like `localStorage`, as much of it as {@link readLocal} and {@link writeLocal} use. */
export type StorageArea = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const areaWarner = createPart((_area: StorageArea) => jsonLossWarner('Web Storage'));

/** The value `localStorageAdapter` holds under `key`, read now, for a setting a first render needs: `undefined` when
 *  there is none, or where the browser refuses storage. Text stored as plain text, not JSON, reads back as itself,
 *  unless it is also JSON text: plain `2`, `false` or `null` reads as that number, boolean or `null`.
 *  `area` reads another store shaped like `localStorage` the same way. */
export function readLocal(key: string, area?: StorageArea): unknown {
  try {
    if (!area) return local.readNow(key);
    const raw = area.getItem(key);
    return raw === null ? undefined : parse(raw);
  } catch {
    return undefined;
  }
}

/** Write `value` under `key` as `localStorageAdapter` would, now, `undefined` removing it. False where the browser
 *  refuses it: a private window, a full quota, or site data blocked. `area` writes another store shaped like
 *  `localStorage` the same way. */
export function writeLocal(key: string, value: unknown, area?: StorageArea): boolean {
  try {
    const owner = area ? owners.find(({ read }) => matchesArea(area, read))?.storage : local;
    if (owner) owner.writeNow(key, value);
    else if (area) writeArea(area, areaWarner(area), key, value);
    return true;
  } catch {
    return false;
  }
}

function writeArea(area: StorageArea, warnLoss: JsonLossWarner, key: string, value: unknown): void {
  const landed = warnLoss.writing(key, value, () => area.getItem(key) !== null);
  if (value === undefined) area.removeItem(key);
  else area.setItem(key, toJson(value));
  landed();
}

function matchesArea(area: StorageArea, read: () => Storage): boolean {
  try {
    return area === read();
  } catch {
    return false;
  }
}

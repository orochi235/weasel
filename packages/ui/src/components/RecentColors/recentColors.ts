import { createEmitter, createPart, sameList, type Emitter } from '@weasel-js/registry';
import { toHex8 } from '@weasel-js/paint';
import { pageLocalStorage } from '@weasel-js/react';

/** The slice of the Web Storage API the store reads and writes. */
export interface RecentColorsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The recently used colors, most recent first. The consumer owns one and
 * hands it to {@link RecentColorsProvider}; every picker inside records what
 * it applies, and {@link SwatchStrip} shows the list.
 */
export interface RecentColorsStore {
  /** The list, most recent first. The same array until the list changes. */
  get(): readonly string[];
  /** Move `colors` to the head, in the order given — a gradient's stops
   *  arrive as one call. Spellings of one color count once. */
  record(colors: string | readonly string[]): void;
  clear(): void;
  subscribe(listener: () => void): () => void;
}

/** Options for {@link createRecentColorsStore}. */
export interface RecentColorsStoreOptions {
  /** Most colors kept: a whole number, at least 1. Default 12, which a NaN or an infinite limit reads as. */
  limit?: number;
  /** Where the list persists. Default: `localStorage`, when the environment
   *  has one and lets it be read. `null` keeps the list in memory only. */
  storage?: RecentColorsStorage | null;
  /** Storage key. Default `weasel:recent-colors`. */
  key?: string;
}

const DEFAULT_LIMIT = 12;
const DEFAULT_KEY = 'weasel:recent-colors';

/** One spelling per color: hex expands to lowercase `#rrggbbaa`; any other
 *  CSS color is kept as written. */
export function normalizeRecentColor(color: string): string | null {
  const trimmed = color.trim();
  if (trimmed === '') return null;
  return trimmed.startsWith('#') ? toHex8(trimmed).toLowerCase() : trimmed;
}

function defaultStorage(): RecentColorsStorage | null {
  return pageLocalStorage() ?? null;
}

function merge(head: readonly string[], rest: readonly string[], limit: number): string[] {
  const out: string[] = [];
  for (const raw of [...head, ...rest]) {
    const c = normalizeRecentColor(raw);
    if (c !== null && !out.includes(c)) out.push(c);
    if (out.length >= limit) break;
  }
  return out;
}

/** The stored list, or `null` when storage can't be read. */
function read(storage: RecentColorsStorage, key: string, limit: number): string[] | null {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return merge(parsed.filter((c): c is string => typeof c === 'string'), [], limit);
  } catch {
    return [];
  }
}

/** The page's stores on one storage and key: a write bumps `version` and emits its writer, and every other
 *  subscribed store re-reads. */
interface Peers { version: number; wrote: Emitter<[writer: () => void]> }
const peersByKeyOf = createPart((_storage: RecentColorsStorage) => new Map<string, Peers>());

function peersFor(storage: RecentColorsStorage, key: string): Peers {
  const byKey = peersByKeyOf(storage);
  let peers = byKey.get(key);
  if (!peers) {
    peers = { version: 0, wrote: createEmitter<[writer: () => void]>() };
    byKey.set(key, peers);
  }
  return peers;
}

/**
 * A {@link RecentColorsStore}, persisted to `localStorage` by default. Every
 * storage access is guarded: a browser that blocks storage, throws on the
 * accessor or is out of quota gets a store that works for the session.
 * Stores on one storage and key share their list: each records onto what is
 * stored, and the page's other stores on that key follow its writes.
 */
export function createRecentColorsStore(options: RecentColorsStoreOptions = {}): RecentColorsStore {
  const asked = options.limit ?? DEFAULT_LIMIT;
  const limit = Number.isFinite(asked) ? Math.max(1, Math.floor(asked)) : DEFAULT_LIMIT;
  const key = options.key ?? DEFAULT_KEY;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;
  const peers = storage ? peersFor(storage, key) : null;
  const changed = createEmitter();
  let synced = peers?.version ?? 0;
  // Set while the list holds colors a failed write left out of storage, so a re-read doesn't drop them.
  let unsaved = false;
  let list: readonly string[] = (storage && read(storage, key, limit)) ?? [];

  const stored = (): readonly string[] => {
    if (!storage || unsaved) return list;
    return read(storage, key, limit) ?? list;
  };

  const set = (next: readonly string[], persist: boolean): void => {
    if (sameList(next, list)) return;
    list = next;
    if (persist && storage && peers) {
      try {
        storage.setItem(key, JSON.stringify(list));
        unsaved = false;
        synced = ++peers.version;
        peers.wrote.emit(resyncSelf);
      } catch { unsaved = true; /* the in-memory list stands */ }
    }
    changed.emit();
  };

  const resyncSelf = (): void => {
    synced = peers?.version ?? 0;
    set(stored(), false);
  };
  const onPeerWrote = (writer: () => void): void => { if (writer !== resyncSelf) resyncSelf(); };
  let unwatchPeers = (): void => {};

  // Another tab writing the same key, or clearing the whole storage (a `null` key). Only a real `localStorage` fires
  // these; `sessionStorage` fires them too, so the area is checked.
  const onStorage = (e: StorageEvent): void => {
    if (e.storageArea !== storage || !storage) return;
    if (e.key === key || e.key === null) set(read(storage, key, limit) ?? list, false);
  };
  const watchesOtherTabs = options.storage === undefined && storage !== null && typeof window !== 'undefined';

  return {
    get: () => {
      // Unsubscribed, the store hears no peer's write, so it catches up when read.
      if (peers && synced !== peers.version && changed.size === 0) resyncSelf();
      return list;
    },
    record: (colors) => set(merge(typeof colors === 'string' ? [colors] : colors, stored(), limit), true),
    clear: () => set([], true),
    subscribe: (listener) => {
      if (changed.size === 0) {
        // Unwatched until now, so another tab may have written meanwhile.
        resyncSelf();
        if (peers) unwatchPeers = peers.wrote.subscribe(onPeerWrote);
        if (watchesOtherTabs) window.addEventListener('storage', onStorage);
      }
      const off = changed.subscribe(listener);
      return () => {
        off();
        if (changed.size > 0) return;
        unwatchPeers();
        if (watchesOtherTabs) window.removeEventListener('storage', onStorage);
      };
    },
  };
}

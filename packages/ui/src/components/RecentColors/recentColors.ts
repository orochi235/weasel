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
  /** Most colors {@link RecentColorsStore.get} answers: a whole number, at least 1. Default 12, which a NaN or an
   *  infinite limit reads as. Stores sharing a storage and key keep the longest list any of them was asked for, so
   *  a store with a small limit never shortens a larger one's history; `clear` still empties it for all. */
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
    if (out.length >= limit) break;
    const c = normalizeRecentColor(raw);
    if (c !== null && !out.includes(c)) out.push(c);
  }
  return out;
}

/** The whole stored list, or `null` when storage can't be read. */
function read(storage: RecentColorsStorage, key: string): string[] | null {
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
    return merge(parsed.filter((c): c is string => typeof c === 'string'), [], Infinity);
  } catch {
    return [];
  }
}

/** The page's stores on one storage: a write bumps `version` and emits its writer and key. A subscribed store
 *  re-reads on a write to its own key; an unsubscribed one re-reads when read with its version behind, which a write
 *  to another key costs it once. Nothing here is per key, so nothing outlives the storage. */
interface Peers { version: number; wrote: Emitter<[writer: () => void, key: string]> }
const peersOf = createPart((_storage: RecentColorsStorage): Peers => ({
  version: 0,
  wrote: createEmitter<[writer: () => void, key: string]>(),
}));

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
  const peers = storage ? peersOf(storage) : null;
  const changed = createEmitter();
  let synced = peers?.version ?? 0;
  // The whole list this store holds, which storage holds too unless `unsaved`: set while it has colors a failed
  // write left out of storage, so a re-read doesn't drop them and the next write is tried again.
  let held: readonly string[] = (storage && read(storage, key)) ?? [];
  let unsaved = false;
  // What `get` answers: `held` cut to this store's limit, the same array until it changes.
  let list: readonly string[] = held.slice(0, limit);

  /** The whole list to build on: storage's, read fresh, unless it can't be read or lacks colors this store holds. */
  const fresh = (): readonly string[] => {
    if (!storage || unsaved) return held;
    return read(storage, key) ?? held;
  };

  const show = (): void => {
    const next = held.slice(0, limit);
    if (sameList(next, list)) return;
    list = next;
    changed.emit();
  };

  const write = (next: readonly string[]): void => {
    if (storage && peers) {
      const before = unsaved ? null : read(storage, key);
      if (before === null || !sameList(before, next)) {
        try {
          storage.setItem(key, JSON.stringify(next));
          unsaved = false;
          synced = ++peers.version;
          peers.wrote.emit(resyncSelf, key);
        } catch { unsaved = true; /* the in-memory list stands */ }
      }
    }
    held = next;
    show();
  };

  const resyncSelf = (): void => {
    synced = peers?.version ?? 0;
    held = fresh();
    show();
  };
  const onPeerWrote = (writer: () => void, wroteKey: string): void => {
    if (writer !== resyncSelf && wroteKey === key) resyncSelf();
  };
  let unwatchPeers = (): void => {};

  // Another tab writing the same key, or clearing the whole storage (a `null` key). `sessionStorage` fires these
  // too, and a custom storage none, so the area decides.
  const onStorage = (e: StorageEvent): void => {
    if (e.storageArea !== storage || !storage) return;
    if (e.key === key || e.key === null) resyncSelf();
  };
  const watchesOtherTabs = storage !== null && typeof window !== 'undefined';

  return {
    get: () => {
      // Unsubscribed, the store hears no peer's write, so it catches up when read.
      if (peers && synced !== peers.version && changed.size === 0) resyncSelf();
      return list;
    },
    record: (colors) => {
      const base = fresh();
      // Keep as many as the longest peer asked for: what storage already holds, or this store's own limit.
      write(merge(typeof colors === 'string' ? [colors] : colors, base, Math.max(limit, base.length)));
    },
    clear: () => write([]),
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

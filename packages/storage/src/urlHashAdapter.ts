import { jsonLossWarner, parse, sameStored, toJson } from './json';
import type { StorageAdapter, StorageChange } from './types';
import { decodeUrlHash, encodeUrlHash } from './urlHash';

const URL_HASH_GUARD = typeof window !== 'undefined';

/** The fragment's records, each still the JSON text it is stored as; empty with no fragment, and null for one that
 *  is not a map whose every value is a string, since anyone can write a fragment (an anchor, another feature's JSON). */
function parseHashMap(): Map<string, string> | null {
  const map = new Map<string, string>();
  if (!URL_HASH_GUARD) return map;
  const hash = window.location.hash.replace(/^#/, '');
  if (!hash) return map;
  const raw = decodeUrlHash(hash);
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== 'string') return null;
    map.set(key, value);
  }
  return map;
}

/** The records the fragment last held, which a write over a foreign fragment starts from. */
let lastRecords = new Map<string, string>();

/** The fragment's records to read: none while it holds something else. */
function readHashMap(): Map<string, string> {
  const map = parseHashMap();
  if (map) lastRecords = new Map(map);
  return map ?? new Map();
}

/** The fragment's records to write over: the last ones it held while it holds something else. */
function writableHashMap(): Map<string, string> {
  readHashMap();
  return new Map(lastRecords);
}

/** What each live subscription last saw, refreshed on this page's own writes
 *  so `hashchange` reports only somebody else's. */
const hashSubscribers = new Set<{ last: Map<string, string> }>();

/** Write `map` as the fragment, after a change to `key`. */
function writeHashMap(map: Map<string, string>, key: string): void {
  if (!URL_HASH_GUARD) return;
  // An absolute URL: a relative one resolves against a `<base>` element, which can name another path or origin.
  const url = new URL(window.location.href);
  url.hash = map.size === 0 ? '' : encodeUrlHash(JSON.stringify(Object.fromEntries(map)));
  window.history.replaceState(window.history.state, '', url.href);
  lastRecords = new Map(map);
  // Only our own key: the fragment may hold a change made elsewhere whose `hashchange` has yet to arrive.
  const raw = map.get(key);
  for (const sub of hashSubscribers) {
    if (raw === undefined) sub.last.delete(key);
    else sub.last.set(key, raw);
  }
}

const warnLoss = jsonLossWarner('the URL fragment');

/** Persist into the URL fragment, so the page's link carries its state and can
 *  be shared or bookmarked. Changes to the fragment made elsewhere — a pasted
 *  link, back and forward — arrive through `hashchange`. */
export const urlHashAdapter: StorageAdapter = {
  get: async (key) => {
    const raw = readHashMap().get(key);
    return raw === undefined ? undefined : parse(raw);
  },
  list: async (prefix) =>
    [...readHashMap()]
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, raw]): [string, unknown] => [key, parse(raw)]),
  set: async (key, value) => {
    if (value === undefined) return urlHashAdapter.delete(key);
    warnLoss(key, value);
    const map = writableHashMap();
    map.set(key, toJson(value));
    writeHashMap(map, key);
  },
  delete: async (key) => {
    warnLoss(key, undefined);
    const map = writableHashMap();
    // Nothing to remove: a fragment someone else wrote, an anchor say, stays as it is.
    if (!map.delete(key)) return;
    writeHashMap(map, key);
  },
  sameStored,
  subscribe: (prefix, on) => {
    if (!URL_HASH_GUARD) return () => {};
    const sub = { last: readHashMap() };
    hashSubscribers.add(sub);
    const handler = (): void => {
      // A fragment that holds no records, an anchor say, leaves them as they were.
      const next = parseHashMap();
      if (!next) return;
      lastRecords = new Map(next);
      const changes: StorageChange[] = [];
      for (const key of new Set([...sub.last.keys(), ...next.keys()])) {
        if (!key.startsWith(prefix) || sub.last.get(key) === next.get(key)) continue;
        const raw = next.get(key);
        changes.push([key, raw === undefined ? undefined : parse(raw)]);
      }
      sub.last = next;
      if (changes.length > 0) on(changes);
    };
    window.addEventListener('hashchange', handler);
    return () => {
      hashSubscribers.delete(sub);
      window.removeEventListener('hashchange', handler);
    };
  },
};

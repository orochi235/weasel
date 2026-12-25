import { createEmitter } from '@weasel-js/registry';
import { StorageAbsentError } from './absent';
import { parse } from './json';
import type { StorageChange } from './types';
import { decodeUrlHash, encodeUrlHash } from './urlHash';

/** Records by key, each still the JSON text it is stored as. */
type Records = Map<string, string>;

/** The records in the page's URL fragment, as every reader, writer, and subscriber of it shares them. */
export interface UrlHashRecords {
  /** The records the fragment holds now, or last held while it holds something else. */
  read(): ReadonlyMap<string, string>;
  /** Set `key` to `raw`, or delete it, and write the fragment. Throws, changing nothing, where the browser does not take
   *  the write. */
  edit(key: string, raw: string | undefined): void;
  subscribe(prefix: string, on: (changes: StorageChange[]) => void): () => void;
}

/** Edits made at one href while the `hashchange` events of navigations before them may still be on their way. */
interface EarlyEdits {
  /** The href the first of them was made at. */
  seen: string;
  /** The href the last of them left. */
  written: string;
  /** The records in the fragment they were made over; null where it held something else, and they were made over the
   *  last records known then, which an event still to come may replace. */
  base: Records | null;
  edits: Map<string, string | undefined>;
}

/** The records as one subscriber knows them. */
interface View {
  prefix: string;
  /** What the subscriber was last told, with this page's own edits. */
  last: Records;
}

/** `changed` hears the records each time another writer replaces them. */
export function createUrlHashRecords(changed: (records: ReadonlyMap<string, string>) => void): UrlHashRecords {
  let records: Records = new Map();
  const views = new Set<View>();
  /** Hands each subscriber the changes to its own view. */
  const told = createEmitter<[ReadonlyMap<View, StorageChange[]>]>();
  let early: EarlyEdits[] = [];
  // The href of the last event heard or of our last write. Any other one means navigations are still to be heard.
  let settled: string | null = null;

  /** Hear every navigation from the first use on, subscribed or not: an edit needs their order. */
  function listen(): void {
    if (settled !== null) return;
    settled = window.location.href;
    window.addEventListener('hashchange', receive);
  }

  function read(): Records {
    if (typeof window === 'undefined') return records;
    listen();
    records = parseFragment(window.location.hash) ?? records;
    return records;
  }

  function edit(key: string, raw: string | undefined): void {
    const next = new Map(read());
    const held = next.has(key);
    if (typeof window === 'undefined') {
      if (raw === undefined && !held) return;
      throw new StorageAbsentError('URL fragment storage requires a window');
    }
    apply(next, key, raw);
    const seen = window.location.href;
    const base = parseFragment(window.location.hash);
    // Nothing to remove: a fragment someone else wrote, an anchor say, stays as it is.
    if (raw !== undefined || held) writeFragment(next);
    records = next;
    for (const { last } of views) apply(last, key, raw);
    if (early.length === 0 && seen === settled) settled = window.location.href;
    else noteEarly(seen, base, key, raw);
  }

  function noteEarly(seen: string, base: Records | null, key: string, raw: string | undefined): void {
    let entry = early.at(-1);
    if (entry?.written !== seen) {
      entry = { seen, written: seen, base, edits: new Map() };
      // Over records of the fragment's own, nothing before these edits matters.
      early = base ? [entry] : [...early, entry];
    }
    entry.edits.set(key, raw);
    entry.written = window.location.href;
  }

  /** The records after a navigation to `newURL`, null when it says nothing of them. */
  function recordsAfter(newURL: string): Records | null {
    const here = parseFragment(window.location.hash);
    const came = newURL ? parseFragment(new URL(newURL).hash) : null;
    const last = early.at(-1);
    const ours = last?.written === window.location.href;
    if (!last || (here && !ours)) return here ?? came;
    if (!came) return null;
    const next = replay(came, early);
    if (here) {
      writeFragment(next);
      last.written = window.location.href;
    }
    return next;
  }

  function receive({ oldURL, newURL }: HashChangeEvent): void {
    // A navigation away from what an edit left came after it. One with no URLs, made by hand, says only that the
    // fragment changed.
    const left = early.findIndex((entry) => entry.written === oldURL);
    early = newURL ? early.slice(left + 1) : [];
    let next: Records | null = null;
    try {
      next = recordsAfter(newURL);
    } catch (error) {
      // The browser refused the write: the fragment keeps what it holds.
      reportError(error);
    }
    if (early[0] && early[0].seen === newURL) settled = early.shift()!.written;
    else settled = newURL || window.location.href;
    if (next) deliver(next);
  }

  /** Tell each subscriber what changed. Every view is brought up to date before any subscriber is called, since a
   *  callback may write. */
  function deliver(next: Records): void {
    records = next;
    changed(next);
    const due = new Map<View, StorageChange[]>();
    for (const view of views) {
      due.set(view, changesUnder(view.prefix, view.last, next));
      view.last = new Map(next);
    }
    told.emit(due);
  }

  return {
    read,
    edit,
    subscribe: (prefix, on) => {
      if (typeof window === 'undefined') return () => {};
      const view: View = { prefix, last: new Map(read()) };
      views.add(view);
      const off = told.subscribe((due) => {
        const changes = due.get(view);
        if (changes?.length) callReporting(on, changes);
      });
      return () => {
        off();
        views.delete(view);
      };
    },
  };
}

/** `came` with the early edits made after it. */
function replay(came: Records, early: EarlyEdits[]): Records {
  let next = new Map(came);
  for (const { base, edits } of early) {
    if (base) next = new Map(base);
    for (const [key, raw] of edits) apply(next, key, raw);
  }
  return next;
}

function callReporting(on: (changes: StorageChange[]) => void, changes: StorageChange[]): void {
  try {
    on(changes);
  } catch (error) {
    reportError(error);
  }
}

/** Thrown on its own, as a throwing event listener's error is, so what follows still runs. */
function reportError(error: unknown): void {
  queueMicrotask(() => {
    throw error;
  });
}

function apply(records: Records, key: string, raw: string | undefined): void {
  if (raw === undefined) records.delete(key);
  else records.set(key, raw);
}

function changesUnder(prefix: string, last: Records, next: Records): StorageChange[] {
  const changes: StorageChange[] = [];
  for (const key of new Set([...last.keys(), ...next.keys()])) {
    if (!key.startsWith(prefix) || last.get(key) === next.get(key)) continue;
    const raw = next.get(key);
    changes.push([key, raw === undefined ? undefined : parse(raw)]);
  }
  return changes;
}

function writeFragment(records: Records): void {
  // With no record left to write, a fragment that holds something else, an anchor say, stays as it is.
  if (records.size === 0 && parseFragment(window.location.hash) === null) return;
  // An absolute URL: a relative one resolves against a `<base>` element, which can name another path or origin.
  const url = new URL(window.location.href);
  url.hash = records.size === 0 ? '' : encodeUrlHash(JSON.stringify(Object.fromEntries(records)));
  window.history.replaceState(window.history.state, '', url.href);
  // A browser past its rate limit for history changes ignores one without throwing: the write did not land.
  if (window.location.href !== url.href) throw new Error('[storage] the browser did not take the URL fragment write');
}

/** The fragment's records; empty with no fragment, and null for one that is not a map whose every value is a string,
 *  since anyone can write a fragment (an anchor, another feature's JSON). */
function parseFragment(fragment: string): Records | null {
  const map: Records = new Map();
  const hash = fragment.replace(/^#/, '');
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

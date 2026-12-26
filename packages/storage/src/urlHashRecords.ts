import { createEmitter } from '@weasel-js/registry';
import { StorageAbsentError } from './absent';
import { createRetryTimer } from './backoff';
import { parse } from './json';
import { reportError } from './reportError';
import type { StorageChange } from './types';
import { type Records, writeFragment } from './urlFragment';
import { createUrlHashTimeline } from './urlHashTimeline';

/** The records in the page's URL fragment, as every reader, writer, and subscriber of it shares them. With no window,
 *  `read` and `edit` throw a `StorageAbsentError`; `subscribe` hears nothing. */
export interface UrlHashRecords {
  /** The records the fragment holds now, or last held while it holds something else, with any the browser has yet to
   *  take. */
  read(): Records;
  /** Set `key` to `raw`, or delete it, and write the fragment. Throws, changing nothing, where the browser does not take
   *  the write. */
  edit(key: string, raw: string | undefined): void;
  subscribe(prefix: string, on: (changes: StorageChange[]) => void): () => void;
}

/** The records as one subscriber knows them. */
interface View {
  prefix: string;
  /** What the subscriber was last told, with this page's own edits. */
  last: Map<string, string>;
}

/** `changed` hears the records each time another writer replaces them. */
export function createUrlHashRecords(changed: (records: Records) => void): UrlHashRecords {
  const timeline = createUrlHashTimeline();
  const views = new Set<View>();
  /** Hands each subscriber the changes to its own view. */
  const told = createEmitter<[ReadonlyMap<View, StorageChange[]>]>();
  const retries = createRetryTimer(1000, 30_000);
  let listening = false;
  let refused = false;

  /** Bring the timeline up to where the page is. Throws where there is no page. */
  function look(): void {
    if (typeof window === 'undefined') throw new StorageAbsentError('URL fragment storage requires a window');
    if (!listening) {
      // From the first use on, subscribed or not: an edit needs the order of the navigations around it.
      listening = true;
      window.addEventListener('hashchange', receive);
    }
    timeline.look(window.location.hash);
  }

  function read(): Records {
    look();
    return timeline.now().records;
  }

  function edit(key: string, raw: string | undefined): void {
    look();
    const next = timeline.edited(key, raw);
    write(next.fragment);
    next.commit();
    timeline.landed();
    for (const { last } of views) {
      if (raw === undefined) last.delete(key);
      else last.set(key, raw);
    }
  }

  function write(fragment: string): void {
    if (fragment !== window.location.hash) writeFragment(fragment);
    refused = false;
    retries.stop();
    retries.reset();
  }

  /** Write what the timeline holds and the fragment does not, tried again on a backoff while the browser refuses. */
  function save(): void {
    try {
      write(timeline.now().fragment);
      timeline.landed();
    } catch (error) {
      if (!refused) console.warn('[storage] could not write the URL fragment; trying again', error);
      refused = true;
      retries.start(() => {
        look();
        save();
      });
    }
  }

  function receive({ oldURL, newURL }: HashChangeEvent): void {
    look();
    // An event with no URLs, made by hand, says only that the fragment changed.
    if (newURL) timeline.heard(new URL(oldURL).hash, new URL(newURL).hash);
    else timeline.allHeard();
    save();
    deliver(timeline.now().records);
  }

  /** Tell each subscriber what changed. Every view is brought up to date before any subscriber is called, since a
   *  callback may write. */
  function deliver(next: Records): void {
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

function callReporting(on: (changes: StorageChange[]) => void, changes: StorageChange[]): void {
  try {
    on(changes);
  } catch (error) {
    reportError(error);
  }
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

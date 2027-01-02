import { resolve } from 'node:path';
import { after } from '@weasel-js/registry';
import { sameStored, type SyncStorageAdapter } from '@weasel-js/storage';
import { type FileRead, isMarkedSame, linkedFrom, parsed, readFile } from './prefsFileDisk';
import { layerChanges, layerKeysIn } from './prefsFileRecords';
import { createLastSeen, type LastSeen } from './prefsFileSeen';
import type { FileText } from './prefsFileText';
import { type PathsWatch, watchPaths } from './prefsFileWatch';
import { type AmendedLayer, createWrites, pause, SETTLE_MS, writeFile } from './prefsFileWrites';

/** What {@link prefsFile} opens. */
export interface PrefsFileAdapter extends SyncStorageAdapter {
  /** A person edits what it stores. So a store over it takes a file with no `$version` to be at the current one, writes nothing
   *  as it opens or because of an edit, and sends migrated records with the app's next write. */
  readonly handEdited: true;
  /** This storage, for writes that also bring the records under `prefix` up to date. As each is made, `amend` is given the
   *  records there at that moment and those being written, by their names after the prefix, and answers what to change,
   *  `undefined` deleting one. The last accepted write to each key wins. An amendment can replace that write when it
   * belongs to the same adapter. It can change an unwritten key only within its own layer, using the batch's version
   * marker writes to determine ownership. All of it lands together or
   *  not at all: where it throws, none of the writes made for it are, and each is refused. What else it changes is told of as
   *  another's change is. What it lists and tells of leaves out the records of a longer prefix that has a `$version` of its own. End a
   * layer prefix with a separator so adapters that have not opened that layer also recognize its version marker. */
  amending(prefix: string, amend: (found: ReadonlyMap<string, unknown>, written: ReadonlyMap<string, unknown>) => Iterable<readonly [name: string, record: unknown]>): SyncStorageAdapter;
  /** Stop watching the file, for good. Reading and writing it still work, and a write still tells of the changes it finds. */
  close(): void;
}

/** How often a watched file is looked at though nothing was heard. A watch misses changes made as it opens, and on a busy Mac
 *  later ones too: 3 of 30 went untold for 5 s on one (measured 2026-12-26). */
const UNASKED_MS = 2000;

const readText = (path: string): FileText | undefined => parsed(readFile(path));

/** Reads the file `path` leads to for `seen` when something happens to it, until stopped. It never keeps the process alive. */
function lookWhenChanged(path: string, seen: LastSeen): () => void {
  let cancelSoon: (() => void) | undefined;
  let cancelUnasked: (() => void) | undefined;
  let goneAt: number | undefined;
  /** The last read made here, and what `seen` held after it. */
  let last: { read: FileRead; records: LastSeen['records'] } | undefined;
  const look = (): void => {
    let text: FileText | undefined;
    try {
      const read = readFile(path);
      last = { read, records: seen.records };
      text = parsed(read);
    } catch {
      // Half saved, or being edited: what was read last stands, and the next save is heard of too.
      return;
    }
    if (!text && seen.isThere) {
      goneAt ??= Date.now();
      if (Date.now() - goneAt < SETTLE_MS) return lookSoon();
    }
    goneAt = undefined;
    const tell = seen.now(text);
    last.records = seen.records;
    tell();
  };
  const lookSoon = (): void => {
    cancelSoon ??= after(SETTLE_MS, () => {
      cancelSoon = undefined;
      watched.follow();
      look();
    }, false);
  };
  const lookUnasked = (): void => {
    cancelUnasked = after(UNASKED_MS, () => {
      lookUnasked();
      watched.follow();
      // A read or write made elsewhere has taken another file into account since.
      if (!last || last.records !== seen.records || !isMarkedSame(last.read)) look();
    }, false);
  };
  const watched: PathsWatch = watchPaths(() => linkedFrom(path), lookSoon);
  lookUnasked();
  return () => {
    cancelSoon?.();
    cancelUnasked?.();
    watched.stop();
  };
}

/**
 * Keeps records in the JSON file at `path`, one a person can edit: flat keys, each with its plain value. A value typed there is
 * at the version the file's `$version` gives, and one written at that version is stored as plainly. Any other is stored
 * with its version beside it.
 *
 * Each write reads the file again, changes its own keys, and puts a new file in its place, under a lock file beside it, so
 * two processes retain each other's keys, along with edits observed by the final file check. An editor that saves without
 * taking the lock between that check and the rename can have its save overwritten. Unrelated keys stay, as do the order
 * and the layout. A linked file stays a link. The first write makes a missing one, and its directory. A read-only one is left
 * alone, and the write refused.
 *
 * It is watched while anything subscribes, which never keeps the process alive. With `watch: false`, a change others made is
 * told of only when a read or a write finds it. A file that does not parse can't be read: listing it throws, and a write is
 * refused rather than go over it. While it is watched, what it last said stands until it parses again.
 *
 * A store over it sends a refused write again until it lands, and that does keep the process alive: over a file nobody mends, for
 * good. So a command-line tool calls the store's `close` once it is done, which tries a last time and gives up. One that only
 * reads need not: it ends by itself, whatever the file holds.
 */
export function prefsFile(path: string, options: { watch?: boolean } = {}): PrefsFileAdapter {
  const at = resolve(path);
  const prefixes = new Set<string>();
  const seen = createLastSeen(prefixes);
  let isWatching = options.watch ?? true;
  let stopLooking: (() => void) | undefined;
  const stop = (): void => {
    stopLooking?.();
    stopLooking = undefined;
  };

  const under = (prefix: string, records: Iterable<[string, unknown]>, owns?: (key: string) => boolean): [string, unknown][] =>
    structuredClone([...records].filter(([key]) => key.startsWith(prefix) && (!owns || owns(key))));
  const listed = (records: LastSeen['records'], prefix: string, layer?: AmendedLayer): [string, unknown][] => {
    const owns = layer && layerKeysIn(records, layer.prefix, prefixes);
    return under(prefix, records, owns);
  };
  const listSync = (prefix: string, layer?: AmendedLayer): [string, unknown][] => {
    const text = readText(at);
    // One that is gone may be being saved. Where it is watched, that tells whether it is.
    if (text || !seen.isThere || !stopLooking) seen.now(text)();
    return listed(seen.records, prefix, layer);
  };
  const list = async (prefix: string, layer?: AmendedLayer): Promise<[string, unknown][]> => {
    let text = readText(at);
    if (!text && seen.isThere) {
      await pause(SETTLE_MS);
      text = readText(at);
    }
    seen.now(text)();
    return listed(seen.records, prefix, layer);
  };
  const set = createWrites((writes) => writeFile(at, writes, seen, prefixes));
  /** Its methods, for writes made for `layer`. */
  const storageFor = (layer?: AmendedLayer): SyncStorageAdapter => {
    return {
      listSync: (prefix) => listSync(prefix, layer),
      list: (prefix) => list(prefix, layer),
      get: async (key) => (await list(key, layer)).find(([each]) => each === key)?.[1],
      set: (key, value) => set(key, value, layer),
      delete: (key) => set(key, undefined, layer),
      sameStored,
      // Whatever is found in the file once a write is in it was put there after.
      tellsInOrder: true,
      subscribe: (prefix, on) => {
        if (!seen.isHeard) {
          // Watched first: a change made in between is found by reading.
          if (isWatching) stopLooking = lookWhenChanged(at, seen);
          try {
            seen.now(readText(at));
          } catch { /* what a read of it that follows says */ }
        }
        const unsubscribe = seen.subscribe((changes, before, now) => {
          const own = under(prefix, layer ? layerChanges(changes, before, now, layer.prefix, prefixes) : changes);
          if (own.length > 0) on(own);
        });
        return () => {
          unsubscribe();
          if (!seen.isHeard) stop();
        };
      },
    };
  };

  return {
    ...storageFor(),
    handEdited: true,
    amending: (prefix, amend) => {
      if (prefix !== '' && /[$\u200c\u200d\p{ID_Continue}]$/u.test(prefix)) prefixes.add(prefix);
      return storageFor({ prefix, amend });
    },
    close: () => {
      isWatching = false;
      stop();
    },
  };
}

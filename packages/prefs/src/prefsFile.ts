import { chmodSync, mkdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout } from 'node:timers';
import { after, createEmitter } from '@weasel-js/registry';
import { sameStored, type StorageChange, type SyncStorageAdapter, toJson } from '@weasel-js/storage';
import { locked, lockHolder } from './prefsFileLock';
import { recordsIn, valuesToWrite } from './prefsFileRecords';
import { type FileText, NEW_TEXT, parseFileText, withEntries } from './prefsFileText';
import { type PathsWatch, watchPaths } from './prefsFileWatch';

/** What {@link prefsFile} opens. */
export interface PrefsFileAdapter extends SyncStorageAdapter {
  /** A person edits what it stores. So a store over it takes a file with no `$version` to be at the current one, writes nothing
   *  as it opens or because of an edit, and sends migrated records with the app's next write. */
  readonly handEdited: true;
  /** Stop watching the file, for good. Reading and writing it still work, and a write still tells of the changes it finds. */
  close(): void;
}

/** How long after hearing of a change the file is read, so that one made in several steps is read once. A file that is
 *  gone for as long again is a missing one, and not one an editor is putting back. */
const SETTLE_MS = 50;
/** How often a watched file is read though nothing was heard. A watch misses changes made as it opens, and on a busy Mac later
 *  ones too: 3 of 30 went untold for 5 s on one (measured 2026-12-26). */
const UNASKED_MS = 2000;
/** How long a write waits for a lock another process holds. */
const LOCK_WAIT_MS = 5000;
/** The longest wait between two tries for it, each of a random length, so that processes waiting together fall out of step. */
const LOCK_TRY_MS = 30;

const pause = (ms: number): Promise<void> => new Promise((done) => { after(ms, done); });

/** Runs `read`; `undefined` where what it reads does not exist. */
function ifThere<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

/** `path`, and what it links to if it is a link, and so on: the last is the file, or where it would be. */
function linkedFrom(path: string): string[] {
  const paths = [path];
  // As many as a system follows before it gives up.
  while (paths.length <= 32) {
    const at = paths.at(-1)!;
    let to: string;
    try {
      to = readlinkSync(at);
    } catch {
      return paths;
    }
    paths.push(resolve(realpathSync(dirname(at)), to));
  }
  throw new Error(`[prefs] ${path} is a link that leads nowhere`);
}

/** The file as it is; `undefined` where there is none. Throws where it is not a JSON object. */
function readText(path: string): FileText | undefined {
  const text = ifThere(() => readFileSync(path, 'utf8'));
  if (text === undefined) return undefined;
  try {
    return parseFileText(text);
  } catch (error) {
    throw new Error(`[prefs] ${path} does not parse as JSON: ${(error as Error).message}`, { cause: error });
  }
}

/** Puts a file holding `text` in place of the one at `path`, at once: whoever reads it reads the old or the new, whole. */
function replaceFile(path: string, text: string): void {
  const temporary = `${path}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`;
  const mode = ifThere(() => statSync(path).mode & 0o7777);
  try {
    // Never open to more than the old one is, not even while it is written.
    writeFileSync(temporary, text, { flag: 'wx', mode });
    if (mode !== undefined) chmodSync(temporary, mode);
    renameSync(temporary, path);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

const valuesOf = ({ entries }: FileText): Map<string, unknown> => new Map([...entries].map(([key, { value }]) => [key, value]));

/** The file as last read or written here, and who hears what others change in it since. */
function createLastSeen() {
  const told = createEmitter<[StorageChange[]]>();
  let records = new Map<string, unknown>();
  let isThere = false;
  return {
    get isThere() {
      return isThere;
    },
    get records(): ReadonlyMap<string, unknown> {
      return records;
    },
    get isHeard() {
      return told.size > 0;
    },
    subscribe: told.subscribe,
    /** Takes the file to have been found as `found`, and to be `left` so. Answers what tells of what others changed in it. */
    now(found: FileText | undefined, left = found): () => void {
      const theirs = recordsIn(valuesOf(found ?? NEW_TEXT));
      const changes: StorageChange[] = [...theirs].filter(([key, record]) => !sameStored(records.get(key), record));
      for (const key of records.keys()) if (!theirs.has(key)) changes.push([key, undefined]);
      records = left === found ? theirs : recordsIn(valuesOf(left ?? NEW_TEXT));
      isThere = left !== undefined;
      return () => {
        if (changes.length > 0) told.emit(changes);
      };
    },
  };
}
type LastSeen = ReturnType<typeof createLastSeen>;

/** Reads the file `path` leads to for `seen` when something happens to it, until stopped. */
function lookWhenChanged(path: string, seen: LastSeen): () => void {
  let soon: NodeJS.Timeout | undefined;
  let unasked: NodeJS.Timeout | undefined;
  let goneAt: number | undefined;
  const look = (): void => {
    watched.follow();
    let text: FileText | undefined;
    try {
      text = readText(path);
    } catch {
      // Half saved, or being edited: what was read last stands, and the next save is heard of too.
      return;
    }
    if (!text && seen.isThere) {
      goneAt ??= Date.now();
      if (Date.now() - goneAt < SETTLE_MS) return lookSoon();
    }
    goneAt = undefined;
    seen.now(text)();
  };
  const lookSoon = (): void => {
    soon ??= setTimeout(() => {
      soon = undefined;
      look();
    }, SETTLE_MS).unref();
  };
  const lookUnasked = (): void => {
    unasked = setTimeout(() => {
      lookUnasked();
      look();
    }, UNASKED_MS).unref();
  };
  const watched: PathsWatch = watchPaths(() => linkedFrom(path), lookSoon);
  lookUnasked();
  return () => {
    clearTimeout(soon);
    clearTimeout(unasked);
    watched.stop();
  };
}

interface Write {
  key: string;
  record: unknown;
  resolve: () => void;
  reject: (error: unknown) => void;
}

/** Puts `writes` in the file `path` leads to, once no other process is writing it. */
async function writeFile(path: string, writes: ReadonlyMap<string, unknown>, seen: LastSeen): Promise<void> {
  /** Answers what tells of the changes found; `undefined` where the file was there a moment ago, and may be put back. */
  const rewrite = (file: string, isGone: boolean): (() => void) | undefined => {
    const found = readText(file);
    if (!found && seen.isThere && !isGone) return undefined;
    const old = found ?? NEW_TEXT;
    const text = withEntries(old, valuesToWrite(valuesOf(old), writes));
    if (text === undefined) return seen.now(found);
    replaceFile(file, text);
    return seen.now(found, parseFileText(text));
  };

  const until = Date.now() + LOCK_WAIT_MS;
  for (let isGone = false; ;) {
    const file = linkedFrom(path).at(-1)!;
    const lock = `${file}.lock`;
    mkdirSync(dirname(file), { recursive: true });
    const done = locked(lock, () => rewrite(file, isGone));
    if (done?.answer) {
      // With the lock let go of, as those who hear may do anything; and before the writes count as made, so that a cache
      // knows a change to what it wrote came first.
      done.answer();
      return;
    }
    if (done) {
      isGone = true;
      await pause(SETTLE_MS);
    } else if (Date.now() < until) await pause(Math.random() * LOCK_TRY_MS);
    else throw new Error(`[prefs] ${file} was not written: process ${lockHolder(lock) ?? '(unknown)'} holds ${lock}. Delete that if nothing is writing the file`);
  }
}

/** Takes writes in the order they are made, and sends all those made in one tick, or while others are on their way, at once. */
function createWrites(send: (writes: ReadonlyMap<string, unknown>) => Promise<void>): (key: string, value: unknown) => Promise<void> {
  let waiting: Write[] = [];
  let isSending = false;
  const sendAll = async (): Promise<void> => {
    while (waiting.length > 0) {
      const batch = waiting;
      waiting = [];
      try {
        await send(new Map(batch.map(({ key, record }) => [key, record])));
        for (const { resolve } of batch) resolve();
      } catch (error) {
        for (const { reject } of batch) reject(error);
      }
    }
    isSending = false;
  };
  return async (key, value) => {
    // As it is now, and as it will read back. One JSON has no text for fails here, on its own.
    const record: unknown = value === undefined ? undefined : JSON.parse(toJson(value));
    await new Promise<void>((resolve, reject) => {
      waiting.push({ key, record, resolve, reject });
      if (isSending) return;
      isSending = true;
      queueMicrotask(() => void sendAll());
    });
  };
}

/**
 * Keeps records in the JSON file at `path`, one a person can edit: flat keys, each with its plain value. A value typed there is
 * at the version the file's `$version` gives, and one written at that version is stored as plainly. Any other is stored
 * with its version beside it.
 *
 * Each write reads the file again, changes its own keys, and puts a new file in its place, under a lock file beside it, so
 * two processes lose none of each other's keys. Keys it doesn't know stay, as do the order and the layout. A linked file
 * stays a link. The first write makes a missing one, and its directory.
 *
 * It is watched while anything subscribes, which never keeps the process alive. With `watch: false`, a change others made is
 * told of only when a read or a write finds it. A file that does not parse can't be read: listing it throws, and a write is
 * refused rather than go over it. While it is watched, what it last said stands until it parses again.
 */
export function prefsFile(path: string, options: { watch?: boolean } = {}): PrefsFileAdapter {
  const at = resolve(path);
  const seen = createLastSeen();
  let isWatching = options.watch ?? true;
  let stopLooking: (() => void) | undefined;
  const stop = (): void => {
    stopLooking?.();
    stopLooking = undefined;
  };

  const under = (prefix: string, records: Iterable<[string, unknown]>): [string, unknown][] => structuredClone([...records].filter(([key]) => key.startsWith(prefix)));
  const listSync = (prefix: string): [string, unknown][] => {
    const text = readText(at);
    // One that is gone may be being saved. Where it is watched, that tells whether it is.
    if (text || !seen.isThere || !stopLooking) seen.now(text)();
    return under(prefix, seen.records);
  };
  const list = async (prefix: string): Promise<[string, unknown][]> => {
    let text = readText(at);
    if (!text && seen.isThere) {
      await pause(SETTLE_MS);
      text = readText(at);
    }
    seen.now(text)();
    return under(prefix, seen.records);
  };
  const set = createWrites((writes) => writeFile(at, writes, seen));

  return {
    handEdited: true,
    listSync,
    list,
    get: async (key) => (await list(key)).find(([each]) => each === key)?.[1],
    set,
    delete: (key) => set(key, undefined),
    sameStored,
    subscribe: (prefix, on) => {
      if (!seen.isHeard) {
        // Watched first: a change made in between is found by reading.
        if (isWatching) stopLooking = lookWhenChanged(at, seen);
        try {
          seen.now(readText(at));
        } catch { /* what a read of it that follows says */ }
      }
      const unsubscribe = seen.subscribe((changes) => {
        const own = under(prefix, changes);
        if (own.length > 0) on(own);
      });
      return () => {
        unsubscribe();
        if (!seen.isHeard) stop();
      };
    },
    close: () => {
      isWatching = false;
      stop();
    },
  };
}

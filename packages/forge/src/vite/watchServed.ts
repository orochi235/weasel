import { statSync } from 'node:fs';
import { dirname } from 'node:path';

const STALE_READ_MS = 60_000;
// Longer than a healthy watcher takes to report a write: fsevents runs ~100 ms late, `settledWatch` holds one 50 ms.
export const WATCH_LATENCY_MS = 500;

/** A file's modification time; `gone` when it no longer exists, `unknown` when it exists but cannot be read. */
export type FileTime = number | 'gone' | 'unknown';

export const fileTimeOf = (file: string): FileTime => {
  try {
    return statSync(file).mtimeMs;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'gone' : 'unknown';
  }
};

export const withoutQuery = (url: string) => url.replace(/[?#].*$/s, '');

/** Each module read but not yet transformed, in the order read: its file's modification time, and when. */
export function pendingReads() {
  const read = new Map<string, { mtime: number; at: number }>();
  return {
    set(key: string, mtime: FileTime) {
      const at = Date.now();
      // A load another plugin fails never reaches transform, so its entry goes once it is a minute old.
      for (const [old, entry] of read) {
        if (at - entry.at < STALE_READ_MS) break;
        read.delete(old);
      }
      read.delete(key);
      if (typeof mtime === 'number') read.set(key, { mtime, at });
    },
    /** The read of module `key`, once: its file's modification time then, and when it was read. */
    take(key: string): { mtime: number; at: number } | undefined {
      const entry = read.get(key);
      read.delete(key);
      return entry;
    },
    clear: () => read.clear(),
  };
}

export type MissedEvent = 'add' | 'change' | 'unlink';

/** What the watcher owes for a served file, with the file's modification time where it exists. */
export type Missed = { event: 'add' | 'change'; mtime: number } | { event: 'unlink' };

/** What the watcher owes for a file, and whether it is past the time the watcher's own event could still arrive. */
export interface Owed {
  event: MissedEvent;
  due: boolean;
}

/** The modification time of the nearest directory above `file` that exists, which a deletion in it moved. */
const parentTimeOf = (file: string): number | undefined => {
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    const time = fileTimeOf(dir);
    if (typeof time === 'number') return time;
    if (time === 'unknown' || dirname(dir) === dir) return undefined;
  }
};

/** Whether `owed`'s file shows by its own clock that the change is older than the watcher's latency. */
const provesAge = (file: string, owed: Missed, now: number) => {
  const time = owed.event === 'unlink' ? parentTimeOf(file) : owed.mtime;
  return time !== undefined && time <= now && now - time >= WATCH_LATENCY_MS;
};

/**
 * The files vite has served, each module stamped with its file's modification time when vite read it, or `gone` once
 * its deletion has been handled.
 */
export function servedFiles() {
  const stamps = new Map<string, Map<string, number> | 'gone'>();
  const fileOfUrl = new Map<string, string>();
  /** When each file's module was last read, which dates a dependency found only after the read. */
  const readAt = new Map<string, number>();
  /** The files each served file pulled in that vite never loaded on their own, as a stylesheet's `@import`s. */
  const deps = new Map<string, Set<string>>();
  /** Each file found owing an event: the state found, and when that state was first found. */
  const suspects = new Map<string, { state: number | 'gone'; since: number }>();

  /**
   * The event the watcher owes for a served file: `change` when it was modified since read, `unlink` when gone, and
   * `add` when it is back after its deletion was handled.
   */
  const missed = (file: string): Missed | undefined => {
    const modules = stamps.get(file);
    if (!modules) return undefined;
    const now = fileTimeOf(file);
    if (modules === 'gone') return typeof now === 'number' ? { event: 'add', mtime: now } : undefined;
    if (now === 'gone') return { event: 'unlink' };
    if (now === 'unknown') return undefined;
    for (const stamp of modules.values()) if (stamp !== now) return { event: 'change', mtime: now };
    return undefined;
  };

  /**
   * What the watcher owes `file`, due once the state found has stood `WATCH_LATENCY_MS` unreported, or at once,
   * `byAge`, when the file's own clock shows the change is older than that.
   */
  const owed = (file: string, now: number, byAge: boolean): Owed | undefined => {
    const found = missed(file);
    if (!found) {
      suspects.delete(file);
      return undefined;
    }
    const state = found.event === 'unlink' ? 'gone' : found.mtime;
    let seen = suspects.get(file);
    if (seen?.state !== state) {
      seen = { state, since: now };
      suspects.set(file, seen);
    }
    return { event: found.event, due: now - seen.since >= WATCH_LATENCY_MS || (byAge && provesAge(file, found, now)) };
  };

  /** Stops tracking `file` at all. */
  const drop = (file: string) => {
    suspects.delete(file);
    stamps.delete(file);
    readAt.delete(file);
    setDeps(file, new Set());
    for (const [url, served] of fileOfUrl) if (served === file) fileOfUrl.delete(url);
  };

  /** Lets go of `dep` once no file pulls it in, unless vite also served it as a module of its own. */
  const release = (dep: string) => {
    for (const pulled of deps.values()) if (pulled.has(dep)) return;
    const modules = stamps.get(dep);
    if (modules instanceof Map) {
      modules.delete('dep');
      if (modules.size > 0) return;
    }
    drop(dep);
  };

  const setDeps = (importer: string, current: ReadonlySet<string>) => {
    const before = deps.get(importer);
    if (current.size > 0) deps.set(importer, new Set(current));
    else deps.delete(importer);
    for (const dep of before ?? []) if (!current.has(dep)) release(dep);
  };

  return {
    owed,
    fileAt: (url: string) => fileOfUrl.get(url),
    /**
     * Stamps module `key` of `file`, read at `at`; `url` is how a request names it, for a module the client is
     * served.
     */
    stamp(file: string, key: string, mtime: number, at: number, url?: string) {
      readAt.set(file, at);
      let modules = stamps.get(file);
      if (!modules || modules === 'gone') {
        modules = new Map();
        stamps.set(file, modules);
      }
      modules.set(key, mtime);
      if (url !== undefined) fileOfUrl.set(url, file);
    },
    /**
     * Takes `current` as everything `importer` pulls in now, letting go of a file it no longer does. Stamps each the
     * first time: as changed when it was modified after `importer` was read, since vite read it then, unseen, and
     * names it only once every transform has run, and as owing its deletion when it is already gone.
     */
    pulledIn(importer: string, current: ReadonlySet<string>) {
      setDeps(importer, current);
      const at = readAt.get(importer);
      if (at === undefined) return;
      for (const dep of current) {
        const now = fileTimeOf(dep);
        if (stamps.has(dep) || now === 'unknown') continue;
        stamps.set(dep, new Map([['dep', now === 'gone' || now > at ? at : now]]));
      }
    },
    /** The files `importer` pulled in that vite never loaded on their own. */
    depsOf: (importer: string): ReadonlySet<string> => deps.get(importer) ?? new Set(),
    /** Every file stamped, whether served or pulled in by one that was. */
    files: () => [...stamps.keys()],
    /** Names `file` by another URL a request used for it, as an extensionless entry script's is. */
    alias(url: string, file: string) {
      if (stamps.get(file) instanceof Map) fileOfUrl.set(url, file);
    },
    /** Takes `file` as the watcher now has it, after its `add` or `change`; one back after its deletion is let go. */
    restamp(file: string) {
      suspects.delete(file);
      const modules = stamps.get(file);
      if (modules === 'gone') return drop(file);
      const now = fileTimeOf(file);
      if (!modules || typeof now !== 'number') return;
      for (const key of modules.keys()) modules.set(key, now);
    },
    /** Marks `file`'s deletion handled: nothing is owed while it stays gone, and an `add` once it is back. */
    gone(file: string) {
      if (!stamps.has(file)) return;
      suspects.delete(file);
      stamps.set(file, 'gone');
      readAt.delete(file);
      setDeps(file, new Set());
    },
    /** The files whose deletion has been handled and that have not come back. */
    goneFiles: () => [...stamps].flatMap(([file, modules]) => (modules === 'gone' ? [file] : [])),
    drop,
    /** Each file owing an event that is due, by when it was found, and whether any found are not due yet. */
    sweep(now: number): { due: [string, MissedEvent][]; waiting: boolean } {
      const due: [string, MissedEvent][] = [];
      let waiting = false;
      for (const file of stamps.keys()) {
        const found = owed(file, now, false);
        if (found?.due) due.push([file, found.event]);
        else if (found) waiting = true;
      }
      return { due, waiting };
    },
    clear() {
      stamps.clear();
      fileOfUrl.clear();
      readAt.clear();
      deps.clear();
      suspects.clear();
    },
  };
}

export type ServedFiles = ReturnType<typeof servedFiles>;

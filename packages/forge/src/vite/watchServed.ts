import { statSync } from 'node:fs';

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
    take(key: string): number | undefined {
      const mtime = read.get(key)?.mtime;
      read.delete(key);
      return mtime;
    },
    clear: () => read.clear(),
  };
}

export type MissedEvent = 'change' | 'unlink';

/** What the watcher owes for a served file, with the file's modification time for a change. */
export type Missed = { event: 'change'; mtime: number } | { event: 'unlink' };

/** The files vite has served, each module stamped with its file's modification time when vite read it. */
export function servedFiles() {
  const stamps = new Map<string, Map<string, number>>();
  const fileOfUrl = new Map<string, string>();
  /** Each file a quiet check found changed, and when it first did; it is replayed once the watcher is past due. */
  const suspects = new Map<string, number>();

  /** The event the watcher owes for a served file: `change` when it was modified since read, `unlink` when gone. */
  const missed = (file: string): Missed | undefined => {
    const modules = stamps.get(file);
    if (!modules) return undefined;
    const now = fileTimeOf(file);
    if (now === 'gone') return { event: 'unlink' };
    if (now === 'unknown') return undefined;
    for (const stamp of modules.values()) if (stamp !== now) return { event: 'change', mtime: now };
    return undefined;
  };

  return {
    missed,
    fileAt: (url: string) => fileOfUrl.get(url),
    /** Stamps module `key` of `file`; `url` is how a request names it, for a module the client is served. */
    stamp(file: string, key: string, mtime: number, url?: string) {
      let modules = stamps.get(file);
      if (!modules) {
        modules = new Map();
        stamps.set(file, modules);
      }
      modules.set(key, mtime);
      if (url !== undefined) fileOfUrl.set(url, file);
    },
    /** Names `file` by another URL a request used for it, as an extensionless entry script's is. */
    alias(url: string, file: string) {
      if (stamps.has(file)) fileOfUrl.set(url, file);
    },
    restamp(file: string) {
      suspects.delete(file);
      const modules = stamps.get(file);
      const now = fileTimeOf(file);
      if (!modules || typeof now !== 'number') return;
      for (const key of modules.keys()) modules.set(key, now);
    },
    forget(file: string) {
      suspects.delete(file);
      stamps.delete(file);
      for (const [url, served] of fileOfUrl) if (served === file) fileOfUrl.delete(url);
    },
    /**
     * Notes each file whose event is missing, and returns those still missing `WATCH_LATENCY_MS` after a check first
     * found them, and whether any found are not due yet.
     */
    sweep(now: number): { due: [string, MissedEvent][]; waiting: boolean } {
      const due: [string, MissedEvent][] = [];
      let waiting = false;
      for (const file of stamps.keys()) {
        const event = missed(file)?.event;
        const since = suspects.get(file);
        if (!event) suspects.delete(file);
        else if (since !== undefined && now - since >= WATCH_LATENCY_MS) due.push([file, event]);
        else {
          if (since === undefined) suspects.set(file, now);
          waiting = true;
        }
      }
      return { due, waiting };
    },
    clear() {
      stamps.clear();
      fileOfUrl.clear();
      suspects.clear();
    },
  };
}

export type ServedFiles = ReturnType<typeof servedFiles>;

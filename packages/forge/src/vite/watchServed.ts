import { statSync } from 'node:fs';
import { dirname } from 'node:path';

const STALE_READ_MS = 60_000;

/**
 * A file's modification time, which tells its texts apart, and when that state landed: a copy or a rename can carry an
 * old modification time in, but neither can set when the file's entry last changed.
 */
interface FileState {
  mtime: number;
  landed: number;
}

/** `gone` when a file no longer exists, `unknown` when it exists but cannot be read. */
const fileStateOf = (file: string): FileState | 'gone' | 'unknown' => {
  try {
    const { mtimeMs, ctimeMs } = statSync(file);
    return { mtime: mtimeMs, landed: Math.max(mtimeMs, ctimeMs) };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    return code === 'ENOENT' || code === 'ENOTDIR' ? 'gone' : 'unknown';
  }
};

/** A file's modification time, or that it is `gone` or `unknown`. */
export type FileTime = number | 'gone' | 'unknown';

export const fileTimeOf = (file: string): FileTime => {
  const state = fileStateOf(file);
  return typeof state === 'string' ? state : state.mtime;
};

export const withoutQuery = (url: string) => url.replace(/[?#].*$/s, '');

/** Each module read but not yet transformed: its file's modification time, and when it was read. */
export function pendingReads() {
  const read = new Map<string, { mtime: number; at: number; expiry: ReturnType<typeof setTimeout> }>();
  const take = (key: string): { mtime: number; at: number } | undefined => {
    const entry = read.get(key);
    clearTimeout(entry?.expiry);
    read.delete(key);
    return entry;
  };
  return {
    set(key: string, mtime: FileTime) {
      take(key);
      if (typeof mtime !== 'number') return;
      // A load another plugin fails never reaches transform.
      const expiry = setTimeout(() => read.delete(key), STALE_READ_MS);
      expiry.unref();
      read.set(key, { mtime, at: Date.now(), expiry });
    },
    /** The read of module `key`, once: its file's modification time then, and when it was read. */
    take,
    clear() {
      for (const { expiry } of read.values()) clearTimeout(expiry);
      read.clear();
    },
  };
}

export type MissedEvent = 'add' | 'change' | 'unlink';

/** What the watcher owes for a served file, with when the file's state landed where it exists. */
export type Missed = { event: 'add' | 'change'; landed: number } | { event: 'unlink' };

/** What the watcher owes for a file, and whether it is past the time the watcher's own event could still arrive. */
export interface Owed {
  event: MissedEvent;
  due: boolean;
}

/** When the nearest directory above `file` that exists last changed, which a deletion in it did. */
const parentChangedAt = (file: string): number | undefined => {
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    const state = fileStateOf(dir);
    if (typeof state !== 'string') return state.landed;
    if (state === 'unknown' || dirname(dir) === dir) return undefined;
  }
};

/** Whether `owed`'s file shows by its own clock that the change is older than the watcher's latency. */
const provesAge = (file: string, owed: Missed, now: number, latency: number) => {
  const landed = owed.event === 'unlink' ? parentChangedAt(file) : owed.landed;
  return landed !== undefined && landed <= now && now - landed >= latency;
};

/** What a module holds of a file: the modification time of the text it has, or `gone` once the deletion is handled. */
type Stamp = number | 'gone';

/**
 * The event the watcher owes for a file by the stamps of the modules that hold it: `change` when it was modified since
 * one read it, `unlink` when gone, and `add` when it is back after its deletion was handled.
 */
function missedBy(file: string, holders: ReadonlyMap<string, Stamp> | undefined): Missed | undefined {
  if (!holders) return undefined;
  const now = fileStateOf(file);
  if (now === 'unknown') return undefined;
  const stamps = [...holders.values()];
  if (now === 'gone') return stamps.some((stamp) => stamp !== 'gone') ? { event: 'unlink' } : undefined;
  if (stamps.includes('gone')) return { event: 'add', landed: now.landed };
  return stamps.some((stamp) => stamp !== now.mtime) ? { event: 'change', landed: now.landed } : undefined;
}

/**
 * The stamp of a dependency for an importer read at `at`: as changed when its state landed since, since vite may
 * have read it before that, unseen, and as owing its deletion when it is gone with none handled.
 */
function depStampOf(dep: string, at: number, holders: ReadonlyMap<string, Stamp> | undefined): Stamp | undefined {
  const now = fileStateOf(dep);
  if (now === 'unknown') return undefined;
  if (now === 'gone') return holders && [...holders.values()].includes('gone') ? 'gone' : at;
  return now.landed > at ? at : now.mtime;
}

/** Each file found owing an event: the state found, and when that state was first found. */
function suspicions(latency: number) {
  const seen = new Map<string, { state: number | 'gone'; since: number }>();
  return {
    /** Whether `found` has stood `latency` since a look first found that state; a new state starts over. */
    due(file: string, found: Missed, now: number): boolean {
      const state = found.event === 'unlink' ? 'gone' : found.landed;
      let entry = seen.get(file);
      if (entry?.state !== state) {
        entry = { state, since: now };
        seen.set(file, entry);
      }
      return now - entry.since >= latency;
    },
    delete: (file: string) => seen.delete(file),
    clear: () => seen.clear(),
  };
}

/** One module vite read from a file: when, and the files its last finished transform inlined, as `@import`s are. */
interface ServedModule {
  at: number;
  deps: ReadonlySet<string>;
}

/** The key a file is held under by module `importer`, which inlined it, apart from the file's own modules' keys. */
const inlinedIn = (importer: string) => `inlined\0${importer}`;

/**
 * The files vite has served, each stamped once for every module that holds its text, since one file's modules are read
 * at different times: its own, one for each query and environment, and each that inlined it. `latency` is how long after
 * a change the watcher may still report it, in milliseconds.
 */
export function servedFiles(latency: number) {
  const held = new Map<string, Map<string, Stamp>>();
  const modules = new Map<string, ServedModule>();
  const suspects = suspicions(latency);
  /** The files a module outside the client was read from, which no request names by its URL. */
  const serverFiles = new Set<string>();

  /**
   * What the watcher owes `file`, due once the state found has stood `latency` unreported, or at once,
   * `byAge`, when the file's own clock shows the change is older than that.
   */
  const owed = (file: string, now: number, byAge: boolean): Owed | undefined => {
    const found = missedBy(file, held.get(file));
    if (!found) {
      suspects.delete(file);
      return undefined;
    }
    return { event: found.event, due: suspects.due(file, found, now) || (byAge && provesAge(file, found, now, latency)) };
  };

  const hold = (file: string, key: string, stamp: Stamp) => {
    const holders = held.get(file);
    if (holders) holders.set(key, stamp);
    else held.set(file, new Map([[key, stamp]]));
  };

  /** Stops tracking `file` at all. */
  const forget = (file: string) => {
    suspects.delete(file);
    serverFiles.delete(file);
    held.delete(file);
  };

  /** Takes `current` as what module `key` inlines, letting go of each file no module holds any more. */
  const setDeps = (key: string, module: ServedModule, current: ReadonlySet<string>) => {
    for (const dep of module.deps) {
      const holders = current.has(dep) ? undefined : held.get(dep);
      if (holders?.delete(inlinedIn(key)) && holders.size === 0) forget(dep);
    }
    module.deps = new Set(current);
  };

  /** The modules read from `file` itself, by key. */
  const modulesOf = (file: string): [string, ServedModule][] =>
    [...(held.get(file)?.keys() ?? [])].flatMap((key) => {
      const module = modules.get(key);
      return module ? [[key, module]] : [];
    });

  return {
    owed,
    /** Stamps module `key` of `file`, read at `at`, by the client or a server environment. */
    stamp(file: string, key: string, mtime: number, at: number, client: boolean) {
      if (!client) serverFiles.add(file);
      hold(file, key, mtime);
      modules.set(key, { at, deps: modules.get(key)?.deps ?? new Set() });
    },
    serverFiles: () => [...serverFiles],
    /** Takes `current` as everything module `key` inlined in the transform it just finished, each stamped for it. */
    pulledIn(key: string, current: ReadonlySet<string>) {
      const module = modules.get(key);
      if (!module) return;
      setDeps(key, module, current);
      for (const dep of current) {
        const stamp = depStampOf(dep, module.at, held.get(dep));
        if (stamp !== undefined) hold(dep, inlinedIn(key), stamp);
      }
    },
    /** The files any module of `importer` inlined. */
    depsOf: (importer: string): ReadonlySet<string> => new Set(modulesOf(importer).flatMap(([, { deps }]) => [...deps])),
    /** Takes `file` as the watcher now has it, after its `add` or `change`, for every module that holds it. */
    restamp(file: string) {
      suspects.delete(file);
      const holders = held.get(file);
      const now = fileTimeOf(file);
      if (!holders || typeof now !== 'number') return;
      for (const key of holders.keys()) holders.set(key, now);
    },
    /** Marks `file`'s deletion handled: nothing is owed while it stays gone, and an `add` once it is back. */
    gone(file: string) {
      const holders = held.get(file);
      if (!holders) return;
      suspects.delete(file);
      for (const key of holders.keys()) holders.set(key, 'gone');
      for (const [key, module] of modulesOf(file)) setDeps(key, module, new Set());
    },
    /** The files whose deletion has been handled and that have not come back. */
    goneFiles: () => [...held].flatMap(([file, holders]) => ([...holders.values()].includes('gone') ? [file] : [])),
    drop(file: string) {
      for (const [key, module] of modulesOf(file)) {
        setDeps(key, module, new Set());
        modules.delete(key);
      }
      forget(file);
    },
    /** Each file owing an event that is due, by when it was found, and whether any found are not due yet. */
    sweep(now: number): { due: [string, MissedEvent][]; waiting: boolean } {
      const due: [string, MissedEvent][] = [];
      let waiting = false;
      for (const file of held.keys()) {
        const found = owed(file, now, false);
        if (found?.due) due.push([file, found.event]);
        else if (found) waiting = true;
      }
      return { due, waiting };
    },
    clear() {
      held.clear();
      modules.clear();
      serverFiles.clear();
      suspects.clear();
    },
  };
}

export type ServedFiles = ReturnType<typeof servedFiles>;

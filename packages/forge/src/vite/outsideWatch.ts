import { readdirSync, statSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { posix } from 'node:path';
import { isWithin, posixResolve } from './posixPath.ts';

/** What this uses of a dev server's watcher. */
interface Watcher {
  add(paths: readonly string[]): unknown;
  on(event: 'add' | 'unlink', listener: (path: string) => void): unknown;
  emit(event: 'add', path: string): unknown;
}

/** Hears what a source reader reads: each file, and the base of each path its imports are resolved from, as `importBases` gives it. */
export type OnRead = (files: Iterable<string>, bases: Iterable<string>) => void;

/** The watch on what forge's source readers read outside the vite root, where vite's own watcher does not reach. */
export interface OutsideWatch {
  read: OnRead;
  /** Watches with `watcher`, a newly opened server's, from now on: what was read before too. It watches `dirs` whole already.
   *  Returns what stops it. */
  follow(watcher: Watcher, dirs: readonly string[]): () => void;
  /** Forgets what was read, for a new root. */
  reset(): void;
}

const EXTENSIONS = ['mjs', 'js', 'mts', 'ts', 'jsx', 'tsx', 'cjs', 'cts'];

/** The files an import resolved from `base` can name, there or not. */
const candidatesAt = (base: string): string[] => EXTENSIONS.flatMap((ext) => [`${base}.${ext}`, `${base}/index.${ext}`]);

/** How often a directory is looked at for a file added, in milliseconds. */
const LOOK_MS = 1000;

/** One directory's awaited files: which are there, as of the directory's modification time. */
interface Awaited {
  names: Set<string>;
  there: Set<string>;
  mtime: number | undefined;
}

/**
 * Reports each awaited file to `onAdd` as it appears. chokidar cannot be asked to: told to watch files that are not
 * there, it follows only one of each directory's where it polls or uses `fs.watch`, and it lets go of a file deleted.
 */
function awaitFiles(onAdd: (path: string) => void) {
  const dirs = new Map<string, Awaited>();
  let timer: NodeJS.Timeout | undefined;

  const namesIn = (dir: string): readonly string[] => {
    try {
      return readdirSync(dir);
    } catch {
      return [];
    }
  };
  const look = async (dir: string, held: Awaited) => {
    const mtime = await stat(dir).then((s) => s.mtimeMs, () => undefined);
    if (mtime === held.mtime || timer === undefined) return;
    held.mtime = mtime;
    const before = held.there;
    held.there = new Set(namesIn(dir).filter((name) => held.names.has(name)));
    for (const name of held.there) if (!before.has(name)) onAdd(posix.join(dir, name));
  };

  return {
    add(paths: readonly string[]) {
      const fresh = new Map<string, string[]>();
      for (const path of paths) fresh.set(posix.dirname(path), [...(fresh.get(posix.dirname(path)) ?? []), posix.basename(path)]);
      for (const [dir, names] of fresh) {
        // The time is read before the names, so a file added between the two is looked for again.
        const held = dirs.get(dir) ?? { names: new Set(), there: new Set(), mtime: statSync(dir, { throwIfNoEntry: false })?.mtimeMs };
        dirs.set(dir, held);
        const present = new Set(namesIn(dir));
        for (const name of names) {
          if (held.names.has(name)) continue;
          held.names.add(name);
          if (present.has(name)) held.there.add(name);
        }
      }
      if (timer !== undefined || dirs.size === 0) return;
      timer = setInterval(() => {
        for (const [dir, held] of dirs) void look(dir, held);
      }, LOOK_MS);
      timer.unref();
    },
    /** Takes `path` as there, reported by something else. */
    seen: (path: string) => {
      const held = dirs.get(posix.dirname(path));
      if (held?.names.has(posix.basename(path))) held.there.add(posix.basename(path));
    },
    /** Takes `path` as deleted, so the next look reports it if it is back. */
    gone: (path: string) => {
      const held = dirs.get(posix.dirname(path));
      if (held?.there.delete(posix.basename(path))) held.mtime = undefined;
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
      dirs.clear();
    },
  };
}

/**
 * Watches each file read outside `root`, and waits for a file at each path where one could take an import over. Only
 * at those paths, never under the whole directory holding them, which can be a repository's.
 */
export function createOutsideWatch(root: () => string): OutsideWatch {
  /** Every path heard of, inside the root or not, so each is looked at once. */
  const heard = { files: new Set<string>(), bases: new Set<string>() };
  let watch: ((files: readonly string[], bases: readonly string[]) => void) | undefined;

  const fresh = (paths: Iterable<string>, seen: Set<string>): string[] =>
    [...paths].filter((path) => {
      if (seen.has(path)) return false;
      seen.add(path);
      return true;
    });

  return {
    read(files, bases) {
      const [newFiles, newBases] = [fresh(files, heard.files), fresh(bases, heard.bases)];
      if (newFiles.length > 0 || newBases.length > 0) watch?.(newFiles, newBases);
    },
    follow(watcher, dirs) {
      const outside = (path: string) => !path.split('/').includes('node_modules') && ![root(), ...dirs].some((dir) => isWithin(dir, path));
      const awaited = awaitFiles((path) => {
        watcher.add([path]);
        watcher.emit('add', path);
      });
      const mine: typeof watch = (files, bases) => {
        const read = files.filter(outside);
        if (read.length > 0) watcher.add(read);
        awaited.add([...read, ...bases.flatMap(candidatesAt).filter(outside)]);
      };
      watcher.on('add', (path) => awaited.seen(posixResolve(path)));
      watcher.on('unlink', (path) => awaited.gone(posixResolve(path)));
      watch = mine;
      mine([...heard.files], [...heard.bases]);
      return () => {
        awaited.stop();
        if (watch === mine) watch = undefined;
      };
    },
    reset() {
      heard.files.clear();
      heard.bases.clear();
    },
  };
}

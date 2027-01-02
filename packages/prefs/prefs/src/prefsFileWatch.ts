// Hearing that a file may have changed. Its directory is watched, as saving
// puts a new file in its place, and where the directory is not there either,
// the nearest one over it that is.

import { existsSync, type FSWatcher, statSync, watch } from 'node:fs';
import { basename, dirname } from 'node:path';

export interface PathsWatch {
  /** Watch where the paths lie now: some may have moved, or their directories been made or deleted. */
  follow(): void;
  stop(): void;
}

/** The nearest directory over `path` there is, and what in it leads to `path`. */
function nearest(path: string): { directory: string; name: string } {
  const [directory, name] = [dirname(path), basename(path)];
  return existsSync(directory) || directory === path ? { directory, name } : nearest(directory);
}

/** Calls `changed` when something may have happened to a file at one of the paths `pathsNow` answers. It never keeps the
 *  process alive. */
export function watchPaths(pathsNow: () => readonly string[], changed: () => void): PathsWatch {
  /** By directory, a new one at the same path being another. */
  const open = new Map<string, { watcher: FSWatcher; names: Set<string> }>();
  let isWarned = false;

  const openOn = (directory: string): { watcher: FSWatcher; names: Set<string> } => {
    // Its own name is what a directory's deletion is told by.
    const names = new Set<string>();
    const watcher = watch(directory, { persistent: false }, (_, name) => {
      if (name === null || names.has(name)) changed();
    });
    return { watcher, names };
  };
  /** Watches each path's directory, and gives those watched. */
  const openAll = (): Set<string> => new Set(pathsNow().map(nearest).map(({ directory, name }) => {
    const key = `${statSync(directory).ino} ${directory}`;
    const at = open.get(key) ?? openOn(directory);
    if (!open.has(key)) {
      open.set(key, at);
      // One that failed hears nothing more, so the next `follow` opens another.
      at.watcher.on('error', () => {
        if (open.get(key) !== at) return;
        open.delete(key);
        at.watcher.close();
        changed();
      });
    }
    at.names.add(name).add(basename(directory));
    return key;
  }));
  const follow = (tries = 5): void => {
    let kept: Set<string>;
    try {
      for (const { names } of open.values()) names.clear();
      kept = openAll();
    } catch (error) {
      // Deleted since it was found: another is the nearest now.
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' && tries > 1) return follow(tries - 1);
      if (!isWarned) console.warn('[prefs] could not watch a settings file; edits to it are heard of a little later', error);
      isWarned = true;
      return;
    }
    for (const [key, { watcher }] of open) {
      if (kept.has(key)) continue;
      watcher.close();
      open.delete(key);
    }
  };
  follow();
  return {
    follow: () => follow(),
    stop: () => {
      for (const { watcher } of open.values()) watcher.close();
      open.clear();
    },
  };
}

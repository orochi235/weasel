import { type FSWatcher, watch } from 'node:fs';
import { join } from 'node:path';
import { type Git, runGit } from './history.ts';

/** How long a burst of ref writes (a commit writes a lock, renames it, and appends the reflog) is gathered for. */
const SETTLE_MS = 100;

/**
 * Calls `onMove` once `HEAD` moves or a ref changes in the repository holding `root`: a commit, a checkout, a tag.
 * The component history reads only from those, and vite's watcher ignores `.git`. Outside a repository it watches
 * nothing. Returns the stop.
 */
export function watchGitRefs(root: string, onMove: () => void, logError: (err: unknown) => void, git: Git = runGit): () => void {
  const watchers: FSWatcher[] = [];
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const moved = () => {
    clearTimeout(timer);
    timer = setTimeout(onMove, SETTLE_MS);
  };
  const add = (path: string, recursive: boolean, names?: ReadonlySet<string>) => {
    const watcher = watch(path, { recursive, persistent: false }, (_event, name) => {
      if (!names || (name !== null && names.has(String(name)))) moved();
    });
    watcher.on('error', logError);
    watchers.push(watcher);
  };
  git(['rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir'], root).then(
    (out) => {
      if (stopped) return;
      const [dir = '', common = ''] = out.split('\n');
      if (dir === '') return;
      const shared = common === '' ? dir : common;
      try {
        // Not the git dir's every write: `git status` alone rewrites its index.
        add(dir, false, new Set(['HEAD']));
        add(shared, false, new Set(['packed-refs']));
        add(join(shared, 'refs'), true);
      } catch (err) {
        logError(err);
      }
    },
    // Not a repository, or no git to run: there is no history to keep current.
    () => {},
  );
  return () => {
    stopped = true;
    clearTimeout(timer);
    for (const watcher of watchers) watcher.close();
  };
}

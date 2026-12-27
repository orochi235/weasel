import { existsSync, type FSWatcher, readdirSync, readFileSync, statSync, watch } from 'node:fs';
import { join } from 'node:path';
import { type Git, runGit } from './history.ts';

/** How long a burst of ref writes (a commit writes a lock, renames it, and appends the reflog) is gathered for. */
const SETTLE_MS = 100;
/**
 * How often the refs are checked for a move no event reported. Under load macOS's FSEvents reports a write seconds
 * late or never, and libuv discards FSEvents' notice that it dropped one.
 */
const CHECK_MS = 2000;

/** A path's inode, modification time and size, or `-` when it is missing. */
function statStampOf(path: string): string {
  try {
    const { ino, mtimeMs, size } = statSync(path);
    return `${ino}:${mtimeMs}:${size}`;
  } catch {
    return '-';
  }
}

/**
 * What changes when `HEAD`'s commit or a tag does: `HEAD` itself, the branch it names, `packed-refs`, and every
 * directory under `refs/tags`, since git writes a ref by renaming a lock file into place. A repository in the reftable
 * format keeps all of them in tables a `tables.list` names, a worktree's own `HEAD` in a list of its own.
 */
function refsStampOf(dir: string, shared: string): string {
  let head = '';
  try {
    head = readFileSync(join(dir, 'HEAD'), 'utf8');
  } catch {}
  const branch = /^ref: (\S+)/.exec(head)?.[1];
  const parts = [head, statStampOf(join(shared, 'packed-refs')), branch ? statStampOf(join(shared, branch)) : '-'];
  for (const at of new Set([dir, shared])) parts.push(statStampOf(join(at, 'reftable', 'tables.list')));
  const tagDirs = [join(shared, 'refs', 'tags')];
  for (const tagDir of tagDirs) {
    parts.push(statStampOf(tagDir));
    try {
      for (const entry of readdirSync(tagDir, { withFileTypes: true })) if (entry.isDirectory()) tagDirs.push(join(tagDir, entry.name));
    } catch {}
  }
  return parts.join('\n');
}

/**
 * Calls `onMove` once `HEAD`'s commit or a tag changes in the repository holding `root`: a commit, a checkout, a tag.
 * The component history reads only from those, and vite's watcher ignores `.git`. A file event starts a check, which
 * a change is usually reported within a fraction of a second of; a check every two seconds finds one whose event was
 * lost. In a reftable repository any ref's move calls it, as one list names every ref. Outside a repository it watches nothing. Returns the stop.
 */
export function watchGitRefs(root: string, onMove: () => void, logError: (err: unknown) => void, git: Git = runGit): () => void {
  const watchers: FSWatcher[] = [];
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  /** Compares the refs with the last stamp, and reports a change; a no-op until the git dir is known. */
  let check = () => {};
  const moved = () => {
    clearTimeout(timer);
    timer = setTimeout(check, SETTLE_MS);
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
      let stamp = refsStampOf(dir, shared);
      check = () => {
        const next = refsStampOf(dir, shared);
        if (next === stamp) return;
        stamp = next;
        onMove();
      };
      poll = setInterval(check, CHECK_MS);
      poll.unref();
      try {
        // Not the git dir's every write: `git status` alone rewrites its index.
        add(dir, false, new Set(['HEAD']));
        add(shared, false, new Set(['packed-refs']));
        add(join(shared, 'refs'), true);
        for (const at of new Set([dir, shared])) {
          const tables = join(at, 'reftable');
          if (existsSync(tables)) add(tables, false, new Set(['tables.list']));
        }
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
    clearInterval(poll);
    for (const watcher of watchers) watcher.close();
  };
}

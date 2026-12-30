// Keeps one core dump of a vitest process that segfaults, for `scripts/vitest-overlap.mjs` (docs/traps/testing.md, "A vm
// worker that lives a whole run can segfault V8"). A node asks for one with the file `want` in STATE_DIR; the first
// segfault takes that file away and leaves its core there, so capture turns itself off.
//
// A dump takes tens of GB. One from any other end (an out-of-memory abort) is deleted, and so is one left by a process
// vitest started, which inherits the limit.
import { existsSync, readdirSync, renameSync, rmSync, statfsSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const STATE_DIR = join(homedir(), '.local/state/weasel-vm-cores');
/** Where macOS writes `core.<pid>` (`kern.corefile`). */
export const CORES_DIR = '/cores';
const MIN_FREE = 200e9;

const freeBytes = (dir) => {
  const { bavail, bsize } = statfsSync(dir);
  return bavail * bsize;
};

const isLive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/** What captures a core this run, or undefined where the node did not ask for one or has too little disk free for it. */
export function coreCapture({ state = STATE_DIR, cores = CORES_DIR, free = freeBytes, live = isLive, now = Date.now() } = {}) {
  const want = join(state, 'want');
  if (!existsSync(want) || !existsSync(cores) || free(cores) < MIN_FREE) return undefined;
  const claim = () => {
    try {
      rmSync(want);
      return true;
    } catch {
      return false;
    }
  };
  const strays = () => readdirSync(cores).filter((name) => {
    const pid = /^core\.(\d+)$/.exec(name)?.[1];
    if (!pid || live(Number(pid))) return false;
    const stat = statSync(join(cores, name), { throwIfNoEntry: false });
    return stat !== undefined && stat.uid === process.getuid() && stat.birthtimeMs >= now;
  });
  return {
    /** `command` run with cores on, under the same pid. */
    wrap: (command, args) => ['/bin/sh', ['-c', 'ulimit -c unlimited; exec "$0" "$@"', command, ...args]],
    /** Keeps or deletes the core of `pid`, which died by `signal`. Returns where it was kept. */
    settle(pid, signal, about = {}) {
      const core = join(cores, `core.${pid}`);
      if (!existsSync(core)) return undefined;
      if (signal !== 'SIGSEGV' || !claim()) {
        rmSync(core, { force: true });
        return undefined;
      }
      const kept = join(state, `core.${pid}`);
      renameSync(core, kept);
      writeFileSync(`${kept}.json`, JSON.stringify({ pid, signal, node: process.execPath, version: process.version, ...about }, null, 2));
      return kept;
    },
    /** Deletes what this run's other processes left. The wait lets a run beside this one take its own core first. */
    async sweep(wait = 5000) {
      const left = strays();
      if (!left.length) return;
      await new Promise((resolve) => setTimeout(resolve, wait));
      for (const name of left) rmSync(join(cores, name), { force: true });
    },
  };
}

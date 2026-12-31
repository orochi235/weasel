type Untracked = <T>(fn: () => T) => T;
type CommitUntracked = <T>(fn: () => T, commit?: (result: T) => void) => T;
const untrackedCommits = new WeakMap<Untracked, CommitUntracked>();

export function commitAwareUntracked(run: CommitUntracked): Untracked {
  untrackedCommits.set(run, run);
  return run;
}

/** Commit the edit's bookkeeping before the scene's change notice. */
export function untrackedWithCommit<T>(scene: { untracked: Untracked }, fn: () => T, commit: (result: T) => void): T {
  const run = untrackedCommits.get(scene.untracked);
  if (run) return run(fn, commit);
  return scene.untracked(() => {
    const result = fn();
    commit(result);
    return result;
  });
}

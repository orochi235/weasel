import { existsSync } from 'node:fs';
/** What a landing's run and the push after a promotion decide, apart from the processes they start. */

const quoted = (s) => `'${s.replaceAll("'", `'\\''`)}'`;

/**
 * The shell that checks the workspaces holding `changed` paths for unnameable types, or undefined where none is in a
 * workspace: given no path, the check would build every package. A failure prints the line the postbuild prints for that
 * step, which skulkr's lander reads and reruns on `main` (`scripts/audit/steps.mjs`).
 */
export const unnameableShell = (changed) => {
  const dirs = [...new Set(changed.map((path) => /^(?:packages|apps)\/[^/]+(?=\/)/.exec(path)?.[0]).filter(Boolean))].sort();
  if (dirs.length === 0) return undefined;
  return `env CI=1 npm run -s check:unnameable -- --build ${dirs.map(quoted).join(' ')} || { echo 'fleet-fail: postbuild npm run check:unnameable'; exit 1; }`;
};

/**
 * Sends `move` to `remote`'s `main` by fast-forward, through `git`, which throws where git fails. Answers what it did.
 * Throws where `remote` has commits `move` lacks, which a push would have to overwrite.
 */
export const pushTested = (git, { move = 'stable', remote = 'origin', main = 'main' } = {}) => {
  git('fetch', '--quiet', remote, main);
  const theirs = git('rev-parse', `refs/remotes/${remote}/${main}`);
  const ours = git('rev-parse', `refs/heads/${move}`);
  if (Number(git('rev-list', '--count', `${theirs}..${ours}`)) === 0) return `${remote}/${main} already has ${move} (${ours.slice(0, 10)})`;
  const missing = Number(git('rev-list', '--count', `${ours}..${theirs}`));
  if (missing > 0) throw new Error(`not pushed: ${remote}/${main} has ${missing} commit(s) ${move} lacks; merge ${remote}/${main} into ${main}, and the next promotion that passes pushes`);
  git('push', '--quiet', remote, `${ours}:refs/heads/${main}`);
  return `pushed ${move} (${ours.slice(0, 10)}) to ${remote}/${main}`;
};

/**
 * Has the worktree at `dir` hold `move`'s commit, detached so that `move` can still go forward, making the worktree the
 * first time. Answers what it did. Throws where an edit left there is in the way.
 */
export const holdAt = (git, dir, { move = 'stable' } = {}) => {
  const tip = git('rev-parse', `refs/heads/${move}`);
  if (!existsSync(dir)) git('worktree', 'add', '--quiet', '--detach', dir, tip);
  else if (git('-C', dir, 'rev-parse', 'HEAD') === tip) return `${dir} is at ${move} (${tip.slice(0, 10)})`;
  else git('-C', dir, 'checkout', '--quiet', '--detach', tip);
  return `moved ${dir} to ${move} (${tip.slice(0, 10)})`;
};

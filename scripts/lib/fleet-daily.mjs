/** What the daily full run (`scripts/fleet-daily.mjs`) decides: whether the fleet is idle, and which failures were misses. */
import { execFileSync } from 'node:child_process';
import { blobReader, treeFiles } from './test-deps.mjs';
import { fingerprintsFor } from './test-fingerprint.mjs';
import { selectTests } from './test-plan.mjs';

const WINDOW_MS = 3 * 60 * 1000;

/**
 * Whether `jobs` (onto's `jobs --since 3m --json`) leave the fleet idle: none running and none started in
 * the last three minutes, counting no `service`, which runs for days (CLAUDE.md, "Worktrees and the fleet").
 */
export const idleIn = (jobs, now = Date.now()) =>
  !jobs.some((j) => j.kind !== 'service' && (j.state === 'running' || now - Date.parse(j.started) < WINDOW_MS));

export const fleetIdle = () => {
  try {
    return idleIn(JSON.parse(execFileSync('onto', ['jobs', '--since', '3m', '--json'], { encoding: 'utf8' })).jobs ?? []);
  } catch {
    return false;
  }
};

/**
 * The files in `failed` that the ledger holds a pass for under their fingerprint at `commit`: a run
 * selecting by name and skipping by ledger would not have run them.
 */
export const missesIn = ({ root, commit, failed, ledger }) => {
  if (failed.length === 0) return [];
  const files = treeFiles(root, commit);
  const read = blobReader(root, files);
  const { depsOf } = selectTests({ root, files, changed: undefined, read });
  const present = failed.filter((f) => files.has(f));
  const fps = fingerprintsFor({ files, tests: present, depsOf, lock: JSON.parse(read('package-lock.json')) });
  const day = new Date().toISOString().slice(0, 10);
  return present.filter((f) => ledger.has(f, fps.get(f))).map((file) => ({
    file, why: `failed in the daily full run of ${commit.slice(0, 10)} on ${day} with a pass on record under the same fingerprint`,
  }));
};

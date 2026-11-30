/**
 * The safety net under name-level selection and the pass ledger: GitHub CI runs every test on each push to
 * `main` (`.github/workflows/ci.yml`). A file that fails there while the ledger holds a pass for it under the
 * same fingerprint is one the selection missed. `syncCiMisses` reads the latest finished CI run of `main` once
 * per run id and adds such files to the ledger directory's `misses.json`, which every later fleet run sends
 * whatever the ledger says, until someone moves the file to `scripts/fleet-always.json` with a reason.
 *
 * Only steps that run in jsdom or node count: CI's browser, story, smoke and e2e steps fail on GitHub's
 * runners for reasons of their own, so their failures say nothing about the selection.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { blobReader, treeFiles } from './test-deps.mjs';
import { fingerprintsFor } from './test-fingerprint.mjs';
import { openLedger } from './test-ledger.mjs';
import { MISSES, selectTests } from './test-plan.mjs';

const REPO = 'orochi235/weasel';
const STATE = 'ci-misses.json';
const IGNORED_STEP = /browser|stories|smoke|e2e/;
const FAIL = /\bFAIL\b.*?\s((?:packages|apps|scripts|tests)\/\S+?\.test\.[cm]?[jt]sx?)\b/;

/** The test files a `gh run view --log-failed` log shows failing, outside the steps CI's runners spoil. */
export const failedFilesInCiLog = (log) => {
  const files = new Set();
  for (const raw of log.split('\n')) {
    const line = raw.replace(/\x1b\[[0-9;]*m|\^\[\[[0-9;]*m/g, '');
    const [, step = '', text = ''] = line.split('\t');
    if (IGNORED_STEP.test(step)) continue;
    const file = FAIL.exec(text)?.[1];
    if (file) files.add(file);
  }
  return [...files];
};

/**
 * The files in `failed` that the ledger holds a pass for under their fingerprint at `commit`: a run
 * selecting by name and skipping by ledger would not have run them.
 */
export const missesIn = ({ root, commit, failed, ledger, run }) => {
  if (failed.length === 0) return [];
  const files = treeFiles(root, commit);
  const read = blobReader(root, files);
  const { depsOf } = selectTests({ root, files, changed: undefined, read });
  const present = failed.filter((f) => files.has(f));
  const fps = fingerprintsFor({ files, tests: present, depsOf, lock: JSON.parse(read('package-lock.json')) });
  return present.filter((f) => ledger.has(f, fps.get(f))).map((file) => ({
    file, why: `failed in CI run ${run} of ${commit.slice(0, 10)} with a pass on record under the same fingerprint`,
  }));
};

const gh = (...args) => execFileSync('gh', [...args, '-R', REPO], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });

/** Reads CI's latest finished run of `main` if it is new, and records its misses. Never throws. */
export const syncCiMisses = ({ root, dir, say }) => {
  try {
    const statePath = join(dir, STATE);
    const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
    const [latest] = JSON.parse(gh('run', 'list', '--workflow', 'ci.yml', '--branch', 'main', '--status', 'completed', '-L', '1', '--json', 'databaseId,headSha,conclusion'));
    if (!latest || latest.databaseId === state.run) return;
    let misses = [];
    if (latest.conclusion === 'failure') {
      const failed = failedFilesInCiLog(gh('run', 'view', String(latest.databaseId), '--log-failed'));
      misses = missesIn({ root, commit: latest.headSha, failed, ledger: openLedger(dir), run: latest.databaseId });
      const missPath = join(dir, MISSES);
      const known = existsSync(missPath) ? JSON.parse(readFileSync(missPath, 'utf8')) : [];
      const merged = [...known, ...misses.filter((m) => !known.some((k) => k.file === m.file))];
      if (merged.length > known.length) writeFileSync(missPath, `${JSON.stringify(merged, null, 1)}\n`);
    }
    writeFileSync(statePath, `${JSON.stringify({ run: latest.databaseId, commit: latest.headSha.slice(0, 10), misses: misses.length })}\n`);
    if (misses.length > 0) say(`CI run ${latest.databaseId} of main failed ${misses.length} file(s) the ledger had passed: now listed as misses`);
  } catch (err) {
    say(`could not read CI's latest run of main (${err.message.split('\n')[0]}); misses are as last read`);
  }
};

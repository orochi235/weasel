#!/usr/bin/env node
/**
 * Runs the suite on the fleet against a commit, never the working tree.
 *
 * `onto test` ships whatever is on disk, so a run started from a checkout other
 * sessions are editing tests their half-finished files and blames the commit.
 * The job is named for the branch: the one named, or the one checked out when
 * HEAD is tested.
 *
 *   npm run test:fleet                 # HEAD
 *   npm run test:fleet -- <commit>     # any commit
 *   npm run test:fleet -- HEAD --node studio    # the rest goes to `onto test`
 *   npm run test:fleet -- --full       # every test, on a branch too, ignoring the pass ledger
 *   npm run test:fleet -- --no-ledger  # run what the pass ledger already covers too
 *   npm run test:fleet -- --dry        # print the selection, run nothing
 *   npm run test:fleet -- --since <ref>   # select from what the branch changes past <ref>, not main
 *   npm run test:fleet -- HEAD --tests <name>…   # these alone: test files, and checks by npm script name
 *   npm run test:fleet -- --no-checks  # skip ci-checks.gate.ts's checks, which ran on this commit already
 *
 * The browser project runs as a job of its own on a node whose GPU is idle and that nobody is using,
 * beside a job running the rest, when one is free (`scripts/lib/fleet-parts.mjs`); WEASEL_FLEET_SPLIT=0,
 * or naming a node, keeps it one job.
 *
 * On a branch other than main, the test projects run only the files that depend by imported name on what
 * the branch changes (`scripts/lib/test-plan.mjs`), and the gate skips the slow checks whose inputs it
 * leaves alone (`scripts/lib/gate-inputs.mjs`). main runs everything. Either way, a file whose fingerprint
 * already has a pass in the ledger is skipped, and the passes a run's log shows go on record
 * (`scripts/lib/fleet-plan.mjs`).
 *
 * A run that stops as too loaded, which exits 75 (`scripts/vitest-timeout-retries.ts`), or as a vitest process crashes,
 * which exits 70 (`scripts/lib/overlap-verdict.mjs`), is placed again, once; stopping again either way is its exit status.
 *
 * Each test the run says failed under load and passed alone goes on record (`scripts/lib/load-record.mjs`).
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openCommitTree } from './lib/commit-tree.mjs';
import { namedTests } from './lib/named-tests.mjs';
import { killOnSignal, runSuite, shouldPlaceAgain } from './lib/fleet-parts.mjs';
import { passCollector } from './lib/fleet-passes.mjs';
import { planRun, recordRun } from './lib/fleet-plan.mjs';
import { armTree, changedFiles, lockScope, runsEverything } from './lib/fleet-tree.mjs';
import { failedFileOf, firstFor, recordFailed, toRunFirst } from './lib/fleet-first.mjs';
import { SCOPED, TRIGGERS } from './lib/fleet-triggers.mjs';
import { cli } from './lib/help.mjs';
import { appendLoadFailures, loadFailureOf, loadRecordPath, readLoadFailures, recordedLine, repeatOffenders } from './lib/load-record.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const { values, positionals, rest } = cli(import.meta.url, {
  summary: 'Runs the suite on the fleet against a commit (HEAD by default), checked out into a throwaway worktree, never the working tree.',
  positionals: '[<commit>] [<name>…]',
  options: {
    since: { type: 'string', placeholder: '<ref>', description: 'select from what the branch changes past <ref>, not main' },
    full: { type: 'boolean', description: 'run every test, on a branch too, ignoring the pass ledger' },
    'no-ledger': { type: 'boolean', description: 'run the files the pass ledger already covers too' },
    dry: { type: 'boolean', description: 'print the selection and the files it would send, and run nothing' },
    tests: { type: 'boolean', description: 'run only the test files, and ci-checks.gate.ts checks, named after the commit' },
    'no-checks': { type: 'boolean', description: "skip ci-checks.gate.ts's checks, which ran on this commit already" },
  },
  passthrough: true,
  notes: 'Any other flag goes to `onto test`, e.g. `--node studio`.',
});
const { since, full = false, dry = false, 'no-ledger': noLedger = false, 'no-checks': noChecks = false, tests: byName = false } = values;
const ontoArgs = rest;
const say = (line) => console.log(`fleet-test: ${line}`);
const names = positionals.slice(1);
if (byName !== names.length > 0) {
  console.error(byName ? 'fleet-test: --tests needs a commit and then the names' : `fleet-test: unexpected argument '${names[0]}'; name tests with --tests`);
  process.exit(2);
}
const { commit, branch, tree, drop, git } = openCommitTree(ROOT, positionals[0] ?? 'HEAD', 'fleet-');
const jobs = [];
killOnSignal(jobs);
const isAncestor = (a, b) => {
  try {
    git('merge-base', '--is-ancestor', a, b);
    return true;
  } catch {
    return false;
  }
};
// The throwaway tree is detached, so onto cannot read the branch from it.
if (branch && !ontoArgs.includes('--branch')) ontoArgs.unshift('--branch', branch);

/** What the commit changes: against its pushed base for the tree check, and against main for selection. */
const changesOf = () => {
  const base = git('merge-base', commit, 'origin/main');
  // onto's own check that the tree is still the one it synced cannot tell two sessions on this
  // machine apart, so the suite checks the tree itself: `scripts/fleet-tree.gate.ts`.
  const diff = (from) => changedFiles(git('diff', '--raw', '--no-renames', '--no-abbrev', '-z', from, commit));
  // The node builds the tree on `base`, which must be pushed, but the branch changes only what it
  // adds to local main: unpushed main commits would otherwise count as the branch's own changes.
  const local = git('merge-base', commit, 'main');
  const newer = since ? git('merge-base', commit, since) : isAncestor(local, base) ? base : local;
  const branchRun = Boolean(branch) && branch !== 'main' && !full;
  const select = branchRun ? Object.keys(diff(newer)) : undefined;
  const reshaped = branchRun
    ? git('diff', '--name-only', '--no-renames', '--diff-filter=AD', '-z', newer, commit).split('\0').filter(Boolean)
    : undefined;
  const lockAt = (ref) => JSON.parse(git('show', `${ref}:package-lock.json`));
  const locked = select?.includes('package-lock.json') ? lockScope(lockAt(newer), lockAt(commit)) : undefined;
  return { base, newer, files: diff(base), select, reshaped, locked };
};

// Every placement's, each test once.
const loadFailed = new Map();

/** Appends what failed under load to the record. A record that cannot be written leaves the run's status alone. */
const recordLoadFailures = () => {
  if (loadFailed.size === 0) return;
  const path = loadRecordPath();
  try {
    const date = new Date().toISOString();
    appendLoadFailures(path, [...loadFailed].map(([test, file]) => ({ test, file, commit, branch, date })));
    say(recordedLine(loadFailed.size, repeatOffenders(readLoadFailures(path)).length, path));
  } catch (error) {
    say(`load failures not recorded in ${path}: ${error.message}`);
  }
};

/** Arms the tree, runs the suite, and records what failed and what passed. */
const runPlanned = async ({ base, newer, files, select, reshaped, locked }, first, plan) => {
  const { tests } = plan;
  armTree(tree, { commit, branch: branch || undefined, files, select, reshaped, ...(tests && { tests }), ...(locked !== undefined && { lockScope: locked }), ...(first.length > 0 && { first }), ...(checks && { checks }) }, { plan: true });
  if (noChecks) say('--no-checks, so the gate skips the checks ci.yml runs as steps');
  if (first.length > 0) say(`running first the ${first.length} file(s) this branch's last run failed in, stopping if one fails again`);
  say(`tree check armed for ${commit.slice(0, 9)}, ${Object.keys(files).length} changed path(s)`);
  if (select) say(`selecting from the ${select.length} path(s) the branch changes against ${newer.slice(0, 9)}`);
  if (locked !== undefined) say(`the lockfile change reaches ${locked ? locked.join(', ') || 'no workspace' : 'external packages, so everything runs'}`);
  // onto remembers a suite's test count per scope to start the next run's bar from, and a branch's
  // few tests would otherwise seed a full run's.
  const scope = !tests && (!select || runsEverything(select, { triggers: TRIGGERS, scoped: SCOPED, lockScope: locked })) ? 'full' : 'branch';
  const failed = [];
  const passedAlone = new Set();
  const onLine = (line, part) => {
    plan.collector.heard(line, part);
    const file = failedFileOf(line);
    if (file) failed.push(file);
    const load = loadFailureOf(line);
    if (!load) return;
    loadFailed.set(load.test, load.file);
    passedAlone.add(load.file);
  };
  const run = await runSuite({ tree, base, scope, ontoArgs, jobs, onLine, onEnd: plan.collector.ended, say });
  const next = toRunFirst(run.status, failed, passedAlone);
  if (next) recordFailed(ROOT, branch, next);
  recordRun(plan, say);
  return run;
};

let status = 1;
// The checks the gate runs, or undefined for all of them.
let checks;
try {
  say(`${git('log', '-1', '--format=%h %s', commit)}${branch ? ` (${branch})` : ''}`);
  const changes = changesOf();
  const first = firstFor(ROOT, branch);
  const named = byName ? namedTests(tree, names) : undefined;
  checks = noChecks ? [] : named?.checks;
  if (named) say(`running only the ${named.files.length} test file(s) and ${checks.length} check(s) named`);
  const plan = planRun({ tree, commit, changed: changes.select, lockScope: changes.locked, skip: !full && !noLedger && !named, first, named: named?.files, say });
  if (dry) {
    for (const test of plan.tests ?? []) console.log(`  ${test}`);
    status = 0;
  } else {
    for (let attempt = 1; ; attempt++) {
      // A second placement hears its own lines: the first's failures and its stop say nothing about it.
      const run = await runPlanned(changes, first, attempt === 1 ? plan : { ...plan, collector: passCollector(commit) });
      status = run.status;
      if (!shouldPlaceAgain(status, attempt)) {
        if (run.why) say(`${run.why}; the run was already placed again once, so it exits ${status}`);
        break;
      }
      say(`${run.why}; placing the run again (once)`);
    }
  }
} finally {
  recordLoadFailures();
  drop();
}
process.exit(status);

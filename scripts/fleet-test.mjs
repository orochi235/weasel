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
 *   npm run test:fleet -- --no-checks  # skip ci-checks.gate.ts's checks, which ran on this commit already
 *
 * Before sending anything it runs check:size on the commit here (seconds), and stops if that fails.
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
 */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openCommitTree } from './lib/commit-tree.mjs';
import { killOnSignal, runSuite } from './lib/fleet-parts.mjs';
import { planRun, recordRun } from './lib/fleet-plan.mjs';
import { armTree, changedFiles, lockScope, runsEverything } from './lib/fleet-tree.mjs';
import { failedFileOf, firstFor, recordFailed } from './lib/fleet-first.mjs';
import { SCOPED, TRIGGERS } from './lib/fleet-triggers.mjs';
import { cli } from './lib/help.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const { values, positionals, rest } = cli(import.meta.url, {
  summary: 'Runs the suite on the fleet against a commit (HEAD by default), checked out into a throwaway worktree, never the working tree.',
  positionals: '[<commit>]',
  options: {
    since: { type: 'string', placeholder: '<ref>', description: 'select from what the branch changes past <ref>, not main' },
    full: { type: 'boolean', description: 'run every test, on a branch too, ignoring the pass ledger' },
    'no-ledger': { type: 'boolean', description: 'run the files the pass ledger already covers too' },
    dry: { type: 'boolean', description: 'print the selection and the files it would send, and run nothing' },
    'no-checks': { type: 'boolean', description: "skip ci-checks.gate.ts's checks, which ran on this commit already" },
  },
  passthrough: true,
  notes: 'Any other flag goes to `onto test`, e.g. `--node studio`.',
});
const { since, full = false, dry = false, 'no-ledger': noLedger = false, 'no-checks': noChecks = false } = values;
const ontoArgs = rest;
const say = (line) => console.log(`fleet-test: ${line}`);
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

/** Arms the tree, runs the suite, and records what failed and what passed. */
const runPlanned = async ({ base, newer, files, select, reshaped, locked }, first, plan) => {
  const { tests } = plan;
  armTree(tree, { commit, branch: branch || undefined, files, select, reshaped, ...(tests && { tests }), ...(locked !== undefined && { lockScope: locked }), ...(first.length > 0 && { first }), ...(noChecks && { checks: false }) }, { plan: true });
  if (noChecks) say('--no-checks, so the gate skips the checks ci.yml runs as steps');
  if (first.length > 0) say(`running first the ${first.length} file(s) this branch's last run failed in, stopping if one fails again`);
  say(`tree check armed for ${commit.slice(0, 9)}, ${Object.keys(files).length} changed path(s)`);
  if (select) say(`selecting from the ${select.length} path(s) the branch changes against ${newer.slice(0, 9)}`);
  if (locked !== undefined) say(`the lockfile change reaches ${locked ? locked.join(', ') || 'no workspace' : 'external packages, so everything runs'}`);
  // onto remembers a suite's test count per scope to start the next run's bar from, and a branch's
  // few tests would otherwise seed a full run's.
  const scope = !tests && (!select || runsEverything(select, { triggers: TRIGGERS, scoped: SCOPED, lockScope: locked })) ? 'full' : 'branch';
  const failed = [];
  const onLine = (line, part) => {
    plan.collector.heard(line, part);
    const file = failedFileOf(line);
    if (file) failed.push(file);
  };
  const status = await runSuite({ tree, base, scope, ontoArgs, jobs, onLine, say });
  recordFailed(ROOT, branch, status === 0 ? [] : failed);
  recordRun(plan, say);
  return status;
};

/** check:size on the commit's tree, here in seconds, so a size failure never costs a fleet run; the gate runs it again. */
const sizesPass = () =>
  spawnSync(process.execPath, [join(ROOT, 'scripts', 'check-size.mjs'), '--root', tree], { stdio: 'inherit' }).status === 0;

let status = 1;
try {
  say(`${git('log', '-1', '--format=%h %s', commit)}${branch ? ` (${branch})` : ''}`);
  const changes = changesOf();
  const first = firstFor(ROOT, branch);
  const plan = planRun({ tree, commit, changed: changes.select, lockScope: changes.locked, skip: !full && !noLedger, first, say });
  if (dry) {
    for (const test of plan.tests ?? []) console.log(`  ${test}`);
    status = 0;
  } else if (!noChecks && !sizesPass()) {
    say('check:size failed on this commit; nothing sent to the fleet');
  } else status = await runPlanned(changes, first, plan);
} finally {
  drop();
}
process.exit(status);

/**
 * `test:fleet`'s use of the selection and the pass ledger: `planRun` decides which test files a run sends
 * before it starts, and `recordRun` writes the passes that count to the ledger after it ends.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { syncCiMisses } from './ci-misses.mjs';
import { passCollector } from './fleet-passes.mjs';
import { treeFiles } from './test-deps.mjs';
import { ledgerDir, openLedger } from './test-ledger.mjs';
import { ALWAYS_RUN, alwaysRun, applyLedger, pendingMisses, selectTests } from './test-plan.mjs';

const seconds = (t) => `${((performance.now() - t) / 1000).toFixed(1)} s`;

/**
 * The run's plan. `changed` is undefined for a run of everything (main, a bare commit, `--full`); `skip`
 * is false under `--full` or `--no-ledger`, which ignore the ledger, though a run of either still records
 * its passes. `first`, the files the branch's last run failed in, run whatever the ledger says. `tests`
 * is the list the marker carries, or undefined when the run sends every test. `named` are the files `--tests` names, which
 * the run sends in place of its selection.
 */
export const planRun = ({ tree, commit, changed, lockScope, skip, first = [], named, say, env = process.env }) => {
  const dir = ledgerDir(env);
  const read = (path) => readFileSync(join(tree, path), 'utf8');
  const files = treeFiles(tree, commit);
  const always = [...alwaysRun(tree, dir), ...first];
  syncCiMisses({ root: tree, dir, say });
  for (const miss of pendingMisses(tree, dir)) say(`CI's run of main found a miss, run until it is listed in ${ALWAYS_RUN}: ${miss.file} (${miss.why})`);
  const t0 = performance.now();
  const sel = selectTests({ root: tree, files, changed, lockScope, read, cacheDir: dir, always });
  sel.links.save();
  say(sel.everything
    ? `selection: every one of the ${sel.tests.length} test files (${seconds(t0)})`
    : `selection: ${sel.selected.length} of ${sel.tests.length} test files depend by imported name on what the branch changes, or always run (${seconds(t0)})`);
  const t1 = performance.now();
  const ledger = openLedger(dir);
  const { run, skipped, fingerprints } = applyLedger({
    files, selected: sel.selected, depsOf: sel.depsOf, lock: JSON.parse(read('package-lock.json')), ledger: skip ? ledger : null, always,
  });
  say(skip
    ? `ledger: skipping ${skipped.length} of ${sel.selected.length} with a pass on record under the same fingerprint (${seconds(t1)}); --no-ledger runs them`
    : `ledger: not skipping (${seconds(t1)}); passes still go on record`);
  if (ledger.pruned > 0) say(`ledger: pruned ${ledger.pruned} week file(s) older than two weeks from ${dir}`);
  const tests = named ?? (sel.everything && skipped.length === 0 ? undefined : run);
  say(tests ? `sending ${tests.length} test file(s), plus the gate and the tree readers` : 'sending every test file');
  return { tests, fingerprints, ledger, collector: passCollector(commit), commit };
};

/** Records the passes a finished run's log shows that count, under the fingerprints `planRun` computed. */
export const recordRun = ({ fingerprints, ledger, collector, commit }, say) => {
  const passes = collector.passes()
    .filter(({ project }) => project !== 'gate')
    .flatMap(({ file, project }) => (fingerprints.has(file) ? [{ file, project, fp: fingerprints.get(file) }] : []));
  for (const why of collector.refused()) say(`ledger: recording nothing from ${why}`);
  const wrote = ledger.record(passes, { commit });
  say(`ledger: ${passes.length} pass(es) count, ${wrote} new on record`);
};

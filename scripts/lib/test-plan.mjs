/**
 * Which test files a fleet run sends, decided on the controller before the run: the tests whose
 * name-level dependencies (`scripts/lib/test-deps.mjs`) hold a changed path, the changed test files, and
 * the always-run list, or every test when a trigger changes; then, less each file whose fingerprint
 * (`scripts/lib/test-fingerprint.mjs`) already has a pass in the ledger (`scripts/lib/test-ledger.mjs`).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runsEverything, scopeOf } from './fleet-tree.mjs';
import { SCOPED, TREE_READERS, TRIGGERS } from './fleet-triggers.mjs';
import { depGraph, linksTable, resolverFor } from './test-deps.mjs';
import { fingerprintsFor } from './test-fingerprint.mjs';
import { isVitestFile } from './vitest-files.mjs';

/** Test files the tracing has missed, checked in with why: they run on every run and never skip. */
export const ALWAYS_RUN = 'scripts/fleet-always.json';
/** The daily full run's misses not yet in `ALWAYS_RUN`, in the ledger's directory: they run too. */
export const MISSES = 'misses.json';

const readJson = (path, fallback) => {
  try {
    return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : fallback;
  } catch {
    return fallback;
  }
};

/** The always-run files: the checked-in list, plus the daily run's untriaged misses in `ledger`. */
export const alwaysRun = (root, ledger) => [...readJson(join(root, ALWAYS_RUN), []), ...pendingMisses(root, ledger)].map((e) => e.file);

/** The daily run's misses in `ledger` that the checked-in list does not carry yet. */
export const pendingMisses = (root, ledger) => {
  const listed = new Set(readJson(join(root, ALWAYS_RUN), []).map((e) => e.file));
  return ledger ? readJson(join(ledger, MISSES), []).filter((e) => !listed.has(e.file)) : [];
};

/** The seed paths a branch's changes stand for: each scoped trigger replaced by its workspace's files. */
const seedsOf = (changed, files, lockScope) => {
  const seeds = new Set();
  for (const path of changed) {
    const scope = scopeOf(path, { scoped: SCOPED, lockScope });
    if (!scope) seeds.add(path);
    else for (const dir of scope) for (const f of files.keys()) if (f.startsWith(`${dir}/`)) seeds.add(f);
  }
  return seeds;
};

/**
 * The tests a run selects before the ledger. `changed` undefined (main, a bare commit, `--full`) selects
 * every test, as does a changed trigger; `mode` is `name` or, to measure the old way, `module`.
 */
export const selectTests = ({ root, files, changed, lockScope, read, cacheDir, mode = 'name', always = [] }) => {
  const links = linksTable(files, { read, cacheDir });
  const graph = depGraph({ files, resolve: resolverFor(root, files), links, mode });
  const memo = new Map();
  const depsOf = (test) => {
    if (!memo.has(test)) memo.set(test, graph.depsOf(test));
    return memo.get(test);
  };
  const tests = [...files.keys()].filter(isVitestFile);
  const everything = !changed || runsEverything(changed, { triggers: TRIGGERS, scoped: SCOPED, lockScope });
  let selected = tests;
  if (!everything) {
    const seeds = seedsOf(changed, files, lockScope);
    const pinned = new Set(always.filter((f) => files.has(f)));
    const reaching = new Set(graph.testsReaching(tests, seeds));
    selected = tests.filter((t) => pinned.has(t) || reaching.has(t));
  }
  return { tests, selected, everything, depsOf, links };
};

/**
 * Splits `selected` by the ledger: `run` is what still has to run, `skipped` what has a pass on record.
 * `fingerprints` covers every selected file the ledger may record; the always-run files and the tree
 * readers, which run on every branch anyway, are never skipped or recorded.
 */
export const applyLedger = ({ files, selected, depsOf, lock, ledger, always = [] }) => {
  const unledgered = new Set([...always, ...TREE_READERS]);
  const ledgered = selected.filter((t) => !unledgered.has(t));
  const fingerprints = fingerprintsFor({ files, tests: ledgered, depsOf, lock });
  const skipped = ledger ? ledgered.filter((t) => ledger.has(t, fingerprints.get(t))) : [];
  const skip = new Set(skipped);
  return { run: selected.filter((t) => !skip.has(t)), skipped, fingerprints };
};

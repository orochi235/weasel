// What a loaded or flaky machine does to a run, and the second run that settles it. A browser test file
// whose import Chromium dropped on a macOS network change (`net::ERR_NETWORK_CHANGED`) loads no tests and
// fails whole; vitest never runs a file's import again. A file with a timeout in it fails the tests behind the
// stuck one too, by containment (`scripts/vitest-timeout-contain.setup.ts`). A vitest process writes one report of its run
// (`scripts/vitest-load-reruns.ts`), and `scripts/vitest-overlap.mjs` reruns those files.
import { readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { CONTAINED, TIMEOUT_ERROR } from './timeout-error.mjs';

export { TIMEOUT_ERROR };

/** Set to `1` on every vitest `vitest-overlap.mjs` spawns: a file with a timeout in it is run again whole, or is being. */
export const RERUNS_ENV = 'WEASEL_RERUNS';
/** Set to `1` beside it on a rerun, whose own failures nothing runs again. */
export const LAST_RUN_ENV = 'WEASEL_LAST_RUN';

// Set by `watchRequests` (`scripts/vitest-browser-commands.ts`) in the vitest process, read by its reporter
// (`scripts/vitest-load-reruns.ts`); the config, and so each module it imports, may be evaluated more than once.
const NETWORK_CHANGED = Symbol.for('weasel:network-changed');

/** Record that a request of a test page failed with `net::ERR_NETWORK_CHANGED`. */
export function noteNetworkChanged() {
  globalThis[NETWORK_CHANGED] = true;
}

/** Whether this process recorded a network change. */
export function networkChanged() {
  return globalThis[NETWORK_CHANGED] === true;
}

const hasTimeout = (errors = []) => errors.some((e) => TIMEOUT_ERROR.test(e.message ?? ''));
const isContained = (e) => (e.message ?? '').startsWith(CONTAINED);

/** Whether `errors`, one failure's, are all a timeout or its containment, so that its file's rerun decides it. */
export const onlyTimedOut = (errors = []) => errors.length > 0 && errors.every((e) => TIMEOUT_ERROR.test(e.message ?? '') || isContained(e));

/**
 * What one vitest process's run leaves for a rerun: whether a network change dropped a request, the files
 * that loaded no tests, the files where something timed out (each with every test that failed in it for
 * itself, not by containment), and whether anything else failed, which no rerun of those files can settle.
 * A cancelled run counts as that: the tests it never reached are in no rerun. `failedFiles` is every file
 * with a failure in it, and `unplaced` whether anything failed that belongs to no file. `tooLoaded` says the
 * run spent its timeout budget, whatever its process then exits with.
 */
export function loadReport(modules, { root, networkChanged, unhandledErrors = 0, timeoutBudgetSpent = false, interrupted = false }) {
  const files = [];
  const failedFiles = new Set();
  const timedOut = new Map();
  const unplaced = unhandledErrors > 0 || timeoutBudgetSpent || interrupted;
  let otherFailures = unplaced;
  for (const m of modules) {
    const file = relative(root, m.moduleId);
    const tests = [...m.children.allTests()];
    const failed = tests.filter((t) => t.result().state === 'failed');
    // A `beforeAll` or `afterAll` that ran out of time leaves its error on the file or its `describe`.
    const hookTimedOut = [m, ...m.children.allSuites()].some((s) => hasTimeout(s.errors()));
    if (m.state() === 'failed' || failed.length > 0) failedFiles.add(file);
    if (hookTimedOut || failed.some((t) => hasTimeout(t.result().errors))) {
      const names = timedOut.get(file) ?? new Set();
      for (const t of failed) {
        const errors = t.result().errors ?? [];
        if (errors.length === 0 || !errors.every(isContained)) names.add(t.fullName);
      }
      timedOut.set(file, names);
    } else if (tests.length === 0 && m.errors().length > 0) files.push(file);
    else if (m.state() === 'failed' || failed.length > 0) otherFailures = true;
  }
  return {
    networkChanged: Boolean(networkChanged),
    tooLoaded: timeoutBudgetSpent,
    files,
    failedFiles: [...failedFiles],
    unplaced,
    otherFailures,
    timedOut: [...timedOut].map(([file, names]) => ({ file, failed: [...names] })),
  };
}

/** Marks the report at `path` as a void run's, whose failures a rerun must not settle. Does nothing where none was written. */
export function voidLoadReport(path) {
  let report;
  try {
    report = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return;
  }
  writeFileSync(path, JSON.stringify({ ...report, voided: true }));
}

/**
 * The files to run again, from every process's report (`null` where a process wrote none): those a network
 * change kept from loading, and each process's timed-out ones. `settles` names the processes whose exit
 * codes their reruns stand in for: those that failed only on files that are run again.
 */
export function rerunPlan(reports) {
  const files = new Set();
  const settles = [];
  const timeoutRuns = [];
  reports.forEach((r, i) => {
    if (!r) return;
    const slow = r.timedOut.map((t) => t.file);
    const dropped = r.networkChanged ? r.files.filter((f) => !slow.includes(f)) : [];
    dropped.forEach((f) => files.add(f));
    if (slow.length) {
      // A hook that ran out of time leaves its tests skipped or contained, so the file alone names what failed.
      const failed = r.timedOut.flatMap((t) => (t.failed.length ? t.failed.map((name) => `${t.file} > ${name}`) : [t.file]));
      timeoutRuns.push({ process: i, files: slow.sort(), failed });
    }
    const uncovered = r.files.some((f) => !dropped.includes(f) && !slow.includes(f));
    if ((dropped.length || slow.length) && !r.otherFailures && !r.voided && !uncovered) settles.push(i);
  });
  return { files: [...files].sort(), settles, timeoutRuns };
}

/**
 * The files of a rerun that passed in it, by how it ended: all of them when it exited 0. When it failed, those its
 * report has no failure in, and none where a failure belongs to no file or the report names no failed file at all.
 */
export function passedAlone(files, { code, report }) {
  if (code === 0) return files;
  if (!report || report.unplaced || report.voided || report.failedFiles.length === 0) return [];
  return files.filter((f) => !report.failedFiles.includes(f));
}

/**
 * The argv that runs `files` of a run again, one at a time. The first run's worker count goes, since vitest
 * refuses two, and so does its shard, which would cut the few files into slices.
 */
export function rerunArgs(argv, files) {
  const kept = argv.filter((a, i) => !/^--(maxWorkers|shard)(=|$)/.test(a) && !/^--(maxWorkers|shard)$/.test(argv[i - 1] ?? ''));
  return [...mustRun(kept), ...files, '--maxWorkers=1'];
}

/** `argv` less `--passWithNoTests`, under which a rerun that found none of its files would pass for them. */
export function mustRun(argv) {
  return argv.filter((a) => !/^--pass-?with-?no-?tests(=|$)/i.test(a));
}

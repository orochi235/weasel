// What a loaded or flaky machine does to a run, and the second run that settles it. A browser test file
// whose import Chromium dropped on a macOS network change (`net::ERR_NETWORK_CHANGED`) loads no tests and
// fails whole; vitest retries tests, never a file's import. A file with a timeout in it fails again in the
// tests behind the stuck one. A vitest process writes one report of its run
// (`scripts/vitest-load-reruns.ts`), and `scripts/vitest-overlap.mjs` reruns those files.
import { relative } from 'node:path';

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

/** The message vitest gives a test or a hook that ran out of time. */
export const TIMEOUT_ERROR = /^(Test|Hook) timed out in \d+ms/;

const hasTimeout = (errors = []) => errors.some((e) => TIMEOUT_ERROR.test(e.message ?? ''));

/**
 * What one vitest process's run leaves for a rerun: whether a network change dropped a request, the files
 * that loaded no tests, the files where something timed out (each with every test that failed in it), and
 * whether anything else failed, which no rerun of those files can settle. A cancelled run counts as that:
 * the tests it never reached are in no rerun.
 */
export function loadReport(modules, { root, networkChanged, unhandledErrors = 0, timeoutBudgetSpent = false, interrupted = false }) {
  const files = [];
  const timedOut = new Map();
  let otherFailures = unhandledErrors > 0 || timeoutBudgetSpent || interrupted;
  for (const m of modules) {
    const file = relative(root, m.moduleId);
    const tests = [...m.children.allTests()];
    const failed = tests.filter((t) => t.result().state === 'failed');
    // A `beforeAll` or `afterAll` that ran out of time leaves its error on the file or its `describe`.
    const hookTimedOut = [m, ...m.children.allSuites()].some((s) => hasTimeout(s.errors()));
    if (hookTimedOut || failed.some((t) => hasTimeout(t.result().errors))) {
      const names = timedOut.get(file) ?? new Set();
      failed.forEach((t) => names.add(t.fullName));
      timedOut.set(file, names);
    } else if (tests.length === 0 && m.errors().length > 0) files.push(file);
    else if (m.state() === 'failed' || failed.length > 0) otherFailures = true;
  }
  return {
    networkChanged: Boolean(networkChanged),
    files,
    otherFailures,
    timedOut: [...timedOut].map(([file, names]) => ({ file, failed: [...names] })),
  };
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
      // A hook that ran out of time leaves its tests skipped, so the file alone names what failed.
      const failed = r.timedOut.flatMap((t) => (t.failed.length ? t.failed.map((name) => `${t.file} > ${name}`) : [t.file]));
      timeoutRuns.push({ process: i, files: slow.sort(), failed });
    }
    const uncovered = r.files.some((f) => !dropped.includes(f) && !slow.includes(f));
    if ((dropped.length || slow.length) && !r.otherFailures && !uncovered) settles.push(i);
  });
  return { files: [...files].sort(), settles, timeoutRuns };
}

/**
 * The argv that runs `files` of a run again, one at a time. The first run's worker count goes, since vitest
 * refuses two, and so does its shard, which would cut the few files into slices.
 */
export function timeoutRerunArgs(argv, files) {
  const kept = argv.filter((a, i) => !/^--(maxWorkers|shard)(=|$)/.test(a) && !/^--(maxWorkers|shard)$/.test(argv[i - 1] ?? ''));
  return [...kept, ...files, '--maxWorkers=1'];
}

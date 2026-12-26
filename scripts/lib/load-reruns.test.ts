import { describe, expect, it } from 'vitest';
import {
  TIMEOUT_ERROR,
  loadReport,
  networkChanged,
  noteNetworkChanged,
  rerunPlan,
  timeoutRerunArgs,
  type ReportedModule,
} from './load-reruns.mjs';

const mod = (file: string, tests: string[], errors: Error[] = []): ReportedModule => ({
  moduleId: `/repo/${file}`,
  state: () => (errors.length || tests.includes('failed') ? 'failed' : 'passed'),
  errors: () => errors,
  children: {
    allTests: () => tests.map((state, i) => ({ fullName: `t${i}`, result: () => ({ state }) })),
    allSuites: () => [],
  },
});

const opts = { root: '/repo', networkChanged: true };

const timeout = new Error('Test timed out in 20000ms.\nIf this is a long-running test…');
const hookTimeout = new Error('Hook timed out in 10000ms.');

type Case = [name: string, state: string, ...errors: Error[]];
const named = (file: string, cases: Case[], errors: Error[] = [], suiteErrors: Error[] = []): ReportedModule => ({
  moduleId: `/repo/${file}`,
  state: () => (errors.length || suiteErrors.length || cases.some(([, state]) => state === 'failed') ? 'failed' : 'passed'),
  errors: () => errors,
  children: {
    allTests: () => cases.map(([fullName, state, ...e]) => ({ fullName, result: () => ({ state, errors: e }) })),
    allSuites: () => (suiteErrors.length ? [{ errors: () => suiteErrors }] : []),
  },
});

const stuck = named('a.test.ts', [
  ['s > slow', 'failed', timeout],
  ['s > next', 'failed', new Error('expected 1 to be 2')],
  ['s > last', 'failed', new Error('expected 3 to be 4')],
  ['s > fine', 'passed'],
]);
const stuckEntry = { file: 'a.test.ts', failed: ['s > slow', 's > next', 's > last'] };

describe('loadReport', () => {
  it('lists the files that loaded no tests', () => {
    const r = loadReport([mod('a.browser.test.ts', ['passed']), mod('b.browser.test.ts', [], [new Error('Failed to fetch')])], opts);
    expect(r).toEqual({ networkChanged: true, files: ['b.browser.test.ts'], otherFailures: false, timedOut: [] });
  });

  it('marks a failed test, an unhandled error, or a spent timeout budget', () => {
    expect(loadReport([mod('a.test.ts', ['failed'])], opts).otherFailures).toBe(true);
    expect(loadReport([], { ...opts, unhandledErrors: 1 }).otherFailures).toBe(true);
    expect(loadReport([], { ...opts, timeoutBudgetSpent: true }).otherFailures).toBe(true);
  });

  it('does not count a file that loaded and then failed in a hook as a load failure', () => {
    const r = loadReport([mod('a.test.ts', ['skipped'], [new Error('beforeAll')])], opts);
    expect(r.files).toEqual([]);
    expect(r.otherFailures).toBe(true);
  });
});

describe('loadReport of timed-out files', () => {
  it('lists every test that failed in a file where one timed out, and counts none of them as other failures', () => {
    const r = loadReport([stuck], opts);
    expect(r.timedOut).toEqual([stuckEntry]);
    expect(r.otherFailures).toBe(false);
  });

  it('counts a failure in another file', () => {
    const r = loadReport([stuck, named('b.test.ts', [['b', 'failed', new Error('no')]])], opts);
    expect(r.timedOut).toEqual([stuckEntry]);
    expect(r.otherFailures).toBe(true);
  });

  it('counts a file whose later tests failed by containment as timed out, with their failures', () => {
    const contained = new Error('weasel: contained: an earlier test in this file timed out (s > slow)');
    const r = loadReport([named('a.test.ts', [['s > slow', 'failed', timeout], ['s > next', 'failed', contained], ['s > last', 'failed', contained]])], opts);
    expect(r.timedOut).toEqual([stuckEntry]);
    expect(r.otherFailures).toBe(false);
    expect(TIMEOUT_ERROR.test(contained.message)).toBe(false);
  });

  it('leaves out a file whose only timeout is on a test that passed', () => {
    const r = loadReport([named('a.test.ts', [['slow', 'passed', timeout], ['bad', 'failed', new Error('no')]])], opts);
    expect(r.timedOut).toEqual([]);
    expect(r.otherFailures).toBe(true);
  });

  it('counts a hook timeout on the module or on a suite, rather than a load failure', () => {
    const r = loadReport([named('a.test.ts', [], [hookTimeout]), named('b.test.ts', [['b', 'skipped']], [], [hookTimeout])], opts);
    expect(r.timedOut).toEqual([
      { file: 'a.test.ts', failed: [] },
      { file: 'b.test.ts', failed: [] },
    ]);
    expect(r.files).toEqual([]);
    expect(r.otherFailures).toBe(false);
  });

  it('lists a file two projects ran once', () => {
    const r = loadReport([stuck, stuck], opts);
    expect(r.timedOut).toEqual([stuckEntry]);
  });

  it('marks a run that was cancelled, whose other tests never ran', () => {
    expect(loadReport([stuck], { ...opts, interrupted: true }).otherFailures).toBe(true);
  });
});

describe('TIMEOUT_ERROR', () => {
  it('matches a test or hook timeout and nothing else', () => {
    expect([timeout, hookTimeout, new Error('expected 1 to be 2')].map((e) => TIMEOUT_ERROR.test(e.message))).toEqual([true, true, false]);
  });
});

describe('rerunPlan', () => {
  const failedLoad = { networkChanged: true, files: ['b.browser.test.ts'], otherFailures: false, timedOut: [] };
  const timedOutRun = { networkChanged: false, files: [], otherFailures: false, timedOut: [stuckEntry] };
  const clean = { networkChanged: false, files: [], otherFailures: false, timedOut: [] };
  const timeoutRun = {
    process: 0,
    files: ['a.test.ts'],
    failed: ['a.test.ts > s > slow', 'a.test.ts > s > next', 'a.test.ts > s > last'],
  };

  it('reruns the timed-out files of each process that has them', () => {
    expect(rerunPlan([timedOutRun, clean])).toEqual({ files: [], settles: [0], timeoutRuns: [timeoutRun] });
    expect(rerunPlan([{ ...timedOutRun, otherFailures: true }, clean])).toEqual({ files: [], settles: [], timeoutRuns: [timeoutRun] });
  });

  it('names a file that failed with no failed test by the file alone', () => {
    const hook = { ...timedOutRun, timedOut: [{ file: 'h.test.ts', failed: [] }] };
    expect(rerunPlan([hook]).timeoutRuns).toEqual([{ process: 0, files: ['h.test.ts'], failed: ['h.test.ts'] }]);
  });

  it('plans both kinds of rerun, and no file twice', () => {
    const both = { ...timedOutRun, networkChanged: true, files: ['a.test.ts', 'b.browser.test.ts'] };
    expect(rerunPlan([both])).toEqual({ files: ['b.browser.test.ts'], settles: [0], timeoutRuns: [timeoutRun] });
  });

  it('does not settle a process with a load failure no rerun covers', () => {
    const unexplained = { ...timedOutRun, files: ['b.browser.test.ts'] };
    expect(rerunPlan([unexplained]).settles).toEqual([]);
  });

  it('reruns load failures only in a run that logged a network change', () => {
    expect(rerunPlan([{ ...failedLoad, networkChanged: false }, null])).toEqual({ files: [], settles: [], timeoutRuns: [] });
    expect(rerunPlan([null, failedLoad])).toEqual({ files: ['b.browser.test.ts'], settles: [1], timeoutRuns: [] });
  });

  it('leaves the verdict of a process that failed on anything else', () => {
    expect(rerunPlan([{ ...failedLoad, otherFailures: true }])).toEqual({ files: ['b.browser.test.ts'], settles: [], timeoutRuns: [] });
  });
});

describe('timeoutRerunArgs', () => {
  it('appends the files with one worker, dropping the worker count and shard of the first run', () => {
    const argv = ['run', '--project=core', '--maxWorkers=8', '--shard', '2/3', '--maxWorkers', '4', '--shard=1/2', '--reporter=default'];
    expect(timeoutRerunArgs(argv, ['a.test.ts'])).toEqual(['run', '--project=core', '--reporter=default', 'a.test.ts', '--maxWorkers=1']);
  });
});

describe('noteNetworkChanged', () => {
  it('is read back by networkChanged', () => {
    noteNetworkChanged();
    expect(networkChanged()).toBe(true);
  });
});

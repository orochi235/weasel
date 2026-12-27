import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  TIMEOUT_ERROR,
  loadReport,
  networkChanged,
  noteNetworkChanged,
  rerunPlan,
  rerunArgs,
  voidLoadReport,
  type LoadReport,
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
    expect(r).toEqual({
      networkChanged: true, tooLoaded: false, files: ['b.browser.test.ts'], failedFiles: ['b.browser.test.ts'], unplaced: false, otherFailures: false, timedOut: [],
    });
  });

  it('marks a failed test, an unhandled error, or a spent timeout budget', () => {
    expect(loadReport([mod('a.test.ts', ['failed'])], opts).otherFailures).toBe(true);
    expect(loadReport([mod('a.test.ts', ['failed'])], opts)).toMatchObject({ failedFiles: ['a.test.ts'], unplaced: false });
    expect(loadReport([], { ...opts, unhandledErrors: 1 })).toMatchObject({ otherFailures: true, unplaced: true, tooLoaded: false });
    expect(loadReport([], { ...opts, timeoutBudgetSpent: true })).toMatchObject({ otherFailures: true, unplaced: true, tooLoaded: true });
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

  it('counts a file whose later tests failed by containment as timed out, naming none of them', () => {
    const contained = new Error('weasel: contained: an earlier test in this file timed out (s > slow)');
    const r = loadReport([named('a.test.ts', [['s > slow', 'failed', timeout], ['s > next', 'failed', contained], ['s > last', 'failed', contained]])], opts);
    expect(r.timedOut).toEqual([{ file: 'a.test.ts', failed: ['s > slow'] }]);
    expect(r.otherFailures).toBe(false);
    expect(TIMEOUT_ERROR.test(contained.message)).toBe(false);
  });

  it('names no test where every failure is by containment, and one that also failed for itself', () => {
    const contained = new Error('weasel: contained: an earlier test in this file timed out (s)');
    const hook = named('a.test.ts', [['s > first', 'skipped'], ['after', 'failed', contained]], [], [hookTimeout]);
    expect(loadReport([hook], opts).timedOut).toEqual([{ file: 'a.test.ts', failed: [] }]);
    const own = named('a.test.ts', [['slow', 'failed', timeout], ['after', 'failed', contained, new Error('no')]]);
    expect(loadReport([own], opts).timedOut).toEqual([{ file: 'a.test.ts', failed: ['slow', 'after'] }]);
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
  const clean: LoadReport = { networkChanged: false, tooLoaded: false, files: [], failedFiles: [], unplaced: false, otherFailures: false, timedOut: [] };
  const failedLoad = { ...clean, networkChanged: true, files: ['b.browser.test.ts'] };
  const timedOutRun = { ...clean, timedOut: [stuckEntry] };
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

  it('does not settle a process whose run was void', () => {
    expect(rerunPlan([{ ...timedOutRun, voided: true }]).settles).toEqual([]);
  });

  it('leaves the verdict of a process that failed on anything else', () => {
    expect(rerunPlan([{ ...failedLoad, otherFailures: true }])).toEqual({ files: ['b.browser.test.ts'], settles: [], timeoutRuns: [] });
  });
});

describe('voidLoadReport', () => {
  it('marks the report on disk, and lets one never written be', () => {
    const dir = mkdtempSync(join(tmpdir(), 'void-report-'));
    const path = join(dir, '0.json');
    voidLoadReport(path);
    voidLoadReport(undefined);
    writeFileSync(path, JSON.stringify({ otherFailures: false }));
    voidLoadReport(path);
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ otherFailures: false, voided: true });
    rmSync(dir, { recursive: true });
  });
});

describe('rerunArgs', () => {
  it('appends the files with one worker, dropping the worker count and shard of the first run', () => {
    const argv = ['run', '--project=core', '--maxWorkers=8', '--shard', '2/3', '--maxWorkers', '4', '--shard=1/2', '--reporter=default'];
    expect(rerunArgs(argv, ['a.test.ts'])).toEqual(['run', '--project=core', '--reporter=default', 'a.test.ts', '--maxWorkers=1']);
  });

  it('never lets a rerun that finds no file pass', () => {
    expect(rerunArgs(['run', '--project=browser', '--passWithNoTests'], ['a.test.ts'])).toEqual(['run', '--project=browser', 'a.test.ts', '--maxWorkers=1']);
  });
});

describe('noteNetworkChanged', () => {
  it('is read back by networkChanged', () => {
    noteNetworkChanged();
    expect(networkChanged()).toBe(true);
  });
});

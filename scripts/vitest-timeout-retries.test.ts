import { describe, expect, it } from 'vitest';
import { claimRun, onTimeout, RETRY_TIMEOUTS, timedOut, timeoutReport, timeoutRetries, TimeoutReporter, TOO_LOADED_EXIT } from './vitest-timeout-retries';

const test = (name: string, state: 'passed' | 'failed', ...messages: string[]) => ({
  fullName: name,
  module: { moduleId: 'a.test.ts' },
  result: () => ({ state, errors: messages.map((message) => ({ message })) }) as never,
});

describe('what a timeout does', () => {
  it('is contained and never retried under the wrapper that reruns its file, and retried once elsewhere', () => {
    expect(onTimeout({ WEASEL_RERUNS: '1' })).toEqual({
      reruns: true, retry: 0, contain: [expect.stringMatching(/\/scripts\/vitest-timeout-contain\.setup\.ts$/)], realm: [],
    });
    expect(onTimeout({})).toEqual({
      reruns: false, retry: RETRY_TIMEOUTS, contain: [], realm: [expect.stringMatching(/\/scripts\/vitest-retry-realm\.setup\.ts$/)],
    });
  });

  it('is retried for a test or hook timeout and nothing else', () => {
    expect(RETRY_TIMEOUTS.count).toBe(1);
    expect(RETRY_TIMEOUTS.condition.test('Test timed out in 5000ms.\nIf this is a long-running test…')).toBe(true);
    expect(RETRY_TIMEOUTS.condition.test('Hook timed out in 10000ms.')).toBe(true);
    expect(RETRY_TIMEOUTS.condition.test('expected 1 to be 2')).toBe(false);
  });
});

describe('timeout report', () => {
  it('finds each test that timed out once, and none that failed by containment', () => {
    const found = timedOut([
      test('slow', 'failed', 'Test timed out in 5000ms.'),
      test('stuck', 'failed', 'Hook timed out in 10000ms.', 'Test timed out in 5000ms.'),
      test('after', 'failed', 'weasel: contained: an earlier test in this file timed out (slow)'),
      test('wrong', 'failed', 'expected 1 to be 2'),
      test('fine', 'passed'),
    ]);
    expect(found).toEqual([{ name: 'a.test.ts > slow', passed: false }, { name: 'a.test.ts > stuck', passed: false }]);
  });

  it('prints where a timed-out attempt was waiting, when the test recorded it', () => {
    const slow = { ...test('slow', 'failed', 'Test timed out in 5000ms.'), meta: () => ({ waitingOn: ['Error: mount\n    at a.test.ts:3:9'] }) };
    expect(timeoutReport(timedOut([slow]), { reruns: true })?.warning).toContain('    waiting on Error: mount\n        at a.test.ts:3:9');
  });

  it('warns for every timeout, and fails the run only past the budget', () => {
    expect(timeoutReport([], { reruns: true })).toBeNull();
    const ten = Array.from({ length: 10 }, (_, i) => ({ name: `t${i}`, passed: false }));
    expect(timeoutReport(ten, { reruns: true })).toMatchObject({ error: null });
    expect(timeoutReport(ten, { reruns: true })!.warning).toMatch(/^⚠ 10 test\(s\) timed out:\n  t0\n/);
    expect(timeoutReport([...ten, { name: 't10', passed: false }], { reruns: true })!.error).toContain('more than the 10 a run allows');
  });

  it('says how each retry went where timeouts are retried', () => {
    const found = timedOut([test('slow', 'passed', 'Test timed out in 5000ms.'), test('stuck', 'failed', 'Test timed out in 5000ms.', 'Test timed out in 5000ms.')]);
    expect(timeoutReport(found, { reruns: false })!.warning).toBe(
      '⚠ 2 test(s) timed out and were retried once:\n  passed on retry  a.test.ts > slow\n  failed again    a.test.ts > stuck',
    );
    const eleven = Array.from({ length: 11 }, (_, i) => ({ name: `t${i}`, passed: true }));
    expect(timeoutReport(eleven, { reruns: false })!.error).toContain('11 tests timed out, more than the 10 a run may retry');
  });

  it('adds its reporter once a run, however many times the config is evaluated', () => {
    expect(claimRun({})).toBe(true);
    const run = { config: { reporters: [] as unknown[] } };
    for (let i = 0; i < 11; i++) {
      const plugin = timeoutRetries({ reruns: true }) as unknown as { configureVitest(ctx: { vitest: unknown }): void };
      plugin.configureVitest({ vitest: run });
    }
    expect(run.config.reporters).toHaveLength(1);
  });
});

describe('a run past the timeout budget', () => {
  const slow = (i: number) => test(`slow${i}`, 'failed', 'Test timed out in 5000ms.') as never;

  /** Feeds `cases` to a reporter, then ends the run; what it cancelled with, logged, and set as the exit code. */
  const fed = (cases: never[], { reruns = true, cancel = async () => {} }: { reruns?: boolean; cancel?: () => Promise<void> } = {}) => {
    const cancelled: string[] = [];
    const logged: string[] = [];
    const vitest = {
      cancelCurrentRun: (reason: string) => (cancelled.push(reason), cancel()),
      logger: { log: (line: string) => logged.push(line), warn: () => {}, error: () => {} },
    };
    const had = process.exitCode;
    process.exitCode = undefined;
    try {
      const reporter = new TimeoutReporter(vitest as never, { reruns });
      for (const testCase of cases) reporter.onTestCaseResult(testCase);
      const code = process.exitCode;
      // vitest sets 1 for a cancelled run just before this hook.
      process.exitCode = 1;
      reporter.onTestRunEnd([{ children: { allTests: () => cases } } as never]);
      return { cancelled, logged, code, atEnd: process.exitCode };
    } finally {
      process.exitCode = had;
    }
  };

  it('stops the run at the eleventh test to time out, once', () => {
    const run = fed(Array.from({ length: 13 }, (_, i) => slow(i)));
    expect(run.cancelled).toEqual(['too-loaded']);
    expect(run.logged.join('')).toContain('weasel: too-loaded: 11 tests timed out, more than the 10 a run allows');
    expect(run.code).toBe(TOO_LOADED_EXIT);
    expect(run.atEnd).toBe(75);
  });

  it('lets ten run on, counting a test once and never a contained one', () => {
    const ten = Array.from({ length: 10 }, (_, i) => slow(i));
    const contained = test('after', 'failed', 'weasel: contained: an earlier test in this file timed out (slow0)') as never;
    const run = fed([...ten, ten[0], contained]);
    expect(run.cancelled).toEqual([]);
    expect(run.code).toBeUndefined();
  });

  it('survives a cancel that fails, naming it', async () => {
    const run = fed(Array.from({ length: 11 }, (_, i) => slow(i)), { cancel: () => Promise.reject(new Error('pool gone')) });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(run.logged.join('')).toContain('weasel: cancel-failed: pool gone');
    expect(run.atEnd).toBe(75);
  });

  it('runs to its end and fails with 1 where nothing reruns its files', () => {
    const run = fed(Array.from({ length: 13 }, (_, i) => slow(i)), { reruns: false });
    expect(run).toMatchObject({ cancelled: [], logged: [], code: undefined, atEnd: 1 });
  });
});

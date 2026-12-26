import { describe, expect, it } from 'vitest';
import { claimRun, timedOut, timeoutReport, timeoutRetries } from './vitest-timeout-retries';

const test = (name: string, state: 'passed' | 'failed', ...messages: string[]) => ({
  fullName: name,
  module: { moduleId: 'a.test.ts' },
  result: () => ({ state, errors: messages.map((message) => ({ message })) }) as never,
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
    expect(found).toEqual([{ name: 'a.test.ts > slow' }, { name: 'a.test.ts > stuck' }]);
  });

  it('prints where a timed-out attempt was waiting, when the test recorded it', () => {
    const slow = { ...test('slow', 'failed', 'Test timed out in 5000ms.'), meta: () => ({ waitingOn: ['Error: mount\n    at a.test.ts:3:9'] }) };
    expect(timeoutReport(timedOut([slow]))?.warning).toContain('    waiting on Error: mount\n        at a.test.ts:3:9');
  });

  it('warns for every timeout, and fails the run only past the budget', () => {
    expect(timeoutReport([])).toBeNull();
    const ten = Array.from({ length: 10 }, (_, i) => ({ name: `t${i}` }));
    expect(timeoutReport(ten)).toMatchObject({ error: null });
    expect(timeoutReport(ten)!.warning).toMatch(/^⚠ 10 test\(s\) timed out:\n  t0\n/);
    expect(timeoutReport([...ten, { name: 't10' }])!.error).toContain('more than the 10');
  });

  it('adds its reporter once a run, however many times the config is evaluated', () => {
    expect(claimRun({})).toBe(true);
    const run = { config: { reporters: [] as unknown[] } };
    for (let i = 0; i < 11; i++) {
      const plugin = timeoutRetries() as unknown as { configureVitest(ctx: { vitest: unknown }): void };
      plugin.configureVitest({ vitest: run });
    }
    expect(run.config.reporters).toHaveLength(1);
  });
});

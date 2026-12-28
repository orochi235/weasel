import { describe, expect, it, vi } from 'vitest';
import FleetFailReporter, { failLine, passLine } from './vitest-fleet-fail.mjs';

describe('the fleet-fail line', () => {
  it('names the project, file and test', () => {
    expect(failLine('weasel-ui', 'packages/ui/src/a.test.tsx', 'Bar > drags')).toBe('fleet-fail: weasel-ui packages/ui/src/a.test.tsx :: Bar > drags');
  });

  it('names a gate check by its npm script', () => {
    expect(failLine('gate', 'scripts/ci-checks.gate.ts', 'npm run check:needs')).toBe('fleet-fail: gate check:needs');
  });

  it('names a file that failed with no failing test', () => {
    expect(failLine('browser (chromium)', 'apps/x.browser.test.tsx')).toBe('fleet-fail: browser:chromium apps/x.browser.test.tsx :: (file)');
  });
});

describe('the fleet-pass lines', () => {
  const mod = (file: string, project: string, state: string) => ({
    moduleId: `/r/${file}`, project: { name: project }, state: () => state, errors: () => [], children: { allSuites: () => [] },
  });

  it('name each file that passed under every project it ran in, by project', () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      const reporter = new FleetFailReporter();
      reporter.root = '/r';
      for (const m of [mod('a.test.ts', 'core', 'passed'), mod('b.test.ts', 'core', 'passed'), mod('b.test.ts', 'draw', 'skipped'),
        mod('c.browser.test.ts', 'browser (chromium)', 'passed'), mod('d.test.ts', 'core', 'failed')]) reporter.onTestModuleEnd(m as never);
      write.mockClear();
      reporter.onTestRunEnd();
      expect(write.mock.calls.map(([s]) => String(s).trim())).toEqual([passLine('core', ['a.test.ts']), 'fleet-pass: browser:chromium c.browser.test.ts']);
    } finally {
      write.mockRestore();
    }
  });
});

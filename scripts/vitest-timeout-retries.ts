/**
 * Every test that times out is reported, as a warning, and more than {@link TIMEOUT_BUDGET} distinct tests timing out
 * in one run fails it: past that, the run is too loaded to trust.
 *
 * A timeout is not retried in its worker. The tests after it in its file fail by containment
 * (`scripts/vitest-timeout-contain.setup.ts`), and `scripts/vitest-overlap.mjs` runs the file again whole, alone, and
 * takes that verdict. Only the test that timed out counts toward the budget: one failed by containment carries no
 * timeout error.
 */
import type { Plugin } from 'vite';
import type { Reporter, TestCase, TestModule, Vitest } from 'vitest/node';
import { TIMEOUT_ERROR } from './lib/timeout-error.mjs';

export const TIMEOUT_BUDGET = 10;

/** One test that timed out, and what it was waiting on, if recorded. */
export interface TimedOut {
  name: string;
  waitingOn?: readonly string[];
}

/** The tests in `cases` that timed out. */
export function timedOut(
  cases: Iterable<Pick<TestCase, 'fullName' | 'result'> & Partial<Pick<TestCase, 'meta'>> & { module: { moduleId: string } }>,
): TimedOut[] {
  const out: TimedOut[] = [];
  for (const test of cases) {
    const result = test.result();
    if (!(result.errors ?? []).some((e) => TIMEOUT_ERROR.test(e.message ?? ''))) continue;
    // Recorded by a test that knows what it awaits: labkit's `live` fixture.
    const waitingOn = (test.meta?.() as { waitingOn?: string[] } | undefined)?.waitingOn;
    out.push({ name: `${test.module.moduleId} > ${test.fullName}`, ...(waitingOn?.length ? { waitingOn } : {}) });
  }
  return out;
}

/** The warning a run prints, and the error that fails it when the budget is spent; `null` for none. */
export function timeoutReport(found: readonly TimedOut[], budget = TIMEOUT_BUDGET): { warning: string; error: string | null } | null {
  if (found.length === 0) return null;
  const lines = found.flatMap((t) => [
    `  ${t.name}`,
    ...(t.waitingOn ?? []).map((stack) => `    waiting on ${stack.replace(/\n/g, '\n    ')}`),
  ]);
  const warning = [`⚠ ${found.length} test(s) timed out:`, ...lines].join('\n');
  const error = found.length > budget
    ? `${found.length} tests timed out, more than the ${budget} a run allows: the machine is too loaded to trust this run.`
    : null;
  return { warning, error };
}

class TimeoutReporter implements Reporter {
  constructor(private readonly vitest: Vitest) {}

  onTestRunEnd(modules: readonly TestModule[]): void {
    const report = timeoutReport(timedOut(modules.flatMap((m) => [...m.children.allTests()])));
    if (report === null) return;
    this.vitest.logger.warn(`\n${report.warning}\n`);
    if (report.error === null) return;
    this.vitest.logger.error(`${report.error}\n`);
    process.exitCode = 1;
  }
}

/**
 * Adds the timeout reporter beside whatever reporters the run was given. A
 * reporter in the config would be dropped by any `--reporter` on the command
 * line, which is how onto runs the suite.
 */
export function timeoutRetries(): Plugin {
  return {
    name: 'weasel:timeout-retries',
    configureVitest({ vitest }) {
      if (!claimRun(vitest)) return;
      vitest.config.reporters.push(new TimeoutReporter(vitest));
    },
  };
}

// vitest evaluates the config again for every inline project, so a guard held by the plugin is never shared.
const ADDED = Symbol.for('weasel:timeout-retries');

/** Whether this is the first call for `run`, marking it so every later call, from any plugin instance, says no. */
export function claimRun(run: object): boolean {
  const marked = run as { [ADDED]?: true };
  if (marked[ADDED]) return false;
  marked[ADDED] = true;
  return true;
}

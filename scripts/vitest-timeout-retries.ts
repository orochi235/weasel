/**
 * What a test that times out does to its run, which depends on what runs vitest ({@link onTimeout}).
 *
 * Under `scripts/vitest-overlap.mjs`, which runs a file with a timeout in it again whole, alone, and takes that verdict:
 * a timeout is not retried in its worker, and the tests after it in its file fail by containment
 * (`scripts/vitest-timeout-contain.setup.ts`). Past {@link TIMEOUT_BUDGET} distinct tests timing out, the run is too
 * loaded to trust: it is cancelled as the next one does, and exits {@link TOO_LOADED_EXIT}, which stops the processes
 * beside it and places a fleet run again (`scripts/fleet-test.mjs`). Only the test that timed out counts toward the
 * budget: one failed by containment carries no timeout error.
 *
 * In any other vitest nothing runs the file again, so each timeout is retried once in its worker and nothing is
 * contained. The budget is counted in the main process at the end, so a run past it has still retried every timeout
 * once before it fails, with 1.
 *
 * Either way every timeout is reported, as a warning.
 */
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { Reporter, TestCase, TestModule, Vitest } from 'vitest/node';
import { RERUNS_ENV } from './lib/load-reruns.mjs';
import { TIMEOUT_ERROR } from './lib/timeout-error.mjs';
import { TOO_LOADED_EXIT } from './lib/too-loaded.mjs';

export { TOO_LOADED_EXIT };

export const TIMEOUT_BUDGET = 10;

/** A `test.retry`: once, and only for a timeout. */
export const RETRY_TIMEOUTS = { count: 1, condition: TIMEOUT_ERROR };

/** What a vitest config does about timeouts. */
export interface OnTimeout {
  /** Whether a file with a timeout in it is run again. */
  reruns: boolean;
  /** Every project's `test.retry`. */
  retry: 0 | typeof RETRY_TIMEOUTS;
  /** Setup files for every project, ahead of its own but for the act guard. */
  contain: string[];
  /** Setup files for every `vmThreads` project, after its own. */
  realm: string[];
}

/** What to do about timeouts in the vitest `env` started. */
export function onTimeout(env: Record<string, string | undefined> = process.env): OnTimeout {
  const here = import.meta.dirname;
  return env[RERUNS_ENV] === '1'
    ? { reruns: true, retry: 0, contain: [join(here, './vitest-timeout-contain.setup.ts')], realm: [] }
    : { reruns: false, retry: RETRY_TIMEOUTS, contain: [], realm: [join(here, './vitest-retry-realm.setup.ts')] };
}

/** One test that timed out, whether a retry of it passed, and what it was waiting on, if recorded. */
export interface TimedOut {
  name: string;
  passed: boolean;
  waitingOn?: readonly string[];
}

/** The tests in `cases` that timed out at least once. */
export function timedOut(
  cases: Iterable<Pick<TestCase, 'fullName' | 'result'> & Partial<Pick<TestCase, 'meta'>> & { module: { moduleId: string } }>,
): TimedOut[] {
  const out: TimedOut[] = [];
  for (const test of cases) {
    const result = test.result();
    if (!(result.errors ?? []).some((e) => TIMEOUT_ERROR.test(e.message ?? ''))) continue;
    // Recorded by a test that knows what it awaits: labkit's `live` fixture.
    const waitingOn = (test.meta?.() as { waitingOn?: string[] } | undefined)?.waitingOn;
    out.push({
      name: `${test.module.moduleId} > ${test.fullName}`,
      passed: result.state === 'passed',
      ...(waitingOn?.length ? { waitingOn } : {}),
    });
  }
  return out;
}

/** The warning a run prints, and the error that fails it when the budget is spent; `null` for none. */
export function timeoutReport(
  found: readonly TimedOut[],
  { reruns }: Pick<OnTimeout, 'reruns'>,
  budget = TIMEOUT_BUDGET,
): { warning: string; error: string | null } | null {
  if (found.length === 0) return null;
  const lines = found.flatMap((t) => [
    reruns ? `  ${t.name}` : `  ${t.passed ? 'passed on retry' : 'failed again  '}  ${t.name}`,
    ...(t.waitingOn ?? []).map((stack) => `    waiting on ${stack.replace(/\n/g, '\n    ')}`),
  ]);
  const warning = [`⚠ ${found.length} test(s) timed out${reruns ? '' : ' and were retried once'}:`, ...lines].join('\n');
  const error = found.length > budget
    ? `${found.length} tests timed out, more than the ${budget} a run ${reruns ? 'allows' : 'may retry'}: the machine is too loaded to trust this run.`
    : null;
  return { warning, error };
}

export class TimeoutReporter implements Reporter {
  private readonly found = new Set<TestCase>();
  private stopped = false;
  readonly reruns: boolean;

  constructor(
    private readonly vitest: Vitest,
    { reruns }: Pick<OnTimeout, 'reruns'>,
  ) {
    this.reruns = reruns;
  }

  onTestCaseResult(testCase: TestCase): void {
    if (!this.reruns || this.stopped || timedOut([testCase]).length === 0) return;
    this.found.add(testCase);
    if (this.found.size <= TIMEOUT_BUDGET) return;
    this.stopped = true;
    this.vitest.logger.log(`\nweasel: too-loaded: ${this.found.size} tests timed out, more than the ${TIMEOUT_BUDGET} a run allows`);
    process.exitCode = TOO_LOADED_EXIT;
    // Not awaited: cancelling waits for the run, and the run is waiting on this hook.
    this.vitest.cancelCurrentRun('too-loaded').catch((error: unknown) => {
      this.vitest.logger.log(`\nweasel: cancel-failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }

  onTestRunEnd(modules: readonly TestModule[]): void {
    const report = timeoutReport(timedOut(modules.flatMap((m) => [...m.children.allTests()])), this);
    if (report === null) return;
    this.vitest.logger.warn(`\n${report.warning}\n`);
    if (report.error === null) return;
    this.vitest.logger.error(`${report.error}\n`);
    // Over the 1 vitest has just set for a cancelled or failed run.
    process.exitCode = this.reruns ? TOO_LOADED_EXIT : 1;
  }
}

/**
 * Adds the timeout reporter beside whatever reporters the run was given. A
 * reporter in the config would be dropped by any `--reporter` on the command
 * line, which is how onto runs the suite.
 */
export function timeoutRetries(timeouts: Pick<OnTimeout, 'reruns'>): Plugin {
  return {
    name: 'weasel:timeout-retries',
    configureVitest({ vitest }) {
      if (!claimRun(vitest)) return;
      vitest.config.reporters.push(new TimeoutReporter(vitest, timeouts));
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

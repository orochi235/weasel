// @vitest-environment node
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

// Exercises scripts/vitest-timeout-contain.setup.ts on a file whose first test times out and whose body goes on
// (scripts/fixtures/timeout-cascade), in a vitest of its own: a timeout here would be contained like any other.

const VITEST = join(dirname(createRequire(import.meta.url).resolve('vitest/package.json')), 'vitest.mjs');
const FIXTURE = join(import.meta.dirname, 'fixtures/timeout-cascade');
const TIMED_OUT = 'leaves its body running past its timeout';
const CONTAINED = `weasel: contained: an earlier test in this file timed out (${TIMED_OUT})`;

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'timeout-cascade-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

interface Assertion {
  title: string;
  status: string;
  failureMessages: string[];
}

/** Runs the fixture; its JSON report's tests, what the leftover body's wait threw, and the console output. */
async function runFixture(): Promise<{ tests: Assertion[]; probe: string; output: string }> {
  const report = join(dir, 'report.json');
  const probe = join(dir, 'probe.txt');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST') && k !== 'NODE_OPTIONS'));
  const args = [VITEST, 'run', '--config', join(FIXTURE, 'vitest.config.ts'), '--reporter=default', '--reporter=json', `--outputFile.json=${report}`];
  const child = spawn(process.execPath, args, { cwd: FIXTURE, env: { ...env, WEASEL_CASCADE_PROBE: probe }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  await new Promise((resolve) => child.on('close', resolve));
  const read = (path: string) => {
    try {
      return readFileSync(path, 'utf8');
    } catch {
      return undefined;
    }
  };
  const json = read(report);
  if (json === undefined) throw new Error(`the fixture's vitest wrote no report:\n${output}`);
  const tests = (JSON.parse(json) as { testResults: { assertionResults: Assertion[] }[] }).testResults.flatMap((f) => f.assertionResults);
  return { tests, probe: read(probe) ?? '(the leftover body recorded nothing)', output };
}

/** An error's message, from the stack the JSON reporter gives in its place. */
const messageOf = (stack: string) => stack.replace(/^\w*Error: /, '').split('\n')[0];

it('fails the tests after a timeout by containment, and stops the timed-out body at its next wait', async () => {
  const { tests, probe, output } = await runFixture();
  expect(Object.fromEntries(tests.map((t) => [t.title, { status: t.status, errors: t.failureMessages.map(messageOf) }]))).toEqual({
    [TIMED_OUT]: { status: 'failed', errors: [expect.stringMatching(/^Test timed out in 50ms\./)] },
    'sees nothing the timed-out test set': { status: 'failed', errors: [CONTAINED] },
    'passes on its own': { status: 'failed', errors: [CONTAINED] },
  });
  expect(tests.flatMap((t) => t.failureMessages).filter((m) => m.includes('__leak'))).toEqual([]);
  expect(probe).toBe(CONTAINED);
  expect(output).not.toMatch(/Unhandled (Error|Rejection)/);
}, 120_000);

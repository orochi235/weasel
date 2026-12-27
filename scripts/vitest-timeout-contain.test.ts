// @vitest-environment node
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Exercises what a timeout does with and without the rerun `scripts/vitest-overlap.mjs` gives its file
// (`onTimeout` in scripts/vitest-timeout-retries.ts), each on a file of scripts/fixtures/timeout-cascade, in a vitest of
// its own: a timeout here would be handled like any other.

// Never loaded: what a fleet run selects, and what a pass rests on, is traced by import (scripts/lib/test-deps.mjs), and
// the fixture is reached only by path.
void import.meta.glob('./fixtures/timeout-cascade/*.ts', { query: '?raw' });

const VITEST = join(dirname(createRequire(import.meta.url).resolve('vitest/package.json')), 'vitest.mjs');
const FIXTURE = join(import.meta.dirname, 'fixtures/timeout-cascade');
const contained = (by: string) => `weasel: contained: an earlier test in this file timed out (${by})`;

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

/**
 * Runs one file of the fixture, as `vitest-overlap.mjs` spawns vitest (`reruns`) or as a command that calls vitest
 * itself; its JSON report's tests, what the leftover body's wait threw, the console output, and the exit status.
 */
async function runFixture(file: string, { reruns }: { reruns: boolean }) {
  const report = join(dir, 'report.json');
  const probe = join(dir, 'probe.txt');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITEST') && k !== 'NODE_OPTIONS' && k !== 'WEASEL_RERUNS'));
  if (reruns) env.WEASEL_RERUNS = '1';
  const args = [VITEST, 'run', '--config', join(FIXTURE, 'vitest.config.ts'), '--reporter=default', '--reporter=json', `--outputFile.json=${report}`, file];
  const child = spawn(process.execPath, args, { cwd: FIXTURE, env: { ...env, WEASEL_CASCADE_PROBE: probe }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  const status = await new Promise((resolve) => child.on('close', resolve));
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
  return { tests, probe: read(probe) ?? '(the leftover body recorded nothing)', output, status };
}

/** An error's message, from the stack the JSON reporter gives in its place. */
const messageOf = (stack: string) => stack.replace(/^\w*Error: /, '').split('\n')[0];

const outcomes = (tests: Assertion[]) =>
  Object.fromEntries(tests.map((t) => [t.title, { status: t.status, errors: t.failureMessages.map(messageOf) }]));

describe('a vitest whose timed-out files are run again', () => {
  it('fails the tests after a timeout by containment, and stops the timed-out body at its next wait', async () => {
    const by = 'leaves its body running past its timeout';
    const { tests, probe, output } = await runFixture('cascade', { reruns: true });
    expect(outcomes(tests)).toEqual({
      [by]: { status: 'failed', errors: [expect.stringMatching(/^Test timed out in 50ms\./)] },
      'sees nothing the timed-out test set': { status: 'failed', errors: [contained(by)] },
      'passes on its own': { status: 'failed', errors: [contained(by)] },
    });
    expect(tests.flatMap((t) => t.failureMessages).filter((m) => m.includes('__leak'))).toEqual([]);
    expect(probe).toBe(contained(by));
    expect(output).not.toMatch(/Unhandled (Error|Rejection)/);
  }, 120_000);

  it('contains the tests after a beforeAll that times out, naming its describe', async () => {
    const { tests, status } = await runFixture('before-all', { reruns: true });
    const { 'never starts': inside, ...rest } = outcomes(tests);
    expect(inside!.status).not.toBe('passed');
    expect(rest).toEqual({ 'comes after the describe': { status: 'failed', errors: [contained('a describe whose beforeAll hangs')] } });
    expect(status).toBe(1);
  }, 120_000);

  it('contains the tests after a beforeEach that times out, naming the test it was for', async () => {
    const { tests } = await runFixture('before-each', { reruns: true });
    expect(outcomes(tests)).toEqual({
      'whose beforeEach hangs': { status: 'failed', errors: [expect.stringMatching(/^Hook timed out in 50ms\./)] },
      'comes after it': { status: 'failed', errors: [contained('whose beforeEach hangs')] },
    });
  }, 120_000);

  it('never retries a timeout in its worker', async () => {
    const { tests, status } = await runFixture('once', { reruns: true });
    expect(outcomes(tests)).toMatchObject({
      'times out the first time only': { status: 'failed' },
      'comes after it': { status: 'failed', errors: [contained('times out the first time only')] },
    });
    expect(status).toBe(1);
  }, 120_000);

  it('stops at the eleventh timeout, exiting 75', async () => {
    const { output, status } = await runFixture('loaded', { reruns: true });
    expect(output).toContain('weasel: too-loaded: 11 tests timed out, more than the 10 a run allows');
    expect(status).toBe(75);
  }, 120_000);
});

describe('a vitest nothing reruns for', () => {
  it('retries a timeout once in its worker, and contains nothing', async () => {
    const { tests, output, status } = await runFixture('once', { reruns: false });
    expect(tests.map((t) => [t.title, t.status])).toEqual([['times out the first time only', 'passed'], ['comes after it', 'passed']]);
    expect(output).toContain('1 test(s) timed out and were retried once');
    expect(output).toMatch(/passed on retry {2}\S+once\.test\.ts > times out the first time only/);
    expect(output).not.toContain('weasel: contained');
    expect(status).toBe(0);
  }, 120_000);

  it('runs past its timeout budget to the end, and fails with 1', async () => {
    const { tests, output, status } = await runFixture('loaded', { reruns: false });
    expect(tests).toHaveLength(12);
    expect(output).toContain('12 tests timed out, more than the 10 a run may retry');
    expect(output).not.toContain('weasel: too-loaded');
    expect(status).toBe(1);
  }, 120_000);
});

import { writeFileSync } from 'node:fs';
import { screen } from '@testing-library/react';
import { afterAll, expect, it } from 'vitest';

// Run only by scripts/vitest-timeout-contain.test.ts, which spawns vitest on it with ./vitest.config.ts: no project
// in the root config collects it. The first test times out and its body goes on, setting a global and then waiting
// on Testing Library, while the tests after it run.

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const leaked = globalThis as { __leak?: string };

/** What the leftover body's `findByText` did, for the spawning test to read. */
const record = (outcome: string) => writeFileSync(process.env.WEASEL_CASCADE_PROBE!, outcome);

let bodyEnded!: () => void;
const bodyDone = new Promise<void>((resolve) => {
  bodyEnded = resolve;
});

it('leaves its body running past its timeout', { timeout: 50 }, async () => {
  try {
    await sleep(200);
    leaked.__leak = 'set';
    try {
      await screen.findByText('never');
      record('found it');
    } catch (error) {
      record(String((error as Error | undefined)?.message ?? error));
    }
  } finally {
    bodyEnded();
  }
});

// Waits past the moment the leftover body sets the global, so it would see it.
it('sees nothing the timed-out test set', async () => {
  await sleep(300);
  expect(leaked.__leak, '__leak').toBeUndefined();
});

it('passes on its own', () => {
  expect(1 + 1).toBe(2);
});

// Keeps the file open until the leftover body has recorded what its wait did.
afterAll(() => Promise.race([bodyDone, sleep(3_000)]));

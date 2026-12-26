import { act } from '@testing-library/react';
import { expect, it as base } from 'vitest';

// scripts/vitest-act-guard.setup.ts's aroundEach runs in files whose `it` is a `test.extend`, where vitest reads a
// hook's second argument as a fixture request and fails every test of the file on one it can't parse.
const it = base.extend<{ answer: number }>({
  answer: async ({}, provide) => {
    await provide(42);
  },
});

it('runs a test.extend fixture under the act guard', async ({ answer }) => {
  let ran = false;
  await act(async () => {
    ran = true;
  });
  expect(ran).toBe(true);
  expect(answer).toBe(42);
});

import { describe, expect } from 'vitest';
import { it } from './liveTest';

describe('live', () => {
  const settle: { resolve?: () => void; reject?: (error: Error) => void } = {};
  const heard: Promise<string>[] = [];

  it('hands a step its own error while the test runs', async ({ live }) => {
    const failed = live(() => Promise.reject(new Error('step failed')))();
    await expect(failed).rejects.toThrow('step failed');
    const outcome = (step: Promise<unknown>): Promise<string> =>
      step.then(
        () => 'resumed',
        (error: Error) => error.message,
      );
    heard.push(
      outcome(live(() => new Promise<void>((resolve) => (settle.resolve = resolve)))()),
      outcome(live(() => new Promise<void>((_, reject) => (settle.reject = reject)))()),
    );
  });

  it('refuses to resume a test that has ended, however its step settles', async () => {
    settle.resolve?.();
    settle.reject?.(new Error('step failed'));
    expect(await Promise.all(heard)).toEqual([
      'this test has already ended',
      'this test has already ended',
    ]);
  });
});

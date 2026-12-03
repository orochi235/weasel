import { describe, it, expect } from 'vitest';
import { coalesced } from './coalesced';

describe('coalesced', () => {
  it('runs again after a run that throws before returning a promise', async () => {
    let calls = 0;
    const ask = coalesced(() => {
      calls++;
      if (calls === 1) throw new Error('not ready');
      return new Promise(() => {});
    });
    ask();
    ask();
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toBe(2);
  });
});

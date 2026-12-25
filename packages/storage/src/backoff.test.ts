import { describe, expect, it } from 'vitest';
import { createBackoff } from './backoff';

describe('createBackoff', () => {
  it('doubles from the first wait up to the most, and starts again on reset', () => {
    const backoff = createBackoff(1000, 5000);
    expect([backoff.next(), backoff.next(), backoff.next(), backoff.next()]).toEqual([1000, 2000, 4000, 5000]);
    backoff.reset();
    expect(backoff.next()).toBe(1000);
  });

  it('caps the first wait at the most, so the waits never shrink', () => {
    const backoff = createBackoff(60_000, 30_000);
    expect([backoff.next(), backoff.next()]).toEqual([30_000, 30_000]);
  });

  it('keeps an unbounded most unbounded', () => {
    const backoff = createBackoff(1000, Infinity);
    expect([backoff.next(), backoff.next(), backoff.next()]).toEqual([1000, 2000, 4000]);
  });
});

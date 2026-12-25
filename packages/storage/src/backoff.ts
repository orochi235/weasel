/** The waits between tries of something that keeps failing: each doubles the one before, none past the most. */
export interface Backoff {
  /** The wait before the next try: the first wait, else double the last, never more than the most. */
  next(): number;
  /** Start again from the first wait, after a try that worked. */
  reset(): void;
}

/** Waits from `firstMs`, doubling, capped at `maxMs`, which caps the first wait too. */
export function createBackoff(firstMs: number, maxMs: number): Backoff {
  let wait = firstMs;
  return {
    next: () => {
      const now = Math.min(wait, maxMs);
      wait = Math.min(now * 2, maxMs);
      return now;
    },
    reset: () => {
      wait = firstMs;
    },
  };
}

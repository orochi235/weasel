import { after } from '@weasel-js/registry';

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

/** A timer whose wait backs off, up to `maxMs`, each time it starts, and goes back to `firstMs` on `reset`. */
export function createRetryTimer(firstMs: number, maxMs: number): { start(fn: () => void): void; stop(): void; reset(): void } {
  const waits = createBackoff(firstMs, maxMs);
  let cancel: (() => void) | null = null;
  const stop = (): void => {
    cancel?.();
    cancel = null;
  };
  return {
    start: (fn) => {
      stop();
      cancel = after(waits.next(), () => {
        cancel = null;
        fn();
      });
    },
    stop,
    reset: waits.reset,
  };
}

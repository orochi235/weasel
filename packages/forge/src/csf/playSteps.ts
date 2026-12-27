import type { CsfStep } from './types';

/** The `step` of a play under `signal`: a step taken once it has aborted rejects with its reason, unrun. */
export const stepUnder = (signal: AbortSignal): CsfStep => async (_label, fn) => {
  signal.throwIfAborted();
  await fn();
};

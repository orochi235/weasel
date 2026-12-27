import type { CsfStep } from './types';

/** What each error {@link stepUnder} throws reports: the labels of the steps it came through, and what was thrown. */
const failures = new WeakMap<Error, { path: string; thrown: unknown }>();

/** `error` as thrown in the step `label`: its message led by the path of step labels to it, outermost first. */
function failedIn(label: string, error: unknown): Error {
  const inner = error instanceof Error ? failures.get(error) : undefined;
  const path = inner ? `${label} > ${inner.path}` : label;
  const thrown = inner ? inner.thrown : error;
  const out = new Error(`${path}: ${thrown instanceof Error ? thrown.message : String(thrown)}`, { cause: thrown });
  if (thrown instanceof Error && thrown.stack) out.stack = `${path}: ${thrown.stack}`;
  failures.set(out, { path, thrown });
  return out;
}

/** The `step` of a play under `signal`: a step taken once it has aborted rejects with its reason, unrun, and one that
 *  fails rejects with an error naming it. */
export const stepUnder = (signal: AbortSignal): CsfStep => async (label, fn) => {
  signal.throwIfAborted();
  try {
    await fn();
  } catch (error) {
    throw signal.aborted && error === signal.reason ? error : failedIn(label, error);
  }
};

import type { CsfStep } from './types';

/** What each error {@link stepUnder} throws reports: the labels of the steps it came through, and what was thrown. */
const failures = new WeakMap<Error, { path: string; thrown: unknown }>();

/** `error` as thrown in the step `label`: its message led by the path of step labels to it, outermost first. */
function failedIn(label: string, error: unknown): Error {
  const inner = failures.get(error as Error);
  const path = inner ? `${label} > ${inner.path}` : label;
  const thrown = inner ? inner.thrown : error;
  let message = 'Unprintable rejection';
  let stack: string | undefined;
  try {
    if (thrown instanceof Error) {
      message = String(thrown.message);
      stack = thrown.stack;
    } else message = String(thrown);
  } catch {
    // A rejection can throw from coercion, property access, or a proxy trap.
  }
  const out = new Error(`${path}: ${message}`, { cause: thrown });
  if (typeof stack === 'string' && stack) out.stack = `${path}: ${stack}`;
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

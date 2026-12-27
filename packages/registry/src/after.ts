/** The longest wait one `setTimeout` or `setInterval` keeps; past it, a timer fires at once. */
export const LONGEST_TIMER_MS = 2 ** 31 - 1;

/** Run `fn` once `ms` have passed, as `setTimeout` would, but waiting out an `ms` longer than one timer holds rather
 *  than firing at once, and never for an `ms` of `Infinity`. A negative `ms`, `-Infinity` included, is no wait, as
 *  for `setTimeout`. With `keepsAlive` false, a Node process with nothing else to do ends rather than wait for it.
 *  Answers what cancels it. */
export function after(ms: number, fn: () => void, keepsAlive = true): () => void {
  if (ms === Infinity) return () => {};
  let timer: ReturnType<typeof setTimeout>;
  const wait = (left: number): void => {
    timer = setTimeout(() => (left > LONGEST_TIMER_MS ? wait(left - LONGEST_TIMER_MS) : fn()), Math.min(left, LONGEST_TIMER_MS));
    // A browser's is a number.
    if (!keepsAlive) (timer as { unref?: () => void }).unref?.();
  };
  wait(ms);
  return () => clearTimeout(timer);
}

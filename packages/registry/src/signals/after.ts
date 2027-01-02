/** The longest wait one `setTimeout` or `setInterval` keeps; past it, a timer fires at once. */
export const LONGEST_TIMER_MS = 2 ** 31 - 1;

/** Run `fn` once `ms` have passed, as `setTimeout` would, but waiting out an `ms` longer than one timer holds rather
 *  than firing at once, and never for an `ms` of `Infinity`. A negative `ms`, `-Infinity` included, is no wait, as
 *  for `setTimeout`. With `keepsAlive` false, a Node process with nothing else to do ends rather than wait for it.
 *  Answers what cancels it. */
export function after(ms: number, fn: () => void, keepsAlive = true): () => void {
  if (ms === Infinity) return () => {};
  let timer: ReturnType<typeof setTimeout>;
  const start = (wait: number, run: () => void): void => {
    timer = setTimeout(run, wait);
    // A browser's is a number.
    if (!keepsAlive) (timer as { unref?: () => void }).unref?.();
  };
  if (!(ms > LONGEST_TIMER_MS)) {
    start(ms, fn);
    return () => clearTimeout(timer);
  }
  // The wall clock includes sleep where the monotonic clock pauses. Forward clock corrections count as elapsed too.
  const wallStart = Date.now();
  const monotonicStart = performance.now();
  const wait = (): void => {
    const left = ms - Math.max(Date.now() - wallStart, performance.now() - monotonicStart);
    if (left > LONGEST_TIMER_MS) start(LONGEST_TIMER_MS, wait);
    else start(Math.max(0, left), fn);
  };
  start(LONGEST_TIMER_MS, wait);
  return () => clearTimeout(timer);
}

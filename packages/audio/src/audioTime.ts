import { LONGEST_TIMER_MS } from '@weasel-js/registry';

/** A one-shot timer pair, as `AudioEngineOptions.setTimer` takes it. */
export interface Timers {
  setTimer(cb: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
}

export const defaultTimers: Timers = {
  setTimer: (cb, ms) => setTimeout(cb, ms),
  clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/**
 * The timer pair an options object names: the caller's when it gives both halves, `fallback` when it gives neither.
 * Half a pair throws a `TypeError`: no default can cancel another clock's handle, so a custom `setTimer` beside
 * `clearTimeout` (or `setTimeout` beside a custom `clearTimer`) leaves a canceled wait live until its deadline.
 */
export function resolveTimers(opts: Partial<Timers>, fallback: Timers = defaultTimers): Timers {
  const set = opts.setTimer !== undefined;
  const clear = opts.clearTimer !== undefined;
  if (set && clear) return { setTimer: opts.setTimer!, clearTimer: opts.clearTimer! };
  if (!set && !clear) return fallback;
  throw new TypeError(
    `@weasel-js/audio: setTimer and clearTimer go together; ${set ? 'clearTimer' : 'setTimer'} is missing`,
  );
}

/**
 * Run `cb` once the audio clock reaches `at` (seconds), or at once when the
 * context is not running — a stopped clock never arrives, and nothing is heard
 * meanwhile. That includes a context that stops while the wait is armed: its
 * `statechange` ends the wait then, not the wall-time timer. The timer alone is
 * not enough either: it runs on wall time, and a ramp cut short by an early timer
 * is the click it was scheduled to avoid. Returns a cancel function.
 */
export function atAudioTime(
  ctx: BaseAudioContext,
  timers: Timers,
  at: number,
  cb: () => void,
): () => void {
  // `armed` beside the handle, not a sentinel in it: `setTimer` is the caller's and may return any value, null too.
  let armed = false;
  let handle: unknown;
  let live = true;
  // Which arm is current. A timer the caller's `clearTimer` failed to stop still fires; it must not end a later arm's
  // wait, nor mark it disarmed and leave that arm's handle beyond any cancel.
  let arm = 0;
  const disarm = (): void => {
    arm += 1;
    if (armed) timers.clearTimer(handle);
    armed = false;
    handle = undefined;
    ctx.removeEventListener('statechange', check);
  };
  function check(): void {
    disarm();
    if (!live) return;
    const left = at - ctx.currentTime;
    if (ctx.state === 'running' && left > 1e-6) {
      const mine = arm;
      handle = timers.setTimer(() => {
        if (mine !== arm) return;
        armed = false;
        check();
      }, Math.min(LONGEST_TIMER_MS, Math.max(1, left * 1000)));
      armed = true;
      ctx.addEventListener('statechange', check);
      return;
    }
    live = false;
    cb();
  }
  check();
  return () => {
    live = false;
    disarm();
  };
}

/** {@link atAudioTime} for the end of a ramp, except that a stopped clock (suspended, or interrupted by the OS) waits for
 *  it to run again rather than ending it: cut mid-ramp, what the ramp leads into carries on from halfway once the clock
 *  runs again, the click it avoids. Only a close ends the wait early. */
export function afterRamp(ctx: BaseAudioContext, timers: Timers, at: number, cb: () => void): () => void {
  const stopped = (): boolean => ctx.state !== 'running' && ctx.state !== 'closed';
  let stopTimer: () => void = () => {};
  const onState = (): void => {
    if (stopped()) return;
    ctx.removeEventListener('statechange', onState);
    arm();
  };
  const arm = (): void => {
    stopTimer = atAudioTime(ctx, timers, at, () => {
      if (!stopped() || ctx.currentTime >= at) {
        cb();
        return;
      }
      ctx.addEventListener('statechange', onState);
    });
  };
  arm();
  return () => {
    stopTimer();
    ctx.removeEventListener('statechange', onState);
  };
}

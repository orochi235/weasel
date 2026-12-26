import { afterRamp, type Timers } from './audioTime';
import { runEach } from './graph/wrapper';
import type { Step } from './insertPlan';

/** Runs an insert chain's steps one crossfade at a time. */
export interface InsertPump {
  /** Start every step there is, up to the first that has to wait out a fade. */
  pump(): void;
  /** Resolves once no step is left and the ramps `heldUntil` answers for have ended. */
  settled(): Promise<void>;
  /** Evaluate the waiters again: `heldUntil` may have moved (a bypass written or erased, a slot taken out), and a
   *  wait armed for its old value must not keep `settled()` pending on a ramp that is gone. */
  recheck(): void;
  /** Cancel the fade in flight and stop for good, resolving every `settled()` waiting: `settled()` resolves at once
   *  from here. */
  stop(): void;
}

/** A pump taking each step from `next` and starting it with `begin`, fading over `fade()` ms. `heldUntil` answers
 *  the latest end, in context seconds, of a ramp the chain wrote outside a step (a bypass), or `-Infinity`. */
export function createInsertPump(
  ctx: BaseAudioContext,
  timers: Timers,
  fade: () => number,
  next: () => Step | null,
  begin: (step: Step, ms: number) => () => void,
  heldUntil: () => number,
): InsertPump {
  let busy = false;
  let cancel: (() => void) | null = null;
  let stopped = false;
  let waiters: (() => void)[] = [];
  /** Cancels the wait for the ramp end `armedAt`, armed only while someone waits on `settled()`. */
  let cancelHold: (() => void) | null = null;
  let armedAt = -Infinity;
  /** The latest ramp end a wait has seen out: one ended by a closed context, whose clock reads short of it, is not
   *  waited for again. */
  let endedAt = -Infinity;

  const disarm = (): void => {
    cancelHold?.();
    cancelHold = null;
  };

  const release = (): void => {
    disarm();
    const done = waiters;
    waiters = [];
    for (const w of done) w();
  };

  /** Resolve the waiters once no step is left and the held ramps have ended; until then, wait for those ramps. */
  const settle = (): void => {
    if (waiters.length === 0) return;
    if (cancelHold) {
      if (heldUntil() === armedAt) return;
      disarm();
    }
    if (!stopped && (busy || next() !== null)) return;
    const at = heldUntil();
    if (!stopped && at > ctx.currentTime && at > endedAt) {
      let ended = false;
      armedAt = at;
      const c = afterRamp(ctx, timers, at, () => {
        ended = true;
        cancelHold = null;
        endedAt = Math.max(endedAt, at);
        settle();
      });
      if (!ended) cancelHold = c;
      return;
    }
    release();
  };

  // A step's finish can run an effect's dispose hook, the caller's code: one that throws must
  // not strand the steps queued behind it, so the first error is rethrown once they have run.
  const pump = (): void => {
    let failed: { error: unknown } | null = null;
    while (!busy && !stopped) {
      const step = next();
      if (!step) {
        settle();
        break;
      }
      const ms = fade();
      const finish = begin(step, ms);
      if (ms === 0) {
        try { finish(); } catch (error) { failed ??= { error }; }
        continue;
      }
      busy = true;
      let ended = false;
      const stopRamp = afterRamp(ctx, timers, ctx.currentTime + ms / 1000, () => {
        ended = true;
        cancel = null;
        busy = false;
        runEach([finish, pump], (f) => f());
      });
      // A ramp too short to wait for, or on a closed context, ended inside `afterRamp`, and the
      // `pump` it ran may have stored the next step's cancel.
      if (!ended) cancel = stopRamp;
    }
    if (failed) throw failed.error;
  };

  return {
    pump,
    settled() {
      if (stopped) return Promise.resolve();
      return new Promise((resolve) => {
        waiters.push(resolve);
        settle();
      });
    },
    recheck: () => settle(),
    stop() {
      stopped = true;
      busy = false;
      cancel?.();
      cancel = null;
      // Before anything else can throw: what the chain's teardown runs next is the caller's code.
      release();
    },
  };
}

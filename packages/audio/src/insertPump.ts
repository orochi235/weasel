import { afterRamp, type Timers } from './audioTime';
import { runEach } from './graph/wrapper';
import type { Step } from './insertPlan';

/** Runs an insert chain's steps one crossfade at a time. */
export interface InsertPump {
  /** Start every step there is, up to the first that has to wait out a fade. */
  pump(): void;
  /** Resolves once no step is left and every ramp `hold` named has ended. */
  settled(): Promise<void>;
  /** Keep `settled()` waiting until the audio clock reaches `at` (context seconds): a ramp the chain wrote
   *  outside a step, as a bypass is. */
  hold(at: number): void;
  /** Cancel the fade in flight and stop for good, resolving every `settled()` waiting: `settled()` resolves at once
   *  from here. */
  stop(): void;
}

/** A pump taking each step from `next` and starting it with `begin`, fading over `fade()` ms. */
export function createInsertPump(
  ctx: BaseAudioContext,
  timers: Timers,
  fade: () => number,
  next: () => Step | null,
  begin: (step: Step, ms: number) => () => void,
): InsertPump {
  let busy = false;
  let cancel: (() => void) | null = null;
  let stopped = false;
  let waiters: (() => void)[] = [];
  /** The latest end of a ramp `hold` named, in context seconds. */
  let heldUntil = -Infinity;
  /** Cancels the wait for `heldUntil`, armed only while someone waits on `settled()`. */
  let cancelHold: (() => void) | null = null;

  const release = (): void => {
    cancelHold?.();
    cancelHold = null;
    const done = waiters;
    waiters = [];
    for (const w of done) w();
  };

  /** Resolve the waiters once no step is left and the held ramps have ended; until then, wait for those ramps. */
  const settle = (): void => {
    if (waiters.length === 0 || cancelHold) return;
    if (!stopped && (busy || next() !== null)) return;
    if (!stopped && heldUntil > ctx.currentTime) {
      const at = heldUntil;
      let ended = false;
      const c = afterRamp(ctx, timers, at, () => {
        ended = true;
        cancelHold = null;
        // The ramp has ended, even where the clock reads short of it (a closed context); a later hold still waits.
        if (heldUntil === at) heldUntil = -Infinity;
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
    hold(at) {
      heldUntil = Math.max(heldUntil, at);
    },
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

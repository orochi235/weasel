import { afterRamp, atAudioTime, type Timers } from '../audioTime';
import { writeParam } from '../param';
import { runEach, startAll, stopWrapper, type NodeWrapper } from './wrapper';

export interface TransportDeps {
  ctx: BaseAudioContext;
  timers: Timers;
  fade(): number;
  /** The graph's output gain, which a start fades in and a stop fades to silence. */
  output: GainNode;
  /** The wrappers a start starts. */
  live(): NodeWrapper[];
  /** The wrappers a stop stops, leaving ones included. */
  all(): NodeWrapper[];
  /** Called when an output fade finishes, to wake `settled`. */
  onSettle(): void;
}

/** Start and stop: sources follow `playing`, and the output fades in on a start
 *  and out on a stop, which stops the sources once it is silent. */
export function createTransport(deps: TransportDeps) {
  const { ctx, timers, output } = deps;
  let playing = false;
  /** Cancels the output fade in flight, in either direction. */
  let cancel: (() => void) | null = null;

  /** Ramp the output to `value`, then run `then`; tracked until it lands. `wait` is how it waits for the ramp's end. */
  const fadeOutput = (value: number, then: () => void, wait = afterRamp): void => {
    cancel?.();
    cancel = null;
    const ms = deps.fade();
    writeParam(ctx, output.gain, value, ms);
    let pending = true;
    const c = wait(ctx, timers, ctx.currentTime + ms / 1000, () => {
      pending = false;
      cancel = null;
      try {
        then();
      } finally {
        deps.onSettle();
      }
    });
    if (pending) cancel = c;
  };

  return {
    playing: () => playing,
    /** An output fade is in flight. */
    busy: () => cancel !== null,
    start(): void {
      if (playing) {
        startAll(deps.live().filter((w) => w.failed), ctx.currentTime);
        return;
      }
      playing = true;
      fadeOutput(1, () => {});
      startAll(deps.live(), ctx.currentTime);
    },
    stop(): void {
      if (!playing) return;
      playing = false;
      fadeOutput(0, () => {
        runEach(deps.all(), (w) => stopWrapper(w, ctx.currentTime));
      });
    },
    /** Playing, or an output fade is still in flight: the output may not be silent. */
    audible: () => playing || cancel !== null,
    /** Fade the output to silence, then run `then` instead of stopping the sources; a clock that
     *  stops mid-fade ends it, so a teardown never waits on a context that may not run again. */
    fadeOut(then: () => void): void {
      playing = false;
      fadeOutput(0, then, atAudioTime);
    },
    /** Cancel the fade in flight and forget playing; the caller stops the sources. */
    dispose(): void {
      cancel?.();
      cancel = null;
      playing = false;
    },
  };
}

import { createEmitter } from '@weasel-js/registry';
import type { TrialClockHandle } from './trialClock';

/** A held clock as what renders inside it hears it. */
export interface HeldFrames {
  /** The clock's handle, with an `onFrame` that reports only frames it shows: a listener that attaches after the one
   *  shown last hears that one as it does. */
  handle: TrialClockHandle;
  /** Runs `move`, which takes the clock to another time through frames that nothing shows. The next frame after it
   *  is the one shown. */
  unshown(move: () => void): void;
}

/** `inner`, a paused clock with no frame loop, for what renders inside a held clock. */
export function heldFrames(inner: TrialClockHandle): HeldFrames {
  const frames = createEmitter<[elapsed: number, pass: number]>();
  let shown: [elapsed: number, pass: number] | null = null;
  let moving = false;
  inner.onFrame((elapsed, pass) => {
    if (moving) return;
    shown = [elapsed, pass];
    frames.emit(elapsed, pass);
  });
  return {
    handle: {
      ...inner,
      // Read live: starting the run over can make the mix again.
      get mix() {
        return inner.mix;
      },
      onFrame(fn) {
        const stop = frames.subscribe(fn);
        if (shown) fn(...shown);
        return stop;
      },
    },
    unshown(move) {
      shown = null;
      moving = true;
      try {
        move();
      } finally {
        moving = false;
      }
    },
  };
}

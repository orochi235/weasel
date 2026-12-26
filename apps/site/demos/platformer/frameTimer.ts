/** The longest step the simulation takes, in seconds: a longer gap steps this far, so a stall never tunnels a body
 *  through a wall. */
export const MAX_STEP = 0.1;

/** What one frame of the loop gets: the simulation's step, and the interval to report. */
export interface FrameTiming {
  /** Seconds the simulation steps, capped at {@link MAX_STEP}; 0 for the first frame after the loop resumed, so the
   *  time away never reaches the game. */
  step: number;
  /** The real interval since the last frame in ms, or null for the first frame after the loop resumed from
   *  suspension, whose interval counts the time nobody could see. */
  reading: number | null;
}

/** Times the frames of a loop that stops while hidden. The simulation's step is capped, the reported interval is
 *  not, so a 180 ms stall reads 180 ms. `resumed()`, from the loop's `onResume`, rebases the clock: the next frame
 *  steps nothing and reports nothing, and the frame after it is timed from there. */
export function createFrameTimer(start: number) {
  let last = start;
  let resumed = false;
  return {
    resumed(): void { resumed = true; },
    frame(now: number): FrameTiming {
      const interval = Math.max(0, now - last);
      last = now;
      const away = resumed;
      resumed = false;
      if (away) return { step: 0, reading: null };
      return { step: Math.min(interval / 1000, MAX_STEP), reading: interval };
    },
  };
}

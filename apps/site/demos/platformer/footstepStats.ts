import { CLIPS } from './clips';

/** A footfall pair spanning a time-scale change is still accelerating, not
 *  steady — the gap would measure speed change, not scheduling jitter. */
const JITTER_SCALE_TOLERANCE = 0.02;

/** A footfall booked ahead of its time. */
export interface StepBooking {
  /** When it falls, on the clock `now` reads. */
  due: number;
  now: () => number;
  /** The run cycle's rate when it was booked. */
  scale: number;
  /** A silent step counts, but its time was never scheduled, so it pairs with none. */
  audible: boolean;
}

/** The footstep readouts. A booking changes them only once its time has passed. */
export interface FootstepStats {
  /** Returns the retraction, which does nothing once the step has fallen. */
  book(step: StepBooking): () => void;
  /** The run was interrupted: no step booked before this pairs with one booked after. */
  breakPairing(): void;
  /** Steps fallen, and the most a steady pair's gap has missed the cycle's by, in ms. */
  read(): { count: number; spread: number };
}

export function createFootstepStats(): FootstepStats {
  type Pending = StepBooking & { stretch: number };
  let pending: Pending[] = [];
  let last: Pending | null = null;
  let stretch = 0;
  let count = 0;
  let spread = 0;

  const fall = (s: Pending): void => {
    count++;
    if (last && s.audible && last.stretch === s.stretch && Math.abs(s.scale - last.scale) <= JITTER_SCALE_TOLERANCE) {
      const expected = (CLIPS.run.duration / 2) / s.scale;
      spread = Math.max(spread, Math.abs(s.due - last.due - expected));
    }
    last = s.audible ? s : null;
  };
  const settle = (): void => {
    const due = pending.filter((s) => s.due <= s.now());
    pending = pending.filter((s) => !due.includes(s));
    due.forEach(fall);
  };

  return {
    book(step) {
      settle();
      const s = { ...step, stretch };
      pending.push(s);
      return () => {
        settle();
        pending = pending.filter((p) => p !== s);
      };
    },
    breakPairing() { stretch++; },
    read() {
      settle();
      return { count, spread };
    },
  };
}

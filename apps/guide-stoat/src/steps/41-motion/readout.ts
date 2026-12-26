import { useId, useState } from 'react';
import { createTarget, type Animator } from '@weasel-js/animator';
import { clamp, type SpringPresetName } from '@weasel-js/geom';

/** Where a readout opens, and the least and most it may be committed to. */
export interface ReadoutRange {
  start: number;
  min: number;
  max: number;
}

/** A number moved by a spring: the value it is committed to, the value on screen, and the calls that move it. */
export interface Readout {
  committed: number;
  shown: number;
  /** Springs the value toward `to`, from where it stands and at the speed it has. */
  set(to: number): void;
  /** Stops it where it stands, or at the end of the range it had sprung past. */
  stop(): void;
}

/**
 * A readout whose value is a target the example owns. `set` writes the committed value, as each animation's
 * destination is written the moment it starts and where a canceled one stopped; `show` hands over the value to draw,
 * once a frame while anything moves it. A spring may overshoot the range on screen, but a stop never commits a value
 * outside it, which the slider could not hold.
 */
// --8<-- [start:use-readout]
export function useReadout(animator: Animator, range: ReadoutRange, preset: SpringPresetName): Readout {
  const [committed, setCommitted] = useState(range.start);
  const [shown, setShown] = useState(range.start);
  // The key every spring on this readout holds: a new one interrupts the last, and Stop cancels whichever runs. Each
  // readout has its own, so two on one animator leave each other's springs alone.
  const key = `readout-${useId()}`;
  const [target] = useState(() => {
    let value = range.start;
    return createTarget<number>({
      get: () => value,
      set: (next) => {
        value = next;
        setCommitted(next);
      },
      show: setShown,
    });
  });
  return {
    committed,
    shown,
    set: (to) => {
      animator.spring({ target, to, preset, cancelKey: key });
    },
    stop: () => {
      animator.cancelKey(key);
      const stopped = target.committed();
      const held = clamp(stopped, range.min, range.max);
      if (held !== stopped) target.commit(held);
    },
  };
}
// --8<-- [end:use-readout]

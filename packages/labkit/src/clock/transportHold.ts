import { createEmitter, createPart } from '@weasel-js/registry';
import type { TrialClock } from './trialClock';

/** What a clock's transports keep between them: the speed and direction a
 *  pause comes back to, and whether anyone has worked the clock by hand. */
export interface TransportHold {
  /** Unsigned. */
  readonly speed: number;
  readonly backward: boolean;
  readonly touched: boolean;
}

/** One clock's {@link TransportHold}. Shaped for `useSyncExternalStore`. */
export interface TransportHoldStore {
  get(): TransportHold;
  /** `chosen`: a transport picked this speed, so the hold stops following declared ones, whatever the value. */
  set(next: { speed: number; backward: boolean }, chosen?: boolean): void;
  touch(): void;
  subscribe(listener: () => void): () => void;
}

/** The hold every transport over `clock` shares, opened on the rate the clock
 *  runs at, or at its `speed` forward for one that is paused, and taking the rate of a playing clock whenever it
 *  changes. Until a transport sets a speed, it takes the clock's `speed` each time a declaration changes it, and
 *  plays a playing clock at that speed. */
export const transportHoldOf = createPart((clock: TrialClock): TransportHoldStore => {
  let hold: TransportHold = {
    speed: Math.abs(clock.rate) || clock.speed,
    backward: clock.rate < 0,
    touched: false,
  };
  const changed = createEmitter();
  let chosen = false;
  let declared = clock.speed;
  clock.subscribe(() => {
    if (!Object.is(clock.speed, declared)) {
      declared = clock.speed;
      if (!chosen) {
        if (!Object.is(declared, hold.speed)) replace({ ...hold, speed: declared });
        // Against the live rate, which a ramp moves between notifications.
        if (clock.rate !== 0 && (clock.ramping || !Object.is(Math.abs(clock.rate), declared)))
          clock.rate = Math.sign(clock.rate) * declared;
      }
    }
    const rate = clock.rate;
    if (rate !== 0 && (!Object.is(Math.abs(rate), hold.speed) || rate < 0 !== hold.backward))
      replace({ ...hold, speed: Math.abs(rate), backward: rate < 0 });
  });
  const replace = (next: TransportHold): void => {
    hold = next;
    changed.emit();
  };
  const store: TransportHoldStore = {
    get: () => hold,
    set: ({ speed, backward }, chose = false) => {
      if (chose) chosen = true;
      if (!Object.is(speed, hold.speed) || backward !== hold.backward)
        replace({ ...hold, speed, backward });
    },
    touch: () => {
      if (!hold.touched) replace({ ...hold, touched: true });
    },
    subscribe: changed.subscribe,
  };
  return store;
});

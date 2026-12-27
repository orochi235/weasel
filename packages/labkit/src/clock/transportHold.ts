import { createEmitter, createPart } from '@weasel-js/registry';
import type { TrialClock } from './trialClock';

/** What a clock's transports keep between them: the speed and direction a
 *  pause comes back to, and whether anyone has worked the clock by hand. */
export interface TransportHold {
  /** Unsigned. */
  readonly speed: number;
  /** Never set over a clock that is not seekable, which plays only forward. */
  readonly backward: boolean;
  readonly touched: boolean;
}

/** One clock's {@link TransportHold}. Shaped for `useSyncExternalStore`. */
export interface TransportHoldStore {
  get(): TransportHold;
  /** `chosen`: a transport picked this speed, so the hold stops following declared ones, whatever the value. */
  set(next: { speed: number; backward: boolean }, chosen?: boolean): void;
  touch(): void;
  /** Whether a transport has picked a speed, so the hold no longer follows declared ones. */
  chosen(): boolean;
  /** Takes over `from`'s direction, whether it was worked by hand, and a speed a transport picked on it: `from` is
   *  the hold of a clock this one's replaces. */
  adopt(from: TransportHoldStore): void;
  subscribe(listener: () => void): () => void;
}

/** The clocks {@link transportHoldOf} has made a hold for. */
const holding = new WeakSet<TrialClock>();

/** The hold every transport over `clock` shares, opened on the rate the clock
 *  runs at, or at its `speed` forward for one that is paused, and taking the rate of a playing clock whenever it
 *  changes. Until a transport sets a speed, it takes the clock's `speed` each time a declaration changes it, and
 *  plays a playing clock at that speed. */
export const transportHoldOf = createPart((clock: TrialClock): TransportHoldStore => {
  holding.add(clock);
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
    hold = next.backward && !clock.seekable ? { ...next, backward: false } : next;
    changed.emit();
  };
  const store: TransportHoldStore = {
    get: () => hold,
    set: ({ speed, backward }, chose = false) => {
      if (chose) chosen = true;
      if (!Object.is(speed, hold.speed) || (backward && clock.seekable) !== hold.backward)
        replace({ ...hold, speed, backward });
    },
    touch: () => {
      if (!hold.touched) replace({ ...hold, touched: true });
    },
    chosen: () => chosen,
    adopt: (from) => {
      const was = from.get();
      if (from.chosen()) chosen = true;
      replace({
        speed: from.chosen() ? was.speed : hold.speed,
        backward: was.backward,
        touched: hold.touched || was.touched,
      });
    },
    subscribe: changed.subscribe,
  };
  return store;
});

/** Carries what transports held over `from` to `to`, a clock opened in its place; nothing when none held any. */
export function carryTransportHold(from: TrialClock, to: TrialClock): void {
  if (holding.has(from)) transportHoldOf(to).adopt(transportHoldOf(from));
}

/** The signed rate `clock`'s transports play it at once a pause ends: its hold's speed and direction where one is
 *  kept, else its declared speed forward. A rate written for a moment at this value leaves the hold as it was. */
export function resumeRateOf(clock: TrialClock): number {
  if (!holding.has(clock)) return clock.speed;
  const { speed, backward } = transportHoldOf(clock).get();
  return backward ? -speed : speed;
}

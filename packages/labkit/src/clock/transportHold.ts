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
  /** The declared speed the hold last took up. */
  followed(): number;
  /** Takes over `from`, the hold of a clock this one's replaces: whether it was worked by hand, a speed a transport
   *  picked on it, and, for a paused clock, the speed and direction a pause comes back to. A speed the new clock
   *  declares anew is then taken up as a declaration's is. */
  adopt(from: TransportHoldStore): void;
  subscribe(listener: () => void): () => void;
}

/** Which way `clock` goes: `1`, `-1`, or `0` for one at rest. Read live, as a ramp moves the rate between
 *  notifications; one starting from rest goes the way it heads. */
export function directionOf(clock: TrialClock): number {
  return Math.sign(clock.rate) || Math.sign(clock.heading?.to ?? 0);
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
  /** The declared speed the hold last took up. */
  let followed = clock.speed;
  /** Takes up the speed `clock` declares where it is not the one last followed, unless a transport chose one: a
   *  playing clock plays at it, the way it was going. */
  const follow = (): void => {
    const declared = clock.speed;
    if (Object.is(declared, followed)) return;
    followed = declared;
    if (chosen) return;
    if (!Object.is(declared, hold.speed)) replace({ ...hold, speed: declared });
    const going = directionOf(clock);
    if (going !== 0 && (clock.ramping || !Object.is(Math.abs(clock.rate), declared)))
      clock.rate = going * declared;
  };
  clock.subscribe(() => {
    follow();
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
    followed: () => followed,
    adopt: (from) => {
      const was = from.get();
      if (from.chosen()) chosen = true;
      followed = from.followed();
      replace({
        speed: chosen || clock.rate === 0 ? was.speed : hold.speed,
        backward: clock.rate === 0 ? was.backward : hold.backward,
        touched: hold.touched || was.touched,
      });
      follow();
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

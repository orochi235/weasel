import { type ClockHandle, seekInPass, shownInPass } from '@weasel-js/clock';
import { directionOf } from './transportHold';
import { spanOf, type TrialClock } from './trialClock';

/**
 * What a transport does to a trial clock. The clock holds one signed rate,
 * and `0` is paused, so the speed and direction a pause must come back to are
 * held here.
 */
export interface TransportControl {
  /** Whether the clock moves or a ramp is taking it somewhere. */
  readonly playing: boolean;
  /** Unsigned, one of the clock's `speeds` or whatever it opened at. */
  readonly speed: number;
  /** The way the clock goes, or for a paused one the way Play takes it. */
  readonly backward: boolean;
  /** Whether anyone has worked the clock from a transport. */
  readonly touched: boolean;
  /** The shown time the current pass starts at: the clock's `origin`. */
  readonly start: number;
  /** The shown time, ms: `origin` plus the time within the current pass. */
  readonly playhead: number;
  /** ms the current pass runs, shorter in a fractional loop's last; for a run with no end, the time played so far. */
  readonly length: number;
  /** Whether the playhead can be moved and the direction flipped. */
  readonly scrubs: boolean;
  /** Mark the clock as worked by hand, for a change made outside these actions. */
  touch(): void;
  play(): void;
  pause(): void;
  toggle(): void;
  /** Throws a `RangeError` for a speed that is not finite and positive, leaving the hold as it was. */
  setSpeed(speed: number): void;
  /** The offered speed one step faster (`1`) or slower (`-1`); undefined at that end of the list. */
  speedStep(direction: 1 | -1): number | undefined;
  /** One offered rate faster (`1`) or slower (`-1`). */
  stepSpeed(direction: 1 | -1): void;
  setBackward(backward: boolean): void;
  /** Move to shown time `ms`, within the current pass. */
  seek(ms: number): void;
}

/** Whether `clock` has played out in the direction it plays, so play starts it over: a forward run at its end, a
 *  backward one at its start, or where its mix's history goes no further back. */
export function playedOut(clock: TrialClock, backward: boolean): boolean {
  if (backward && clock.seekable) return clock.elapsed <= clock.horizon;
  return clock.ended;
}

/** The control over `clock`, given the speed and direction it last ran at
 *  and where to keep a change to either. `startOver` is the clock handle's `restart`, which a play after the
 *  run has played out calls; without one, such a play seeks. */
export function transportControl(
  clock: TrialClock,
  held: { speed: number; backward: boolean; touched?: boolean },
  hold: (next: { speed: number; backward: boolean }, chosen?: boolean) => void,
  touch: () => void = () => {},
  startOver?: ClockHandle['restart'],
): TransportControl {
  const finite = Number.isFinite(clock.duration) && clock.duration > 0;
  const passStart = finite ? clock.pass * clock.duration : 0;
  const scrubs = clock.seekable && finite;
  // A fractional loop count makes the last pass the shorter rest of the run.
  const length = finite ? Math.min(clock.duration, spanOf(clock) - passStart) : clock.elapsed;
  const signed = (speed: number, backward: boolean): number =>
    backward && clock.seekable ? -speed : speed;
  // Read live, so calls made before a fresh control is made build on each other. A ramp is motion on its way, even
  // from a rate of 0.
  const playingNow = (): boolean => clock.rate !== 0 || clock.ramping;
  let kept = { speed: held.speed, backward: held.backward };
  const keep = (next: { speed: number; backward: boolean }, chosen = false): void => {
    kept = next;
    hold(next, chosen);
  };
  /** The speed and direction the clock is going at: held, or partway along a ramp to another rate, the live one, which
   *  the hold hears of only as the ramp starts and ends. A ramp from rest goes the way it heads, at the held speed
   *  until it has one of its own. A ramp to 0 is a pause on its way, and comes back to the hold. */
  const going = (): { speed: number; backward: boolean } =>
    clock.heading !== null && clock.heading.to !== 0
      ? { speed: Math.abs(clock.rate) || kept.speed, backward: directionOf(clock) < 0 }
      : kept;
  /** The speed and direction Play comes back to: where a ramp it cuts short was heading, else the hold's. A ramp to 0
   *  heads nowhere to play at, and comes back to the hold. */
  const bound = (): { speed: number; backward: boolean } => {
    const to = clock.heading?.to ?? 0;
    return to === 0 ? kept : { speed: Math.abs(to), backward: to < 0 };
  };
  /** Starts a played-out run over, as a player's play does; a run with nowhere to start from stays where it is. */
  const restart = (): void => {
    if (!clock.seekable) startOver?.(1);
    else if (kept.backward) {
      // An endless run starts over from the end of its first pass; one with no length has no end to start from.
      const end = Number.isFinite(spanOf(clock)) ? spanOf(clock) : clock.duration;
      if (!Number.isFinite(end)) return;
      if (startOver) startOver(-1, end);
      else clock.seek(end, 'end');
    } else if (startOver) startOver(1);
    else clock.seek(0);
  };
  const control: TransportControl = {
    playing: playingNow(),
    speed: held.speed,
    backward: going().backward,
    touched: held.touched ?? false,
    start: clock.origin,
    playhead: shownInPass(clock),
    length,
    scrubs,
    touch,
    play() {
      keep(bound());
      if (playedOut(clock, kept.backward)) {
        restart();
        if (playedOut(clock, kept.backward)) return;
      }
      clock.rate = signed(kept.speed, kept.backward);
    },
    pause() {
      keep(bound());
      clock.rate = 0;
    },
    toggle() {
      if (playingNow()) control.pause();
      else control.play();
    },
    setSpeed(speed) {
      if (!(speed > 0) || !Number.isFinite(speed))
        throw new RangeError(`a transport's speed is finite and positive, not ${speed}`);
      keep({ ...going(), speed }, true);
      if (playingNow()) clock.rate = signed(speed, kept.backward);
    },
    speedStep(direction) {
      const { speeds } = clock;
      const { speed } = going();
      return direction > 0
        ? speeds.find((r) => r > speed)
        : [...speeds].reverse().find((r) => r < speed);
    },
    stepSpeed(direction) {
      const next = control.speedStep(direction);
      if (next !== undefined) control.setSpeed(next);
    },
    setBackward(backward) {
      if (!clock.seekable) return;
      keep({ ...going(), backward });
      if (playingNow()) clock.rate = signed(kept.speed, backward);
    },
    seek(ms) {
      if (scrubs) seekInPass(clock, ms);
    },
  };
  return control;
}

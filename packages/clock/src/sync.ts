/**
 * Moving a run by host time: one sync, and many of them run ahead with nothing shown.
 */
import { change, type Hub, isInert, passAt, phaseAt, type Run } from './run';
import type { Clock, RunToOptions } from './types';
import { checkSpeed, checkStep } from './validate';

/** Where a ramp through rate 0 turns the clock back before `timestamp`; NaN for none. */
function turnBefore(run: Run, timestamp: number): number {
  const ramp = run.t.ramping;
  const from = run.t.rate;
  if (ramp === null || !(from * ramp.to < 0)) return Number.NaN;
  const at = run.last + (ramp.left * from) / (from - ramp.to);
  return at < timestamp ? run.t.time(at) : Number.NaN;
}

/** The end of the run a sync to `timestamp` would carry the clock past, the first it reaches; NaN for none. A ramp
 *  that turns on an end has reached it, whether or not a frame lands on the turn; the frame's own destination counts
 *  only past an end, since `stopAtEnd` stops a clock landing on one. */
function endPassed(run: Run, timestamp: number): number {
  const turn = turnBefore(run, timestamp);
  if (turn >= run.span) return run.span;
  if (turn <= 0) return 0;
  const ahead = run.t.time(timestamp);
  if (ahead > run.span) return run.span;
  if (ahead < 0) return 0;
  return Number.NaN;
}

/** Stops a clock standing on an end of its run and moving onto it, by its rate after the frame or how it moved;
 *  whether it stopped. */
function stopAtEnd(run: Run, before: number): boolean {
  const moved = run.elapsed - before;
  const end = run.elapsed >= run.span && (run.rate > 0 || moved > 0);
  if (!end && !(run.elapsed <= 0 && (run.rate < 0 || moved < 0))) return false;
  run.elapsed = end ? run.span : 0;
  run.rate = 0;
  return true;
}

/** Moves the run to `timestamp`; whether the run ended, a ramp settled or the transport stopped, which subscribers
 *  hear of. */
function advance(run: Run, timestamp: number, before: number): boolean {
  const wasRamping = run.t.ramping !== null;
  const counts = !Number.isNaN(run.last) && !run.slept && timestamp >= run.last;
  // The transport counts host time between syncs; a sync after a sleep only records the time.
  if (run.slept) run.t.rebase();
  // A rate or ramp written while the mix read as asleep is put off by blits to the next sync, the gap before it
  // counted at the old rate. The clock counts from the last sync whatever its mix does, so a sync there first, which
  // counts nothing, makes the write then.
  else if (counts && run.rated) run.t.sync(run.last);
  run.rated = false;
  const end = counts ? endPassed(run, timestamp) : Number.NaN;
  if (Number.isNaN(end)) {
    const { rate, ramping } = run.t;
    run.t.sync(timestamp);
    // A transport with history stops, its ramp with it, where it can go no further back, even on a sync that only
    // records the time.
    if (!counts && (!Object.is(run.t.rate, rate) || (ramping && !run.t.ramping))) {
      run.t.ramp(rate, 0);
      if (ramping) run.t.ramp(ramping.to, ramping.left);
    }
    // A transport that stopped itself, as one with history does where it keeps nothing further back, changed the
    // rate as surely as an end of the run does.
    const stopped = !wasRamping && run.t.rate !== rate;
    return counts && (stopAtEnd(run, before) || (wasRamping && run.t.ramping === null) || stopped);
  }
  // Stopped where it crosses the end rather than seeking back from past it, which a history kept `keep` ms back
  // may no longer reach.
  const at = run.t.when(end);
  run.t.sync(Number.isFinite(at) ? Math.min(Math.max(at, run.last), timestamp) : timestamp);
  run.elapsed = end;
  run.rate = 0;
  run.t.sync(timestamp);
  return true;
}

/** Syncs the run to `timestamp`. `settle` places it where the sync should leave it, before anyone hears of it. */
export function syncTo(run: Run, hub: Hub, timestamp: number, settle?: (stopped: boolean) => boolean): void {
  if (!Number.isFinite(timestamp)) throw new RangeError(`a clock syncs to a finite time, not ${timestamp}`);
  const wasChanged = run.changed;
  const before = run.elapsed;
  const notify = advance(run, timestamp, before);
  run.last = timestamp;
  run.changed = false;
  run.wakeFired = false;
  run.slept = isInert(run);
  if (run.elapsed !== before) run.edge = false;
  const settled = settle?.(notify) ?? false;
  // Heard once the sync is done, so a change a subscriber makes is not overwritten by the sync's own bookkeeping.
  if (notify || settled) {
    hub.subs.emit();
    run.slept = isInert(run);
  }
  if (run.elapsed !== before || wasChanged) {
    hub.frames.emit(run.elapsed, passAt(run));
    // As after the subscribers: a frame listener that restarts or sets a rate leaves the clock awake.
    run.slept = isInert(run);
  }
}

/** `ClockHandle.runTo`: `clock` is the view over `run`. */
export function runForward(run: Run, hub: Hub, clock: Clock, target: number, options: Required<RunToOptions>): void {
  const { step, speed, line } = options;
  checkStep(step);
  checkSpeed(speed);
  // Clamped to the run at both ends, as `seek` clamps; NaN stays NaN and throws.
  const at = Math.min(Math.max(target, 0), run.span);
  if (!Number.isFinite(at)) throw new RangeError(`a clock runs to a time in its run, not ${target}`);
  if (run.owed !== null) {
    // Told apart from the move, which may be none.
    run.owed = null;
    hub.subs.emit();
  }
  const place = (): void => {
    // The steps' sum can round to either side of the target.
    run.elapsed = Math.min(at, run.span);
    run.edge = line === 'end';
  };
  if (at > run.elapsed) {
    let now = 0;
    let last = false;
    let done = false;
    const settle = (stopped: boolean): boolean => {
      if (!stopped && !last && run.elapsed < run.span) return false;
      done = true;
      if (last) place();
      const paused = run.rate !== 0;
      if (paused) run.rate = 0;
      clock.rebase();
      return paused;
    };
    clock.rebase();
    clock.rate = speed;
    if (run.rate !== speed || run.t.ramping !== null) return;
    syncTo(run, hub, now, settle);
    // Counted rather than run until it arrives, since a sum of steps can stall a hair short.
    for (let left = Math.max(1, Math.ceil((at - run.elapsed) / step)); left > 0 && !done && run.rate === speed; left--) {
      const ahead = Math.min(at, run.span) - run.elapsed;
      now += Math.max(0, Math.min(step, ahead)) / speed;
      last = left === 1 || ahead <= step;
      syncTo(run, hub, now, settle);
    }
    return;
  }
  const pass = passAt(run);
  const phase = phaseAt(run);
  if (at === run.elapsed) place();
  const moved = passAt(run) !== pass || phaseAt(run) !== phase;
  clock.rebase();
  if (run.rate !== 0 || run.t.ramping !== null) clock.rate = 0;
  else if (moved) {
    change(run, hub);
    hub.subs.emit();
  }
}

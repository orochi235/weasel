import { transport as createTransport, type Transport } from '@msb235/blits';
import { createHistory } from '@weasel-js/history';
import { createEmitter } from '@weasel-js/registry';
import { passesOf, recordedPlace } from './place';
import {
  applyRun,
  change,
  clamp,
  type Declared,
  declaredOf,
  declaredSpeed,
  type Hub,
  isInert,
  passAt,
  passOf,
  phaseAt,
  placeIn,
  placeKept,
  type Run,
  type SpanOverride,
  setDuration,
  standAt,
  standing,
} from './run';
import { runForward, syncTo } from './sync';
import type { Clock, ClockedMix, ClockHandle, ClockPosition, ClockSpec } from './types';
import { checkDuration, checkLoop, checkOrigin, checkRampTime, checkKeep, checkKeepEvery, checkRate, checkSpeed, speedsOf } from './validate';

export { declaredSpeed } from './run';

/** Where `clock` stands, for a record to reopen it at; `declared` is the
 *  duration its spec gave, `declaredOrigin` the origin, and `declaredLoop` the loop. `duration`, `origin` and `loop`
 *  are left out where they equal those, which a reopen reads as "the declaration's"; `measured`, `pass` and
 *  `shownOrigin` say where it stood in its own run whatever was declared, which a hold reads. Every field survives
 *  JSON: a run made endless since records a `duration` of null and an endless loop `true`. */
export function clockPosition(
  clock: Clock,
  declared: number | undefined,
  declaredOrigin = 0,
  declaredLoop: boolean | number = false,
): ClockPosition {
  const duration = declared ?? Number.POSITIVE_INFINITY;
  // Endless is written as JSON keeps it: a duration of null, and a loop of `true`, which makes the same passes.
  const endless = (loop: boolean | number): boolean => passesOf(loop) === Number.POSITIVE_INFINITY;
  const sameLoop = clock.loop === declaredLoop || (endless(clock.loop) && endless(declaredLoop));
  // A time still owed was not counted in the span the clock waits on, so the record names no pass of it.
  const place =
    clock.owed === null
      ? {
          elapsed: clock.elapsed,
          measured: Number.isFinite(clock.duration) ? clock.duration : null,
          pass: clock.pass,
          ...(clock.phase === 1 && !clock.ended ? { passEnd: true as const } : {}),
        }
      : { elapsed: clock.owed };
  return {
    ...place,
    rate: clock.rate,
    ...(clock.duration !== duration ? { duration: Number.isFinite(clock.duration) ? clock.duration : null } : {}),
    shownOrigin: clock.origin,
    ...(clock.origin !== declaredOrigin ? { origin: clock.origin } : {}),
    ...(sameLoop ? {} : { loop: endless(clock.loop) ? true : clock.loop }),
    ...(clock.heading ? { ramp: { to: clock.heading.to, left: clock.heading.left } } : {}),
  };
}

/** The duration `at`'s elapsed was counted in: its `measured`, null for a run that never ended, else `duration`. */
const measuredOf = (at: ClockPosition, duration: number): number =>
  at.measured === undefined ? duration : (at.measured ?? Number.POSITIVE_INFINITY);

/** Seeks the transport to `to`, or as far back as its history reaches. Under history a seek back restores the rate
 *  and ramp it had then, so the clock's are put back. */
function seekTransport(run: Run, to: number): void {
  const t = run.t;
  const at = Math.max(to, t.horizon);
  if (Object.is(at, t.now)) return;
  if (at > t.now || t.history === undefined) {
    t.seek(at);
    return;
  }
  const rate = t.rate;
  const ramp = t.ramping;
  t.seek(at);
  t.ramp(rate, 0);
  if (ramp) t.ramp(ramp.to, ramp.left);
}

/** The ms of history a clock with a mix keeps: `keep`, else the run when it ends, else two passes, else a minute. */
function keepFor(spec: ClockSpec, span: number, duration: number): number {
  if (spec.keep !== undefined) return spec.keep;
  if (Number.isFinite(span)) return span;
  return Number.isFinite(duration) ? 2 * duration : 60_000;
}

/** The ms of history a clock opened from `spec` keeps for its `mix`: its `keep`, else the default for its run. */
export function historyKept(spec: ClockSpec): number {
  const duration = spec.duration ?? Number.POSITIVE_INFINITY;
  return keepFor(spec, duration * passesOf(spec.loop ?? false), duration);
}

function createClockView(run: Run, hub: Hub, seekable: boolean, speeds: readonly number[]): Clock {
  const clock: Clock = {
    get elapsed() {
      return run.elapsed;
    },
    get pass() {
      return passAt(run);
    },
    get phase() {
      return phaseAt(run);
    },
    get duration() {
      return run.duration;
    },
    set duration(next: number) {
      setDuration(run, hub, next);
    },
    get origin() {
      return run.origin;
    },
    get speed() {
      return run.speed;
    },
    speeds,
    seekable,
    get owed() {
      return run.owed;
    },
    get horizon() {
      return seekable ? Math.max(0, run.t.horizon) : run.elapsed;
    },
    get ended() {
      return Number.isFinite(run.span) && run.elapsed >= run.span;
    },
    get rate() {
      return run.rate;
    },
    set rate(next: number) {
      checkRate(next, seekable);
      // A rate is a number, not a signed zero: `-0` is written as 0, and a write equal to the rate changes nothing.
      const to = next === 0 ? 0 : next;
      if (to === run.rate && run.t.ramping === null) return;
      run.owed = null;
      run.rate = to;
      change(run, hub);
      hub.subs.emit();
    },
    get loop() {
      return run.loop;
    },
    set loop(next: boolean | number) {
      checkLoop(next);
      if (next === run.loop) return;
      const { pass, into } = passOf(run);
      const was = standing(run);
      run.loop = next;
      run.span = run.duration * passesOf(run.loop);
      const to = placeKept(run);
      run.refit();
      if (!run.seekable) standAt(run, to, was);
      else if (Number.isFinite(run.duration)) placeIn(run, pass, into);
      change(run, hub);
      hub.subs.emit();
    },
    get ramping() {
      return run.t.ramping !== null;
    },
    get heading() {
      return run.t.ramping;
    },
    ramp(to, over) {
      checkRate(to, seekable);
      checkRampTime(over);
      if (!(over > 0)) {
        clock.rate = to;
        return;
      }
      run.owed = null;
      run.t.ramp(to === 0 ? 0 : to, over);
      run.rated = true;
      change(run, hub);
      hub.subs.emit();
    },
    seek(target, line = 'start') {
      if (!seekable) throw new Error('this clock is not seekable');
      const to = clamp(run, target);
      if (!Number.isFinite(to)) throw new RangeError(`a clock seeks to a time in its run, not ${target}`);
      const was = { elapsed: run.elapsed, pass: passAt(run), phase: phaseAt(run) };
      run.elapsed = to;
      run.edge = line === 'end';
      if (Object.is(to, was.elapsed) && passAt(run) === was.pass && phaseAt(run) === was.phase) return;
      change(run, hub);
      hub.subs.emit();
    },
    sync: (timestamp) => syncTo(run, hub, timestamp),
    rebase() {
      run.last = Number.NaN;
      run.t.rebase();
    },
    get inert() {
      return isInert(run);
    },
    onWake: hub.wakes.subscribe,
    subscribe: hub.subs.subscribe,
  };
  return clock;
}

/** Whether `mix` moves with `t`, which stands at 0 with history reaching back `keep` ms: a mix on a fresh transport
 *  of its own stands at 0 too, so `t` is moved a step inside what it keeps, read, and put back. A `ClockedMix` need
 *  not be a blits `Mix` itself, only follow one, so its time is what is asked rather than the transport's members. */
function follows(t: Transport, mix: ClockedMix, keep: number): boolean {
  t.seek(Math.min(1, keep / 2));
  const moved = t.now > 0 && Object.is(mix.now, t.now);
  t.seek(0);
  return moved && Object.is(mix.now, t.now);
}

/** The transport `spec`'s clock runs on, standing at 0, and the mix it makes there. */
function openTransport(spec: ClockSpec, keep: number) {
  // A transport with no mix seeks and runs back as a clock alone. One with a mix seeks it by restoring, which needs
  // history with a tape reaching back `keep` ms; `jump` keeps a seek ahead from moving the rate or a ramp.
  if (spec.keepEvery !== undefined) checkKeepEvery(spec.keepEvery);
  const every = spec.keepEvery === undefined ? {} : { every: spec.keepEvery };
  const t = createTransport(spec.mix ? { history: { ms: keep, ...every, tape: createHistory }, seek: 'jump' } : {});
  const mix = spec.mix?.(t) ?? null;
  // Nothing seeks to before the first sync: the run's 0 is that sync's time.
  t.sync(0);
  t.rebase();
  if (mix && !follows(t, mix, keep)) throw new Error('ClockSpec.mix makes its mix on the transport it is given');
  return { t, mix };
}

/** A clock, opened from its declaration and, for a run reopened, where it
 *  stood. */
export function createClock(spec: ClockSpec, at?: ClockPosition): ClockHandle {
  // A recorded null is a run made endless since; absent, the declaration's.
  const duration =
    at?.duration === null ? Number.POSITIVE_INFINITY : (at?.duration ?? spec.duration ?? Number.POSITIVE_INFINITY);
  checkDuration(duration);
  const seekable = spec.seekable ?? true;
  let openRate = spec.rate ?? 0;
  checkRate(openRate, seekable);
  if (at) checkRate(at.rate, seekable);
  if (at?.ramp) {
    checkRate(at.ramp.to, seekable);
    checkRampTime(at.ramp.left);
  }
  const speeds = speedsOf(spec);

  const origin = at?.origin ?? spec.origin ?? 0;
  checkOrigin(origin);
  if (spec.speed !== undefined) checkSpeed(spec.speed);
  const loop = at?.loop ?? spec.loop ?? false;
  checkLoop(loop);
  if (spec.keep !== undefined) checkKeep(spec.keep);
  const { t, mix: made } = openTransport(spec, keepFor(spec, duration * passesOf(loop), duration));
  let mix = made;
  /** Makes the mix again on a transport of its own, standing at 0 as it first opened, for the run as it now is. Told
   *  the host's time, so the next sync counts from the one before this. */
  const remake = (): void => {
    const opened = openTransport(spec, keepFor(spec, run.span, run.duration));
    if (!Number.isNaN(run.last)) opened.t.sync(run.last);
    run.t = opened.t;
    mix = opened.mix;
  };
  const run: Run = {
    duration,
    loop,
    span: duration * passesOf(loop),
    origin,
    speed: declaredSpeed(spec),
    get rate() {
      return run.t.rate;
    },
    set rate(next: number) {
      run.t.ramp(next, 0);
      run.rated = true;
    },
    get elapsed() {
      return run.t.now;
    },
    set elapsed(to: number) {
      seekTransport(run, to);
    },
    // Which side of a pass line a record stood on, read as a hold reads it, in the duration it was counted in.
    edge: at ? recordedPlace(at, measuredOf(at, duration), passesOf(loop)).end : false,
    last: Number.NaN,
    changed: false,
    slept: false,
    rated: false,
    written: at && at.duration !== undefined ? duration : null,
    wakeFired: false,
    seekable,
    owed: null,
    owedEnd: null,
    t,
    refit() {
      // While the history still reaches inside the new run, a place before it lands on the earliest time kept.
      if (!mix || !(run.t.horizon > run.span)) return;
      const { rate, ramping } = run.t;
      remake();
      run.t.ramp(rate, 0);
      if (ramping) run.t.ramp(ramping.to, ramping.left);
    },
  };
  // The end of the declared run, where a run made endless since (a loop toggle, a duration write, an override)
  // opens at `'end'`; `declare` refuses a declaration that has none.
  let declaredEnd = (spec.duration ?? Number.POSITIVE_INFINITY) * passesOf(spec.loop ?? false);
  if (spec.start === 'end' && !Number.isFinite(declaredEnd))
    throw new RangeError("a clock that opens at its 'end' is declared a run that ends");
  const opening = (): number => {
    // Clamped to the declared run too, so a run made longer or endless since opens where it first did.
    if (spec.start !== 'end') return Math.min(clamp(run, spec.start ?? 0), declaredEnd);
    const end = Number.isFinite(run.span) ? run.span : declaredEnd;
    if (!Number.isFinite(end)) throw new RangeError("a run that never ends has no 'end' to start at");
    return end;
  };
  const openAt = at ? clamp(run, at.elapsed) : opening();
  if (!Number.isFinite(openAt))
    throw new RangeError(`a clock opens at a time in its run, not ${at ? at.elapsed : spec.start}`);
  run.elapsed = openAt;
  if (at && !seekable && at.elapsed > run.span && Number.isFinite(at.elapsed)) {
    run.owed = at.elapsed;
    if (run.edge) run.owedEnd = measuredOf(at, duration);
  }
  // Paused while it waits, as a hold pauses a seekable clock.
  run.rate = run.owed !== null ? 0 : at ? at.rate : openRate;
  if (run.owed === null && at?.ramp && at.ramp.left > 0) t.ramp(at.ramp.to, at.ramp.left);

  const hub: Hub = {
    wakes: createEmitter(),
    subs: createEmitter(),
    frames: createEmitter<[elapsed: number, pass: number]>(),
    opening,
  };
  const clock = createClockView(run, hub, seekable, speeds);

  /** Starts a run over at `at`, the opening rate with it. Where a mix's history no longer reaches `at`, the mix is
   *  made again on a transport of its own, standing at 0 as it first opened. */
  const startOver = (at: number, rate = openRate, atEnd = spec.start === 'end'): void => {
    if (mix && at < run.t.horizon) remake();
    run.owed = null;
    run.elapsed = at;
    // An end on a pass line of a run made endless is that pass's end, not the next one's start.
    run.edge = atEnd && at > 0;
    run.rate = rate;
    change(run, hub);
    hub.subs.emit();
  };

  let declared: Declared = declaredOf(spec);
  let override: SpanOverride = null;
  // The opening declaration's, which `runTo` and the `step` getter both read; `declare` does not take it up.
  const step = spec.step;

  return {
    clock,
    get mix() {
      return mix;
    },
    get step() {
      return step;
    },
    reset: () => startOver(hub.opening()),
    restart(direction = openRate < 0 ? -1 : 1, from) {
      checkRate(direction, seekable);
      const rate = openRate === 0 ? 0 : direction * Math.abs(openRate);
      if (from !== undefined) {
        const to = clamp(run, from);
        if (!Number.isFinite(to)) throw new RangeError(`a clock restarts from a time in its run, not ${from}`);
        startOver(to, rate, true);
        return;
      }
      const at = hub.opening();
      // Where that direction has nothing left to play, the run starts over from its other end.
      if (!seekable) startOver(at, rate);
      else if (direction > 0 && at >= run.span) startOver(0, rate);
      else if (direction < 0 && at <= 0 && Number.isFinite(run.span)) startOver(run.span, rate);
      else startOver(at, rate);
    },
    runTo: (elapsed, { step: every = step ?? Number.NaN, speed = run.speed, line = 'start' } = {}) =>
      runForward(run, hub, clock, elapsed, { step: every, speed, line }),
    // `applyRun` checks before it writes, so a declaration or override it refuses is not kept either; what it takes
    // is stored before anyone hears of it, and nothing is written after.
    declare(next) {
      const taken = declaredOf(next);
      // Checked under an override too, which would otherwise hand a bad duration to the call that lifts it.
      checkDuration(taken.duration);
      checkOrigin(taken.origin);
      const end = taken.duration * passesOf(taken.loop);
      if (spec.start === 'end' && !Number.isFinite(end))
        throw new RangeError("a clock that opens at its 'end' is declared a run that ends");
      // A start past every run, as `Infinity`, opens where the declared run ends, so that run has to end too.
      if (spec.start !== 'end' && !Number.isFinite(Math.min(Math.max(0, spec.start ?? 0), end)))
        throw new RangeError(`a clock that opens at ${spec.start} is declared a run that ends`);
      const rate = next.rate ?? 0;
      checkRate(rate, seekable);
      // A declaration that keeps its loop leaves one set since, as a transport's toggle, and one that keeps its
      // duration leaves one written since.
      const kept = taken.duration === declared.duration;
      const duration = kept ? (run.written ?? taken.duration) : taken.duration;
      const loop = taken.loop !== declared.loop ? taken.loop : run.loop;
      applyRun(run, hub, { ...taken, duration, loop }, override, () => {
        declared = taken;
        declaredEnd = end;
        openRate = rate;
        if (!kept) run.written = null;
      });
    },
    override(next) {
      const taken = next ? { ...next } : null;
      // Laid over the duration written since the declaration, where there is one, as over the loop set since.
      applyRun(run, hub, { ...declared, duration: run.written ?? declared.duration, loop: run.loop }, taken, () => {
        override = taken;
      });
    },
    onFrame: hub.frames.subscribe,
  };
}

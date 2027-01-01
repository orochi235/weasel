import type { Transport } from '@msb235/blits';
import type { createEmitter } from '@weasel-js/registry';
import { passesOf, passPoint, placeOf, shiftOrigin } from './place';
import type { ClockSpec } from './types';
import { checkDuration, checkLoop, checkOrigin, checkSpeed } from './validate';

/** A clock's moving parts, read and written by the functions below. */
export interface Run {
  duration: number;
  loop: boolean | number;
  span: number;
  origin: number;
  speed: number;
  /** The transport's rate; a write sets it at once. */
  rate: number;
  /** The transport's time; a write seeks it. */
  elapsed: number;
  edge: boolean;
  last: number;
  t: Transport;
  /** Changed since the last sync, so the next one is due even when paused. */
  changed: boolean;
  /** Inert as of the last sync: the next one only records the time. */
  slept: boolean;
  /** A rate or ramp was written since the last sync, which a sleeping mix's transport puts off to the next one. */
  rated: boolean;
  /** The duration last written to `Clock.duration`, or a reopened record's, which an override naming no duration and
   *  a declaration keeping its duration leave in force; null for none since the declaration. */
  written: number | null;
  durationOverridden: boolean;
  wakeFired: boolean;
  /** `ClockSpec.seekable`: when false, nothing but running moves `elapsed`, so a new span keeps it. */
  seekable: boolean;
  /** The time a clock that is not seekable was opened at past its span, until a span reaches it; else null. */
  owed: number | null;
  /** The duration of the pass that `owed` stands at the end of; null where it stands at none's. */
  owedEnd: number | null;
  /** Called by a span change once it has set `span` and read where it stands, before it places `elapsed`: a longer run
   *  has the transport keep a history as long as its default. Where the history keeps nothing inside the new run, the
   *  mix is made again on a fresh transport, the rate and any ramp carried over, so the place inside the run is reached
   *  rather than stopped at the earliest time kept. */
  refit(): void;
}

export interface Hub {
  wakes: ReturnType<typeof createEmitter>;
  subs: ReturnType<typeof createEmitter>;
  frames: ReturnType<typeof createEmitter<[elapsed: number, pass: number]>>;
  /** Where a new run opens. */
}

export const clamp = (run: Run, ms: number): number => Math.min(Math.max(0, ms), run.span);
/** Where the run stands once its span changed with nothing to map: where it did, or the time it is owed, as far as the
 *  span goes. A time reached is owed no longer. */
export function placeKept(run: Run): number {
  const to = clamp(run, run.owed ?? run.elapsed);
  if (run.owed !== null && run.owed <= run.span) run.owed = null;
  return to;
}
/** How a run stood before its span changed, for {@link standAt}. */
export const standing = (run: Run) => ({
  elapsed: run.elapsed,
  duration: run.duration,
  atEnd: phaseAt(run) === 1,
  owed: run.owed,
});
/** Has a run that keeps its time stand at `to` once its span has changed: at the end of a pass where it showed one, and
 *  neither its time nor its duration moved, or where the time it was owed stood at one. */
export function standAt(run: Run, to: number, was: ReturnType<typeof standing>): void {
  run.elapsed = to;
  run.edge =
    was.owed !== null && run.owed === null
      ? run.owedEnd === run.duration
      : was.atEnd && run.elapsed === was.elapsed && run.duration === was.duration;
}
export const isInert = (run: Run): boolean => run.rate === 0 && run.t.ramping === null && !run.changed;
export const passAt = (run: Run): number =>
  placeOf(run.elapsed, run.duration, passesOf(run.loop), run.edge).pass;
export const phaseAt = (run: Run): number =>
  placeOf(run.elapsed, run.duration, passesOf(run.loop), run.edge).phase;
/** The speed `spec` declares: its `speed`, else its `rate` unsigned, else 1. */
export const declaredSpeed = (spec: ClockSpec): number => spec.speed ?? (Math.abs(spec.rate ?? 0) || 1);

/** Which pass `elapsed` falls in and how far into it, in ms; a pass's end stands as its own. */
export function passOf(run: Run): { pass: number; into: number } {
  const { pass, phase } = placeOf(run.elapsed, run.duration, passesOf(run.loop), run.edge);
  return { pass, into: phase === 1 && run.elapsed >= (pass + 1) * run.duration
    ? run.duration
    : run.elapsed - pass * run.duration };
}

/** Places `into` ms into pass `pass` of the run, the pass clamped to the run's last and
 *  `into` to the pass; `into` at the pass's end stands as that end, not the next pass's start. */
export function placeIn(run: Run, pass: number, into: number): void {
  const last = Math.ceil(passesOf(run.loop)) - 1;
  const within = Math.min(Math.max(0, into), run.duration);
  const { elapsed, end } = passPoint(Math.min(pass, last), within, run.duration);
  // Far out a pass's start and the time into it sum past the double range; an endless run holds the largest time.
  run.elapsed = Math.min(Number.MAX_VALUE, clamp(run, elapsed));
  run.edge = run.elapsed > 0 && end;
}

export function change(run: Run, hub: Hub): void {
  run.changed = true;
  if (run.wakeFired) return;
  run.wakeFired = true;
  hub.wakes.emit();
}

export function setDuration(run: Run, hub: Hub, next: number): void {
  checkDuration(next);
  run.written = next;
  if (run.durationOverridden || next === run.duration) return;
  if (run.seekable && Number.isFinite(run.duration) && Number.isFinite(next)) {
    const ended = run.elapsed >= run.span;
    const pass = passAt(run);
    const phase = phaseAt(run);
    run.duration = next;
    run.span = run.duration * passesOf(run.loop);
    run.refit();
    // Not `(pass + phase) * next`: far out, the sum rounds a phase near 1 up into the next pass.
    if (ended) run.elapsed = run.span;
    else placeIn(run, pass, phase * next);
  } else {
    const was = standing(run);
    run.duration = next;
    run.span = run.duration * passesOf(run.loop);
    const to = placeKept(run);
    run.refit();
    standAt(run, to, was);
  }
  change(run, hub);
  hub.subs.emit();
}

/** The four fields `declare` takes up, resolved. */
export interface Declared {
  duration: number;
  origin: number;
  loop: boolean | number;
  speed: number;
}

/** A runtime replacement for the declared `duration` and `origin`; see `ClockHandle.override`. */
export type SpanOverride = { duration?: number; origin?: number } | null;

export function declaredOf(spec: ClockSpec): Declared {
  return {
    duration: spec.duration ?? Number.POSITIVE_INFINITY,
    origin: spec.origin ?? 0,
    loop: spec.loop ?? false,
    speed: declaredSpeed(spec),
  };
}

/** Takes up `declared` with `override` laid over it, keeping the pass and the
 *  shown time within it, clamped. Checks before it writes, then `commit` stores what the caller keeps of the change,
 *  before anyone hears of it: a wake or a subscriber that declares, overrides or resets again sees it whole. */
export function applyRun(run: Run, hub: Hub, declared: Declared, override: SpanOverride, commit: () => void): void {
  const duration = override?.duration ?? declared.duration;
  const origin = override?.origin ?? declared.origin;
  checkDuration(duration);
  checkOrigin(origin);
  checkSpeed(declared.speed);
  checkLoop(declared.loop);
  const finite = Number.isFinite(run.duration) && Number.isFinite(duration);
  const { pass, into } = finite ? passOf(run) : { pass: 0, into: run.elapsed };
  // Moved by the change of origin alone, so an unchanged origin leaves the time within the pass exactly as it was.
  const within = shiftOrigin(into, run.origin, origin);
  const was = standing(run);
  run.duration = duration;
  run.loop = declared.loop;
  run.span = duration * passesOf(run.loop);
  run.origin = origin;
  run.speed = declared.speed;
  // An endless run has no pass to keep, so a run made or left endless keeps its time, as a duration write does.
  if (finite && run.seekable) {
    run.refit();
    placeIn(run, pass, within);
  } else {
    const to = run.seekable ? clamp(run, within) : placeKept(run);
    run.refit();
    standAt(run, to, was);
  }
  run.durationOverridden = override?.duration !== undefined;
  commit();
  change(run, hub);
  hub.subs.emit();
}

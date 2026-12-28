import type { AnimatorEventHub } from '../observe';
import type { WatchCompletion } from '../supervisor';
import type { TargetState } from '../target';
import type { AnimationHandle, AnimationInfo } from '../types';
import type { Codec } from './codec';
import { createCompletions } from './completions';
import type { ActiveAnimation, AnimationSeed } from './context';
import { createHeirs, times, type Heirs } from './heirs';
import { createRoster } from './roster';
import { scaleOf, stillOf, type Schedule } from './schedule';

/** What {@link createTable} needs of the animator around it. */
export interface TableHost {
  codec: Pick<Codec, 'abandon' | 'rate' | 'clockOf' | 'seat' | 'ahead' | 'release'>;
  hub: AnimatorEventHub;
  /** The animator's clock: the virtual ms its frames have advanced it by. */
  elapsed(): number;
  /** -1 while the animator plays backward, else 1. */
  direction(): number;
  /** How far into itself an animation starting now starts, in virtual ms: one that came due between frames. */
  ahead(): number;
  /** Starts the frame clock where it stands idle, so a new animation is charged the wait for
   *  its first frame. */
  seedClock(): void;
  /** Shows a target as an animation starts on it. */
  showNow(target: TargetState): void;
  /** Whether a target came to rest and is owed one more show. */
  resting(): boolean;
  /** Whether a frame is between reading the codec and showing its targets. */
  framing(): boolean;
  requestFrame(): void;
}

/** The animator's running animations, and how one joins and leaves. */
export interface Table {
  readonly animations: Map<number, ActiveAnimation>;
  infoOf(a: ActiveAnimation): AnimationInfo;
  /** Reports `id` as finished, ahead of its `onFinish`, so whatever that handler starts is heard
   *  after it. Nothing revives a primitive; a timeline, which can be revived, is reported as it
   *  leaves the table. */
  reportEnd(id: number): void;
  /** Takes `id` off the table as canceled, or, given `by`, as interrupted by the animation
   *  claiming its key; given `error`, the caller reports it. Its `onCancel` stops its voices, and
   *  commits where it was unless `commit` is false. */
  retire(id: number, by?: ActiveAnimation, error?: true, commit?: boolean): void;
  cancelByKey(key: string, by?: ActiveAnimation): void;
  /** The animations holding `key`, in the order they registered. */
  under(key: string): Iterable<ActiveAnimation>;
  /** The animations moving `target`, in the order they registered. */
  on(target: TargetState): Iterable<ActiveAnimation>;
  /** Sets `a`'s own pause and time scale, and gives its codec subject the rate they leave it, and
   *  everything that plays under it. */
  pace(a: ActiveAnimation, paused: boolean, timeScale: number): void;
  /** Plays `child` under `parent` for as long as both are on the table: `parent`'s pause holds it, and
   *  `parent`'s time scale multiplies its own. A `child` still playing when `parent` leaves keeps
   *  that pace as its own. */
  adopt(parent: number, child: number): void;
  /** Runs `flip`, which turns the animator's direction, and gives every animation the rate that
   *  leaves it, its clock where it stands. */
  turn(flip: () => void): void;
  /** -1 while the animator plays every animation backward, otherwise 1. */
  direction(): number;
  /** `a`'s own clock now, in virtual ms. */
  clockOf(a: ActiveAnimation): number;
  /** The rate `a`'s clock runs at: 0 while paused, below 0 while it plays backward. */
  rateOf(a: ActiveAnimation): number;
  /** Leaves `id` unticked until its clock has run `ms` more. */
  sleep(id: number, ms: number): void;
  /** The animations to tick this frame, in the order they registered. */
  ticks(): ActiveAnimation[];
  /** Whether any animation changes from one frame to the next. */
  readonly awake: boolean;
  /** How many animations no frame ticks until they are due. */
  readonly waiting: number;
  register(seed: AnimationSeed): AnimationHandle;
  cancelStartsOnError<T>(start: () => T): T;
  /** Takes `id` off the table as finished: reports its `end`, runs its `onFinish`, then lets it go.
   *  A throw from `onFinish` is reported as its `error`, after the `end`, and goes no further. */
  finish(id: number): void;
  /** Takes `a` off the table with no report of its own: it ended and then threw. */
  drop(a: ActiveAnimation): void;
  /** Cancels everything. `cleared` runs once the table is empty, ahead of the reports. */
  cancelAll(cleared: () => void): void;
  watchCompletion: WatchCompletion;
}

/** `scale` as a time scale, refused where it is no finite number. Below 0 plays backward. */
export function timeScaleOf(scale: number): number {
  if (!Number.isFinite(scale)) throw new Error(`animator: a time scale is a finite number, and ${scale} was given`);
  return scale;
}

/** Runs `each` over `all`, every one of them though one throws; then throws the first throw. */
export function each<A>(all: Iterable<A>, run: (a: A) => void): void {
  let threw = false;
  let first: unknown;
  for (const a of all) {
    try { run(a); } catch (error) {
      if (!threw) first = error;
      threw = true;
    }
  }
  if (threw) throw first;
}

/** Interrupts whoever holds `key` for `by`. Where that throws, `by` never starts, so nothing else
 *  stops the voices it cued ahead of its registration, or forgets their clock. */
function claim(
  cancel: (key: string, by: ActiveAnimation) => void, codec: { abandon(id: number): void }, key: string, by: ActiveAnimation,
): void {
  try {
    cancel(key, by);
  } catch (error) {
    codec.abandon(by.id);
    throw error;
  }
}

/** Runs `run`, answering whether it threw and what. */
function attempt(run: () => void): [boolean, unknown] {
  try {
    run();
    return [false, undefined];
  } catch (error) {
    return [true, error];
  }
}

/** The handle on animation `id`, which `live` answers while it is on the table. */
function handleOf(
  id: number, live: () => ActiveAnimation | undefined, retire: Table['retire'],
  pace: (a: ActiveAnimation, paused: boolean, timeScale: number) => void,
): AnimationHandle {
  return {
    id,
    cancel: (o) => retire(id, undefined, undefined, o?.commit !== false),
    pause: () => { const a = live(); if (a) pace(a, true, a.timeScale); },
    resume: () => { const a = live(); if (a) pace(a, false, a.timeScale); },
    setTimeScale: (s) => { const a = live(); if (a) pace(a, a.paused, timeScaleOf(s)); },
    timeScale: () => live()?.timeScale ?? 1,
    isPaused: () => live()?.paused ?? false,
  };
}

function infoOf(a: ActiveAnimation): AnimationInfo {
  if (!a.info) {
    const info: { -readonly [K in keyof AnimationInfo]: AnimationInfo[K] } = { id: a.id, kind: a.kind };
    if (a.cancelKey != null) info.key = a.cancelKey;
    if (a.label != null) info.label = a.label;
    a.info = info;
  }
  return a.info;
}

/** Sets each animation's pace, and that of what plays under it: its schedule, and the rate its voices play at. */
function createPace(
  schedule: Schedule, codec: Pick<Codec, 'rate'>, animations: Map<number, ActiveAnimation>, heirs: Heirs,
) {
  /** Plays `a`'s voices at the rate its pauses, time scales and the animator's direction give it. */
  const rerate = (a: ActiveAnimation): void => {
    const rate = schedule.rateOf(a);
    if (a.voiced) codec.rate(a.id, rate);
    a.onRate?.(stillOf(a), scaleOf(a), rate);
  };
  /** Gives each of `ids` still on the table what now stands above it. */
  const inherit = (ids: readonly number[]): void => each(ids, (id) => {
    const a = animations.get(id);
    if (!a) return;
    const { paused, timeScale } = heirs.above(id);
    if (paused === a.heldPaused && timeScale === a.heldScale) return;
    schedule.pace(a, () => { a.heldPaused = paused; a.heldScale = timeScale; });
    rerate(a);
    a.onHeld?.();
  });
  return {
    rerate,
    pace(a: ActiveAnimation, paused: boolean, timeScale: number): void {
      schedule.pace(a, () => { a.paused = paused; a.timeScale = timeScale; });
      rerate(a);
      inherit(heirs.within(a.id));
    },
    adopt(parent: number, child: number): void {
      if (!animations.has(parent) || !animations.has(child)) return;
      heirs.adopt(parent, child);
      inherit(heirs.within(child));
    },
    /** Lets go of what plays under `id`, which is leaving: each keeps, as its own, the pace it had. */
    leave(id: number): void {
      for (const child of heirs.under(id)) {
        const a = animations.get(child);
        const lost = heirs.release(id, child);
        if (!a) continue;
        const { paused, timeScale } = heirs.above(child);
        // Its rate stands: what it played under becomes its own.
        schedule.pace(a, () => {
          a.paused ||= lost.paused;
          a.timeScale = times(a.timeScale, lost.timeScale);
          a.heldPaused = paused;
          a.heldScale = timeScale;
        });
      }
      heirs.drop(id);
    },
    turn(flip: () => void): void {
      schedule.turn(animations.values(), flip);
      for (const a of [...animations.values()]) if (animations.get(a.id) === a) rerate(a);
    },
  };
}

export function createTable(host: TableHost): Table {
  const { codec, hub } = host;
  const roster = createRoster(host.elapsed, host.direction, codec);
  const { animations, schedule } = roster;
  const heirs = createHeirs(animations);
  const { rerate, pace, adopt, leave, turn } = createPace(schedule, codec, animations, heirs);
  /** Takes `a` off the table, and its clock out of the codec. Nothing for one that has left
   *  already: a cancel from its `onCancel` or an `end` listener took it off ahead of its caller. */
  const remove = (a: ActiveAnimation): void => {
    if (animations.get(a.id) !== a) return;
    leave(a.id);
    roster.remove(a);
    if (a.voiced) codec.release(a.id);
  };
  const { fire: fireCompletion, watch: watchCompletion } = createCompletions((id) => animations.has(id));

  const reportEnd = (id: number): void => {
    const a = animations.get(id);
    if (!a || a.ended) return;
    a.ended = true;
    if (hub.watched) hub.emit({ type: 'end', animation: infoOf(a) });
  };

  const finish = (id: number): void => {
    const a = animations.get(id);
    if (!a) return;
    a.finishing = false;
    reportEnd(id);
    const [threw, thrown] = attempt(() => a.onFinish?.());
    // Gone already where its `onFinish` canceled it, which reported its leaving.
    if (animations.get(id) === a) {
      remove(a);
      fireCompletion(id);
    }
    if (!threw) return;
    console.error('useAnimator: animation onDone threw; retiring it', thrown);
    if (hub.watched) hub.emit({ type: 'error', animation: infoOf(a), error: thrown });
  };

  // Animations whose `onCancel` is running: one that starts under its own key or cancels itself is retired once.
  const retiring = new Set<number>();
  const retire = (id: number, by?: ActiveAnimation, error?: true, commit = true): void => {
    const a = animations.get(id);
    if (!a || retiring.has(id)) return;
    // Its tick ended it this frame already: it has let go of its target, and ends as it would have.
    if (a.finishing) { finish(id); return; }
    retiring.add(id);
    // A throw from it, a target's setter as the animation commits, still takes it off the table;
    // the throw goes on after, but one retired for a throw of its own has had its throw reported.
    // Its `onCancel` stops its voices: the table stops none, so an interrupt's are left for blits.
    const [threw, thrown] = attempt(() => a.onCancel?.(commit));
    remove(a);
    retiring.delete(id);
    // A target that came to rest is owed one more show, and no frame may be coming. A frame in
    // progress shows it itself, and asks for the next after its ticks, as `register` says.
    if (host.resting() && !host.framing()) host.requestFrame();
    fireCompletion(id);
    if (hub.watched && !a.ended && !error) {
      hub.emit(by
        ? { type: 'interrupt', animation: infoOf(a), by: infoOf(by) }
        : { type: 'cancel', animation: infoOf(a) });
    }
    if (!threw) return;
    if (error) console.error('useAnimator: canceling an animation that threw threw again', thrown);
    else throw thrown;
  };

  const cancelByKey = (key: string, by?: ActiveAnimation): void => {
    // A copy: each one leaves the set as it is retired, and its `onCancel` may retire others.
    const only = by?.targetOnly ? by.target : undefined;
    each([...roster.under(key)], (a) => { if (!only || a.target === only) retire(a.id, by); });
  };

  let starts: number[] | undefined;
  const cancelStartsOnError = <T>(start: () => T): T => {
    const outer = starts;
    const current: number[] = [];
    starts = current;
    try {
      return start();
    } catch (error) {
      starts = outer;
      try { each(current, (id) => retire(id)); } catch { /* Preserve the factory error. */ }
      throw error;
    } finally {
      starts = outer;
      if (outer) for (const id of current) outer.push(id);
    }
  };

  const register = (seed: AnimationSeed): AnimationHandle => {
    const anim = seed as ActiveAnimation;
    if (seed.cancelKey != null && !seed.keepExisting) claim(cancelByKey, codec, seed.cancelKey, anim);
    anim.paused = false;
    anim.timeScale = 1;
    // A timeline revived before its composite has heard it end still plays under it.
    const above = heirs.above(anim.id);
    anim.heldPaused = above.paused;
    anim.heldScale = above.timeScale;
    // Its clock starts with the frame clock, as a voice cued now does: both then advance by
    // the whole of their first frame. Idle, that frame is the wait since the first of the
    // animations it finds was registered.
    host.seedClock();
    const late = host.ahead();
    if (late > 0) {
      anim.startAt = (anim.startAt ?? 0) + late;
      codec.ahead(anim.id, late);
    }
    roster.add(anim);
    let started = false;
    try {
      starts?.push(anim.id);
      if (host.direction() < 0 || above.paused || above.timeScale !== 1) rerate(anim);
      if (anim.target) host.showNow(anim.target);
      if (hub.watched) hub.emit({ type: 'start', animation: infoOf(anim) });
      started = true;
      // A frame in progress asks for the next one itself, after `onTick`: asked for from a tick,
      // it would run ahead of a paint `onTick` requests, and the tick after would paint nothing.
      if (animations.size > 0 && !host.framing()) host.requestFrame();
    } catch (error) {
      // No handle reaches the caller, so nothing else could take it off the table. A start
      // already heard of is heard canceled.
      attempt(() => retire(anim.id, undefined, started ? undefined : true));
      throw error;
    }
    return handleOf(anim.id, () => animations.get(anim.id), retire, pace);
  };

  return {
    animations,
    infoOf,
    reportEnd,
    retire,
    cancelByKey,
    under: roster.under,
    on: roster.on,
    pace,
    adopt,
    turn,
    direction: host.direction,
    clockOf: schedule.clockOf,
    rateOf: schedule.rateOf,
    sleep: (id, ms) => schedule.sleep(animations.get(id), ms),
    ticks: schedule.ticks,
    get awake() { return schedule.awake; },
    get waiting() { return schedule.waiting; },
    register,
    cancelStartsOnError,
    finish,
    drop(a) {
      remove(a);
      fireCompletion(a.id);
    },
    cancelAll: (cleared) => {
      // One whose tick ended it this frame finishes first, as it would have had the frame gone on.
      for (const a of [...animations.values()]) if (a.finishing && animations.get(a.id) === a) finish(a.id);
      cancelEvery({ animations, retiring, codec, hub, clear: () => { roster.clear(); heirs.clear(); }, fireCompletion }, cleared);
    },
    watchCompletion,
  };
}

interface CancelEveryParts {
  animations: Map<number, ActiveAnimation>;
  retiring: Set<number>;
  codec: TableHost['codec'];
  hub: TableHost['hub'];
  clear: () => void;
  fireCompletion: (id: number) => void;
}

/** {@link Table.cancelAll}: every animation on the table canceled, `cleared` run once none is left. */
function cancelEvery({ animations, retiring, codec, hub, clear, fireCompletion }: CancelEveryParts, cleared: () => void): void {
  const retired: ActiveAnimation[] = [];
  // Over the table as it stands: one an earlier `onCancel` retired is not canceled twice. A
  // throw from one, a target's setter, cancels the rest all the same and goes on after.
  const [threw, thrown] = attempt(() => each(animations.values(), (a) => {
    if (retiring.has(a.id)) return;
    retiring.add(a.id);
    retired.push(a);
    a.onCancel?.();
  }));
  clear();
  for (const a of retired) retiring.delete(a.id);
  for (const a of retired) if (a.voiced) codec.release(a.id);
  cleared();
  for (const a of retired) fireCompletion(a.id);
  // One reported ended already, from an `onDone` that called this, was not canceled.
  if (hub.watched) for (const a of retired) if (!a.ended) hub.emit({ type: 'cancel', animation: infoOf(a) });
  if (threw) throw thrown;
}

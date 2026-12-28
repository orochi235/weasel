import type { Codec } from './codec';
import type { ActiveAnimation } from './context';
import { times } from './heirs';
import { createTimers } from './timers';

/** Whether `a` stands still, by its own pause or that of a composite it plays under. */
export const stillOf = (a: ActiveAnimation): boolean => a.paused || a.heldPaused;

/** `a`'s time scale with those of the composites it plays under. It keeps its sign while `a` is paused. */
export const scaleOf = (a: ActiveAnimation): number => times(a.timeScale, a.heldScale);

/** The codec's clocks, which an animation with voices reads its own from. */
export type VoiceTime = Pick<Codec, 'clockOf' | 'seat'>;

/** Which animations a frame ticks, and each one's own clock. */
export interface Schedule {
  /** `a`'s own clock now, in virtual ms. */
  clockOf(a: ActiveAnimation): number;
  /** Takes `a` on, its clock at its `startAt`. */
  add(a: ActiveAnimation): void;
  remove(a: ActiveAnimation): void;
  /** Runs `write`, which sets any of `a`'s pauses and time scales, leaving its clock where it stands. */
  pace(a: ActiveAnimation, write: () => void): void;
  /** `a`'s rate now: its time scale with those above it, 0 while paused, and below 0 while it plays backward. */
  rateOf(a: ActiveAnimation): number;
  /** Runs `flip`, which turns the direction the animations play in, leaving every one of `all`
   *  with its clock where it stands. */
  turn(all: Iterable<ActiveAnimation>, flip: () => void): void;
  /** Leaves `a` unticked until its clock has run `ms` more, whether it was waiting already or
   *  ticked every frame. Nothing for an `a` that has left. */
  sleep(a: ActiveAnimation | undefined, ms: number): void;
  /** The animations to tick this frame, in the order they registered: those ticked every
   *  frame, and those whose clock has just reached their `due`. */
  ticks(): ActiveAnimation[];
  /** Whether any animation changes from one frame to the next. */
  readonly awake: boolean;
  /** How many animations no frame ticks until they are due. */
  readonly waiting: number;
  clear(): void;
}

/** The animations ticked every frame, kept in the order they registered: one that waited, or
 *  turned backward, joins behind later ones, and is put back in its place before they are read. */
function createEvery() {
  const set = new Set<ActiveAnimation>();
  /** The highest `seq` that has joined, and whether one joined behind it since. */
  let lastSeq = -1;
  let shuffled = false;
  const every = {
    has: (a: ActiveAnimation) => set.has(a),
    delete: (a: ActiveAnimation) => set.delete(a),
    clear() {
      set.clear();
      lastSeq = -1;
      shuffled = false;
    },
  };
  return {
    every,
    join(a: ActiveAnimation): void {
      set.add(a);
      if (a.seq < lastSeq) shuffled = true;
      else lastSeq = a.seq;
    },
    inOrder(): ActiveAnimation[] {
      const all = [...set];
      if (!shuffled) return all;
      all.sort((p, q) => p.seq - q.seq);
      set.clear();
      for (const a of all) set.add(a);
      shuffled = false;
      return all;
    },
  };
}

/** Each animation's own clock and rate: read from its voices where the codec keeps its clock,
 *  else kept here as where it stood (`base`) when the animator's clock read `anchor`. */
function clocksFor(elapsed: () => number, direction: () => number, voices: VoiceTime | undefined) {
  const rateOf = (a: ActiveAnimation): number => (stillOf(a) ? 0 : scaleOf(a) * direction());
  const clockOf = (a: ActiveAnimation): number => {
    if (!a.voiced) return a.base + (elapsed() - a.anchor) * rateOf(a);
    const at = voices!.clockOf(a.id) ?? a.startAt ?? 0;
    // Rounding may leave its voices a hair short of the time it was woken for.
    return rateOf(a) > 0 ? Math.max(at, a.floor) : at;
  };
  return {
    rateOf,
    clockOf,
    /** Leaves `a`'s clock where it stands as its rate changes: its voices' does so itself. */
    rebase(a: ActiveAnimation): void {
      if (a.voiced) {
        a.floor = -Infinity;
        return;
      }
      a.base = clockOf(a);
      a.anchor = elapsed();
    },
    /** Starts `a`'s clock at its `startAt`. */
    start(a: ActiveAnimation): void {
      // Read ahead of `awake` counting it: while the animator sleeps, a read is what charges
      // the clock the time since the last frame, which a voice cued now must not run through.
      const now = elapsed();
      a.voiced = voices?.clockOf(a.id) !== undefined;
      a.floor = -Infinity;
      if (a.voiced) voices!.seat(a.id, a.startAt ?? 0);
      else {
        a.base = a.startAt ?? 0;
        a.anchor = now;
      }
    },
    /** `a` was woken for its `due`; rounding may leave its clock a hair short of it. */
    rouse(a: ActiveAnimation): void {
      if (a.voiced) a.floor = a.due!;
      else {
        a.base = Math.max(clockOf(a), a.due!);
        a.anchor = elapsed();
      }
    },
  };
}

/** `elapsed` answers the animator's clock, which only goes forward: its time scale and pauses
 *  are already in it. `direction` is -1 while the animator plays backward. An animation whose
 *  clock `voices` keeps reads it there, and its voices' rate is its pace; one with none keeps its
 *  clock here, against `elapsed`. */
export function createSchedule(
  elapsed: () => number, direction: () => number = () => 1, voices?: VoiceTime,
): Schedule {
  const { every, join, inOrder } = createEvery();
  /** Each waiting on a blits timer, on the animator's clock, whose mark is its `due`. */
  const timers = createTimers<ActiveAnimation>(elapsed);
  let seq = 0;
  let awake = 0;
  /** With a `due` and not yet woken, whether or not a rate above 0 has its timer armed. */
  let waiting = 0;

  const { rateOf, clockOf, rebase, start, rouse } = clocksFor(elapsed, direction, voices);

  /** Has `a` wait for its `due`. One playing backward is ticked every frame instead: it ends
   *  where its clock gets back to 0, which no `due` ahead of it marks. */
  const wait = (a: ActiveAnimation): void => {
    const rate = rateOf(a);
    if (rate < 0 && a.due! < Infinity) {
      if (every.has(a)) return;
      timers.disarm(a);
      waiting -= 1;
      join(a);
      a.rewinding = true;
      return;
    }
    if (a.rewinding) {
      a.rewinding = false;
      every.delete(a);
      waiting += 1;
    }
    // At a rate of 0 or below a timer is due never.
    if (rate > 0 && a.due! < Infinity) timers.arm(a, a.due! - clockOf(a), rate);
    else timers.disarm(a);
  };

  return {
    clockOf,
    add(a) {
      start(a);
      a.seq = seq++;
      a.timer = undefined;
      a.rewinding = false;
      if (!a.idle) awake += 1;
      if (a.due === undefined) {
        join(a);
        return;
      }
      waiting += 1;
      wait(a);
    },
    remove(a) {
      if (!a.idle) awake -= 1;
      timers.drop(a);
      if (every.delete(a)) return;
      waiting -= 1;
    },
    pace(a, write) {
      rebase(a);
      write();
      if (!every.has(a) || a.rewinding) wait(a);
    },
    rateOf,
    turn(all, flip) {
      const each = [...all];
      for (const a of each) rebase(a);
      flip();
      for (const a of each) if (!every.has(a) || a.rewinding) wait(a);
    },
    sleep(a, ms) {
      if (!a) return;
      a.due = clockOf(a) + ms;
      if (every.delete(a)) waiting += 1;
      a.rewinding = false;
      wait(a);
    },
    ticks() {
      const steady = inOrder();
      const woke = timers.due();
      if (woke.length === 0) return steady;
      waiting -= woke.length;
      const out: ActiveAnimation[] = [];
      let i = 0;
      for (const a of woke) {
        rouse(a);
        join(a);
        while (i < steady.length && steady[i]!.seq < a.seq) out.push(steady[i++]!);
        out.push(a);
      }
      while (i < steady.length) out.push(steady[i++]!);
      return out;
    },
    get awake() { return awake > 0; },
    get waiting() { return waiting; },
    clear() {
      every.clear();
      timers.clear();
      awake = 0;
      waiting = 0;
    },
  };
}

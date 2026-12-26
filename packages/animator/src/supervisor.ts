import type { AnimationSeed } from './engine/context';
import type { AnimationHandle, CancelOptions } from './types';

/**
 * Lets a composite (loop / stagger) sit in the animator's id table without
 * being a real animation: its tick never completes, so only `cancel()` or
 * `finish()` removes it. The owning composite installs `setOnCancel` to tear
 * down its children when an external cancel fires.
 *
 * Not part of the public Animator surface.
 */
export interface Supervisor {
  id: number;
  cancel(opts?: CancelOptions): void;
  pause(): void;
  resume(): void;
  setTimeScale(s: number): void;
  timeScale(): number;
  isPaused(): boolean;
  /** The rate its clock runs at, the animator's own included: below 0 while it plays backward. */
  rate(): number;
  /** Whether it was started at its end, to play backward. */
  readonly atEnd: boolean;
  /** Whether `handle` is one this animator started, by its id: a composite watches its children
   *  by id, and another animator's ids mean nothing here. */
  owns(handle: AnimationHandle): boolean;
  /** Whether `handle` is this composite, or a stagger waiting on it, directly or through others:
   *  were it to wait on that, neither would ever leave. */
  closesRing(handle: AnimationHandle): boolean;
  /** Counts `handle` among what this composite waits on, until `doneWith` or its own end. */
  waitOn(handle: AnimationHandle): void;
  doneWith(handle: AnimationHandle): void;
  /** A live view of a loop's passes started and not yet left, the one in flight and any it
   *  skipped: what {@link loopsBack} follows. */
  passes(handles: Iterable<AnimationHandle>): void;
  /** Whether `handle` is this loop, or a live loop whose passes in flight lead back to it: a loop
   *  waiting on that would never advance, and passing a pause round the ring never ends. */
  loopsBack(handle: AnimationHandle): boolean;
  /** How far into its clock it was registered, in virtual ms: a composite started late, as an
   *  outer one's item that came due between frames. Its children due by then start that late. */
  readonly ahead: number;
  /** Cancels animations registered during a start that throws. */
  cancelStartsOnError<T>(start: () => T): T;
  /** Runs `start`, which starts the composite's children: at their ends, given `end`, else
   *  `ahead` ms into themselves. */
  starting<T>(end: boolean, start: () => T, ahead?: number): T;
  /** `cb` hears the entry canceled, and whether its children commit where they were; at once, for one canceled before `cb` was installed. */
  setOnCancel(cb: (opts: CancelOptions) => void): void;
  /** `cb` hears every pause, resume, and time scale set on the entry, by its
   *  handle or by `cancelKey`, so the composite can pass it to its children; at once, the
   *  entry's pause and time scale, for one set before `cb` was installed. */
  setOnRate(cb: (paused: boolean, timeScale: number) => void): void;
  /** `cb` hears the entry's virtual time once a frame, after every animation
   *  has ticked: what it starts is started outside the tick, as a caller's
   *  own code would start it. */
  setOnFrame(cb: (virtualNow: number) => void): void;
  /** Leaves the entry unticked, and `setOnFrame`'s callback unheard, until its clock has run `ms`
   *  more: a blits timer wakes it then. From then it is ticked every frame, until put to sleep again. */
  sleep(ms: number): void;
  /** Retire the entry because the composite completed on its own. Unlike
   *  `cancel`, skips the `setOnCancel` callback and reports an `end`. */
  finish(): void;
  cancelKey?: string;
}

/** What names a supervisor's entry in the animator's table and its events. */
export interface SupervisorOptions {
  kind: 'loop' | 'tweenLoop' | 'stagger' | 'keepAlive';
  cancelKey?: string;
  label?: string;
}

export type SupervisorFactory = (opts: SupervisorOptions) => Supervisor;

/** What {@link supervisors} needs of the animator. */
export interface SupervisorHost {
  nextId(): number;
  /** Whether this animator issued `id`. */
  issued(id: number): boolean;
  /** Whether an animation starting now starts at its end. */
  atEnd(): boolean;
  /** How far into itself an animation starting now starts, in virtual ms. */
  ahead(): number;
  /** Runs `start`, starting what it starts at its end where `end` says, else `ahead` ms in. */
  starting<T>(end: boolean, start: () => T, ahead?: number): T;
  register(seed: AnimationSeed): AnimationHandle;
  cancelStartsOnError<T>(start: () => T): T;
  /** Takes an entry off the table as finished. */
  finish(id: number): void;
  /** Leaves entry `id` unticked until its clock has run `ms` more. */
  sleep(id: number, ms: number): void;
  /** Runs `cb` once this frame's ticks are done. */
  afterTicks(cb: () => void): void;
  /** The rate entry `id`'s clock runs at; 0 for one that has left. */
  rateOf(id: number): number;
}

/** Which live staggers wait on which. Loops are left out: one moves on by `next`, not by its
 *  pass leaving, so a ring of staggers through a loop may still end, and a stagger's own pause
 *  guard stops a pause going round it. A ring of loops alone is refused: see {@link createPasses}. */
function createWaits() {
  const waits = new Map<number, Set<number>>();
  return {
    open(id: number): void { waits.set(id, new Set()); },
    close(id: number): void { waits.delete(id); },
    add(id: number, child: number): void { if (waits.has(child)) waits.get(id)?.add(child); },
    drop(id: number, child: number): void { waits.get(id)?.delete(child); },
    /** Whether `from` is `to`, or waits on it. */
    reaches(from: number, to: number): boolean {
      if (from === to) return true;
      if (!waits.get(from)?.size) return false;
      // Walking a set reaches what is added to it on the way.
      const seen = new Set([from]);
      for (const id of seen) {
        if (id === to) return true;
        for (const child of waits.get(id) ?? []) seen.add(child);
      }
      return false;
    },
  };
}

/** Each live loop's passes started and not yet left. A loop whose pass is itself, or loops whose
 *  passes lead back to each other, can never advance, and a pause passed round them recurses with
 *  no guard. */
function createPasses() {
  const passes = new Map<number, Iterable<AnimationHandle>>();
  return {
    open(id: number): void { passes.set(id, []); },
    close(id: number): void { passes.delete(id); },
    set(id: number, handles: Iterable<AnimationHandle>): void { if (passes.has(id)) passes.set(id, handles); },
    /** Whether `from` is `to`, or a live loop whose passes reach it. */
    reaches(from: number, to: number): boolean {
      // Walking a set reaches what is added to it on the way.
      const seen = new Set([from]);
      for (const at of seen) {
        if (at === to) return true;
        for (const pass of passes.get(at) ?? []) seen.add(pass.id);
      }
      return false;
    },
  };
}

/** Makes the animator's supervisor factory: each is a registered animation whose tick never
 *  finishes, so loop and stagger sit in the id table and answer `cancel`, `cancelKey` and
 *  `isActive`. */
export function supervisors(host: SupervisorHost): SupervisorFactory {
  const waits = createWaits();
  const loops = createPasses();
  return ({ kind, cancelKey, label }) => {
    const id = host.nextId();
    if (kind === 'stagger') waits.open(id);
    if (kind === 'loop' || kind === 'tweenLoop') loops.open(id);
    const atEnd = host.atEnd();
    const ahead = host.ahead();
    let onCancelCb: ((opts: CancelOptions) => void) | undefined;
    let onRateCb: ((paused: boolean, timeScale: number) => void) | undefined;
    let onFrameCb: ((virtualNow: number) => void) | undefined;
    // A `start` listener can cancel, pause or rescale the entry as it registers, before the
    // composite installs its callbacks: each is handed what it missed as it is installed.
    let canceledEarly: CancelOptions | null = null;
    let rateEarly = false;
    const base = host.register({
      id,
      kind,
      cancelKey,
      label,
      tick: (virtualNow) => {
        if (onFrameCb) host.afterTicks(() => onFrameCb?.(virtualNow));
        return false;
      },
      onCancel: (commit = true) => {
        waits.close(id);
        loops.close(id);
        if (onCancelCb) onCancelCb({ commit });
        else canceledEarly = { commit };
      },
      onRate: (paused, timeScale) => {
        if (onRateCb) onRateCb(paused, timeScale);
        else rateEarly = true;
      },
    });
    return {
      id: base.id,
      cancel: base.cancel,
      pause: base.pause,
      resume: base.resume,
      setTimeScale: base.setTimeScale,
      timeScale: base.timeScale,
      isPaused: base.isPaused,
      rate: () => host.rateOf(id),
      atEnd,
      ahead,
      owns: (handle) => host.issued(handle.id),
      closesRing: (handle) => waits.reaches(handle.id, id),
      waitOn: (handle) => waits.add(id, handle.id),
      doneWith: (handle) => waits.drop(id, handle.id),
      passes: (handles) => loops.set(id, handles),
      loopsBack: (handle) => loops.reaches(handle.id, id),
      starting: host.starting,
      cancelStartsOnError: host.cancelStartsOnError,
      setOnCancel: (cb) => {
        onCancelCb = cb;
        if (canceledEarly) {
          const opts = canceledEarly;
          canceledEarly = null;
          cb(opts);
        }
      },
      setOnRate: (cb) => {
        onRateCb = cb;
        if (rateEarly) {
          rateEarly = false;
          cb(base.isPaused(), base.timeScale());
        }
      },
      setOnFrame: (cb) => { onFrameCb = cb; },
      sleep: (ms) => host.sleep(id, ms),
      finish: () => {
        waits.close(id);
        loops.close(id);
        host.finish(id);
      },
      cancelKey,
    };
  };
}

/**
 * Subscribe to "this animation id finished or was canceled and is no longer
 * in the registry." Returns an unsubscribe. Fires at most once, and at once
 * for an id that has already left. Fires for both natural completion and
 * external cancel.
 */
export type WatchCompletion = (id: number, cb: () => void) => () => void;

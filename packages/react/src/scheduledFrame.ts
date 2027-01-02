/**
 * How `useVisibleRaf` schedules one loop's frame, and where that frame falls
 * among the other loops' in one animation frame. The first frame on a clock to
 * need it, an update's or a paint's, runs every update due there, and only then
 * the paints those updates asked for: what an update writes is painted the
 * frame it is written, and no paint sees some of the updates without the rest.
 */
import { useCallback, useRef } from 'react';
import { createPart } from '@weasel-js/registry';
import type { VisibleRaf, VisibleRafOptions } from './useVisibleRaf';

export type FrameClock = (cb: FrameRequestCallback) => number;
type FrameCancel = (handle: number) => void;

/** Another window's frame functions, one pair per window, since loops on one clock are grouped by its identity. */
const windowClockOf = createPart((view: Window): { request: FrameClock; cancel: FrameCancel } => ({
  request: (cb) => view.requestAnimationFrame(cb),
  cancel: (handle) => view.cancelAnimationFrame(handle),
}));

/** The clock a loop runs on: its injected one, else the `requestAnimationFrame` of `doc`'s window. */
export function clockFor(opts: VisibleRafOptions, doc: Document | null): { request: FrameClock; cancel: FrameCancel | undefined } {
  if (opts.requestFrame) return { request: opts.requestFrame, cancel: opts.cancelFrame };
  const view = doc?.defaultView;
  // This window's are read live, so a stub a test installs is used.
  if (!view || (typeof window !== 'undefined' && view === window)) return { request: requestAnimationFrame, cancel: cancelAnimationFrame };
  return windowClockOf(view);
}

/** A loop with a frame scheduled that another loop's frame may run early, in the same animation frame. */
interface DueFrame {
  clock: FrameClock;
  run(time: number): void;
  /** For an update, the time of the frame on its clock that was running when it was asked for: that frame's paints
   *  must not run it, since its own callback waits for the next frame. */
  since?: number;
}

/** What one clock's frames keep between loops. */
interface ClockFrame {
  /** The time of the frame that last ran the updates due. */
  drainedAt: number | null;
  /** The time of the frame running now. */
  runningAt: number | null;
  /** Whether its updates are running, ahead of the paints they ask for. */
  updating: boolean;
}

const clockFrameOf = createPart((_clock: FrameClock): ClockFrame => ({ drainedAt: null, runningAt: null, updating: false }));
/** Update loops with a frame scheduled. */
const dueUpdates = new Set<DueFrame>();
/** Paint loops an update loop's frame asked for: run once the updates are done, not an animation frame later. */
const duePaints = new Set<DueFrame>();

/** Run every loop in `due` scheduled on `clock`, at `time`. One that throws is
 *  reported as its own animation frame's throw would be, and the rest still run. */
function runDue(due: Set<DueFrame>, clock: FrameClock, time: number): void {
  if (due.size === 0) return;
  for (const d of [...due]) {
    if (d.clock !== clock || d.since === time) continue;
    try {
      d.run(time);
    } catch (err) {
      queueMicrotask(() => { throw err; });
    }
  }
}

/** Run every update due on `clock`, led by `first` where an update's own frame starts this, then the paints they asked
 *  for: still this frame when an update throws after asking, since what it wrote before the throw is written. Among
 *  updates already running, only `first`. */
function runUpdates(clock: FrameClock, time: number, first?: () => void): void {
  const frame = clockFrameOf(clock);
  if (frame.updating) {
    first?.();
    return;
  }
  const drain = frame.drainedAt !== time;
  frame.drainedAt = time;
  frame.updating = true;
  try {
    first?.();
  } finally {
    // `runDue` reports its own loops' throws, so the one from `first` stands.
    if (drain) runDue(dueUpdates, clock, time);
    frame.updating = false;
    runDue(duePaints, clock, time);
  }
}

/** Mark the current frame so updates requested from it wait for the next one. */
function runInFrame(frame: ClockFrame, time: number, early: boolean, fire: (time: number, early: boolean) => void): void {
  const outer = frame.runningAt;
  frame.runningAt = time;
  try {
    fire(time, early);
  } finally {
    frame.runningAt = outer;
  }
}

/** What a scheduled frame reads of its loop. */
export interface ScheduledFrameArgs {
  frameRef: { readonly current: (time: number, loop: VisibleRaf, clock: FrameClock) => void };
  optsRef: { readonly current: VisibleRafOptions };
  handleRef: { readonly current: VisibleRaf | null };
  aliveRef: { readonly current: boolean };
  /** Whether a frame is asked for; the frame clears it as it runs. */
  pendingRef: { current: boolean };
  /** Whether the element the loop names now lets a frame run. */
  isVisible: () => boolean;
  /** Re-reads the loop's gate, keeping its request: found hidden, or on another clock, with no event to say so. */
  suspendRef: { readonly current: () => void };
  /** The document whose window's clock runs the loop when it injects none. */
  documentOf: () => Document | null;
}

/** What {@link useScheduledFrame} hands its loop. */
export interface ScheduledFrame {
  scheduleRaf(): void;
  cancelRaf(): void;
  /** Whether an outstanding frame needs to move to another clock or phase. */
  hasStaleSchedule(): boolean;
}

/** One loop's frame: scheduled on its clock, run there or early by another loop's, and canceled. */
export function useScheduledFrame(args: ScheduledFrameArgs): ScheduledFrame {
  const { frameRef, optsRef, handleRef, aliveRef, pendingRef, isVisible, suspendRef, documentOf } = args;
  const rafRef = useRef<number | null>(null);
  /** The clock `rafRef`'s frame is scheduled on. */
  const scheduleRef = useRef<{ clock: FrameClock; update: boolean } | null>(null);
  /** Cancels `rafRef`'s frame on the clock that scheduled it; none for an injected clock given no canceller. */
  const cancelRef = useRef<((handle: number) => void) | undefined>(undefined);
  /** This loop's entry in `dueUpdates` or `duePaints`, while it has a frame scheduled there. */
  const dueRef = useRef<{ set: Set<DueFrame>; entry: DueFrame } | null>(null);
  /** The time of the frame it last ran: a paint loop later in that frame must not run an update again. */
  const ranAtRef = useRef<number | null>(null);
  const ranOnRef = useRef<FrameClock | null>(null);

  const leaveDue = useCallback(() => {
    dueRef.current?.set.delete(dueRef.current.entry);
    dueRef.current = null;
  }, []);

  const cancelRaf = useCallback(() => {
    leaveDue();
    if (rafRef.current === null) return;
    // Called detached: as `cancelRef.current(…)` its `this` is the ref, and the browser's cancelAnimationFrame throws on that.
    const cancel = cancelRef.current;
    cancel?.(rafRef.current);
    rafRef.current = null;
    scheduleRef.current = null;
  }, [leaveDue]);

  const hasStaleSchedule = useCallback(() => {
    const scheduled = scheduleRef.current;
    if (rafRef.current === null || !scheduled) return false;
    const opts = optsRef.current;
    return scheduled.update !== (opts.phase === 'update') || scheduled.clock !== clockFor(opts, documentOf()).request;
  }, [documentOf, optsRef]);

  const scheduleRaf = useCallback(() => {
    if (rafRef.current !== null || !aliveRef.current) return;
    const { request: clock, cancel } = clockFor(optsRef.current, documentOf());
    const update = optsRef.current.phase === 'update';
    const clockFrame = clockFrameOf(clock);
    const scheduled = { clock, update };
    let handle: number | null = null;
    /** Set once its own animation frame calls it: a clock may do so before returning the handle. */
    let fired = false;
    let calledInline = false;
    /** Whether this schedule is still its loop's: a cancel, or a newer schedule, takes that away. A clock that has not
     *  returned the handle yet has nothing to compare. */
    const owned = (): boolean => handle === null || (scheduleRef.current === scheduled && rafRef.current !== null);
    /** Whether the frame may run now; where it may not, it lets the schedule go, for the loop to hold or move. */
    const ready = (): boolean => {
      const asked = aliveRef.current && pendingRef.current;
      // A target repointed at another window's element since the request runs on that window's clock instead.
      if (asked && isVisible() && !hasStaleSchedule()) return true;
      rafRef.current = null;
      if (asked) suspendRef.current();
      return false;
    };
    /** The frame, from its own animation frame or run early by another loop's (`early`). */
    const fire = (time: number, early: boolean): void => {
      // An update runs once an animation frame, however many loops would run it.
      if (early && update && ranOnRef.current === clock && ranAtRef.current === time) return;
      // A frame run early, or canceled, whose callback a clock still calls, or whose entry another loop's frame
      // still runs from a list it took before the cancel: its loop may have scheduled a new frame since.
      if (!owned()) return;
      if (!early) fired = true;
      leaveDue();
      // Run early, its own frame is dropped; the handle stays held below so requests still coalesce.
      if (early && rafRef.current !== null && !calledInline) cancel?.(rafRef.current);
      if (!ready()) return;
      if (!update) {
        // The updates due run once a frame: one asked for after that belongs to the next, or two paints of one frame
        // would paint different states.
        if (clockFrame.drainedAt !== time) {
          // Still held while updates run, so one asking this loop for a frame joins this one. One may also suspend it.
          runUpdates(clock, time);
          if (!owned() || !ready()) return;
        }
      }
      // Released before the frame runs, so a `request()` issued from inside it
      // schedules the next one instead of being swallowed.
      rafRef.current = null;
      pendingRef.current = false;
      ranAtRef.current = time;
      ranOnRef.current = clock;
      const run = (): void => { frameRef.current(time, handleRef.current!, clock); };
      if (update) runUpdates(clock, time, run);
      else run();
    };
    const fireMarked = (time: number, early: boolean) => runInFrame(clockFrame, time, early, fire);
    const afterUpdates = !update && clockFrame.updating;
    handle = clock((time) => {
      if (afterUpdates && handle === null) {
        calledInline = true;
        return;
      }
      fireMarked(time, false);
    });
    if (fired) return;
    rafRef.current = handle;
    scheduleRef.current = scheduled;
    cancelRef.current = calledInline ? undefined : cancel;
    const set = update ? dueUpdates : afterUpdates ? duePaints : null;
    if (set) {
      const since = update ? clockFrame.runningAt ?? undefined : undefined;
      const entry: DueFrame = { clock, run: (time: number) => fireMarked(time, true), since };
      set.add(entry);
      dueRef.current = { set, entry };
    }
  }, [frameRef, optsRef, handleRef, aliveRef, pendingRef, isVisible, suspendRef, documentOf, leaveDue, hasStaleSchedule]);

  return { scheduleRaf, cancelRaf, hasStaleSchedule };
}

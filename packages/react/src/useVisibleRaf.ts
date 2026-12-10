/**
 * The one place weasel decides whether a frame may run, so that "a loop does no
 * work nobody can see" holds by construction rather than by every loop author
 * remembering. Nothing runs while the document is hidden (the target's, for one
 * portaled into a popout); a loop that names an
 * element also stops while that element is outside the viewport.
 *
 * A request made while suspended is held, not dropped, and re-armed when the
 * surface comes back — so a loop never needs to poll visibility itself.
 */

import { type RefObject, useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useLatest } from './useLatest';
import { clockFor, useScheduledFrame } from './scheduledFrame';
import { documentFor, useRafTarget } from './visibleRafTarget';

/** What a loop names as its element, resolved every time the gate is consulted
 *  so a ref filled in after mount still starts the observer. */
export type VisibleRafTarget = RefObject<Element | null> | (() => Element | null);

/** Options for {@link useVisibleRaf}. */
export interface VisibleRafOptions {
  /** Also gate on this element's intersection with the viewport. Omit it and
   *  the loop is gated on document visibility alone. A suspended loop notices it
   *  naming another element at the next DOM change, `request()`, or render. */
  target?: VisibleRafTarget;
  /**
   * Run frames regardless of visibility. The escape hatch for a loop that is
   * not painting for a viewer — an offscreen recording, an export driving its
   * own frames. It is the wrong fix for a loop that stalls after a tab switch:
   * that is a missing `request()`, and setting this hides it.
   */
  dangerouslyRunWhenHidden?: boolean;
  /** Frame clock. Read live, so a test may inject one after mount. */
  requestFrame?: (cb: FrameRequestCallback) => number;
  /** Cancels a frame `requestFrame` scheduled. Without it, such a frame is left to fire and ignored. */
  cancelFrame?: (handle: number) => void;
  /**
   * Runs once when the loop leaves suspension, before the frame that follows
   * it. Where a loop that measures elapsed time drops the interval it spent
   * suspended — without it, an hour hidden arrives as one hour-long frame.
   */
  onResume?: () => void;
  /** Runs once as the loop goes into suspension, the counterpart of `onResume`: where a loop
   *  whose clock runs between frames stops counting. */
  onSuspend?: () => void;
  /**
   * `'update'` for a loop that produces what others paint — poses, a camera, a
   * simulation step. Its frame runs ahead of every `'paint'` loop's on the same
   * clock in that animation frame, so what it writes is painted the frame it is
   * written rather than the next. Default `'paint'`.
   */
  phase?: 'update' | 'paint';
}

/** The handle {@link useVisibleRaf} returns. Nothing runs until `request()` is called. */
export interface VisibleRaf {
  /** Ask for a frame. Idempotent while one is outstanding, and held rather than
   *  dropped while suspended. Identity is stable for the component's lifetime. */
  request(): void;
  /** Drop the outstanding request, held or scheduled. */
  cancel(): void;
  /** Whether a frame would run right now. */
  isVisible(): boolean;
}

/** Whether a frame may run, given the loop's options and its element's last intersection report. */
const gateOpen = (opts: VisibleRafOptions, intersecting: boolean): boolean =>
  opts.dangerouslyRunWhenHidden === true || (documentFor(opts)?.hidden !== true && intersecting);

/**
 * A `requestAnimationFrame` loop that runs only while someone can see it: never while the document is hidden,
 * and, given a `target`, never while that element is outside the viewport. Nothing runs until `request()`.
 *
 * @param frame Runs on the frame, with the timestamp the clock supplied and the
 *   loop's own handle. A continuous loop calls `loop.request()` from inside it;
 *   a one-shot loop does not.
 */
export function useVisibleRaf(
  frame: (time: number, loop: VisibleRaf) => void,
  options: VisibleRafOptions = {},
): VisibleRaf {
  const frameRef = useLatest(frame);
  const optsRef = useLatest(options);

  const pendingRef = useRef(false);
  const suspendedRef = useRef(false);
  const aliveRef = useRef(true);
  const handleRef = useRef<VisibleRaf | null>(null);
  const syncGateRef = useRef<() => void>(() => {});
  const { intersectingRef, syncObserver, syncRemoval, attach } = useRafTarget(optsRef, syncGateRef);

  const isVisible = useCallback(() => gateOpen(optsRef.current, intersectingRef.current), [intersectingRef, optsRef]);

  const documentOf = useCallback(() => documentFor(optsRef.current), [optsRef]);
  const { scheduleRaf, cancelRaf, scheduledClock } = useScheduledFrame({
    frameRef, optsRef, handleRef, aliveRef, pendingRef, isVisible, suspendRef: syncGateRef, documentOf,
  });

  // A frame outstanding on a replaced clock, or on the window its target has left, moves to the current one.
  const syncClock = useCallback(() => {
    const on = scheduledClock();
    if (on === null || on === clockFor(optsRef.current, documentOf()).request) return;
    cancelRaf();
    if (pendingRef.current && !suspendedRef.current) scheduleRaf();
  }, [cancelRaf, documentOf, optsRef, scheduleRaf, scheduledClock]);

  /** The document whose `visibilitychange` re-reads the gate: the target's, followed as the target moves. */
  const listenedRef = useRef<Document | null>(null);
  const onVisibility = useCallback(() => syncGateRef.current(), []);
  const listenTo = useCallback((doc: Document | null) => {
    if (doc === listenedRef.current) return;
    listenedRef.current?.removeEventListener('visibilitychange', onVisibility);
    listenedRef.current = doc;
    doc?.addEventListener('visibilitychange', onVisibility);
  }, [onVisibility]);

  /** Re-reads the gate after something that could have changed it. Suspending
   *  drops the outstanding frame but keeps the request; resuming hands the
   *  loop its rebase before re-arming. */
  const syncGate = useCallback(() => {
    if (aliveRef.current) listenTo(documentOf());
    syncClock();
    syncObserver();
    if (!isVisible()) {
      if (!suspendedRef.current) {
        suspendedRef.current = true;
        cancelRaf();
        optsRef.current.onSuspend?.();
      }
    } else if (suspendedRef.current) {
      suspendedRef.current = false;
      if (aliveRef.current) {
        optsRef.current.onResume?.();
        if (pendingRef.current) scheduleRaf();
      }
    }
    syncRemoval(aliveRef.current && suspendedRef.current);
  }, [cancelRaf, documentOf, isVisible, listenTo, optsRef, scheduleRaf, syncClock, syncObserver, syncRemoval]);

  const request = useCallback(() => {
    if (!aliveRef.current) return;
    syncObserver();
    pendingRef.current = true;
    // Still suspended though visible: a swapped target cleared the gate, and the resume is owed.
    if (!isVisible() || suspendedRef.current) { syncGate(); return; }
    scheduleRaf();
  }, [isVisible, scheduleRaf, syncGate, syncObserver]);

  const cancel = useCallback(() => { pendingRef.current = false; cancelRaf(); }, [cancelRaf]);

  // Re-armed in setup because the refs survive StrictMode's simulated remount, and
  // a layout effect so the arming precedes the host's own layout effects — a loop
  // driven from one of those would otherwise be declined on the second mount.
  useLayoutEffect(() => {
    aliveRef.current = true;
    syncGateRef.current = syncGate;
    listenTo(documentOf());
    const detach = attach(syncGate);
    return () => {
      aliveRef.current = false;
      listenTo(null);
      detach();
      cancelRaf();
      pendingRef.current = false;
      suspendedRef.current = false;
      syncRemoval(false);
    };
  }, [attach, cancelRaf, documentOf, listenTo, syncGate, syncRemoval]);

  // The escape hatch, a replaced clock, and a re-pointed target change the gate with no event to say so.
  useLayoutEffect(() => { syncGate(); });

  // Stable identity: `requestRedraw` and friends outlive the render that made
  // them, and consumers capture the handle.
  const handle = useMemo(() => ({ request, cancel, isVisible }), [request, cancel, isVisible]);
  // A child's layout effect runs before this hook's and may request a frame its clock runs at once.
  if (handleRef.current === null) handleRef.current = handle;
  useLayoutEffect(() => { handleRef.current = handle; }, [handle]);
  return handle;
}

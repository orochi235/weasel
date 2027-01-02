/**
 * The frame loop behind `<Canvas>`: a dirty flag, one frame in flight at a
 * time, and a subscriber set notified after a paint lands. When frames may run
 * at all is `useVisibleRaf`'s question, not this hook's — a redraw requested
 * while nothing can see the surface is held there and re-armed on resume.
 *
 * @internal Not consumer surface. Canvas exposes `requestRedraw` and
 *   `subscribeFrame` on its ref handle; this is how they are implemented.
 */

import { useCallback, useInsertionEffect, useLayoutEffect, useRef } from 'react';
import { useLatest, useVisibleRaf, type VisibleRafTarget } from '@weasel-js/react';
import { createEmitter, type Emitter } from '@weasel-js/registry';

export interface FrameLoop {
  /** Mark the surface dirty and schedule a frame. Identity is stable for the
   *  lifetime of the component — consumers capture it. */
  requestRedraw(): void;
  /** `requestRedraw`, but painting in the caller's stack, as `syncPaint` does, whether or not it is set. Returns
   *  whether pixels landed there; when they did not, a frame is scheduled to retry. */
  paintNow(): boolean;
  /** Another frame of the same content: what a paint still settling (tiles baking or fading, a snapped view
   *  catching up) asks for. It schedules a frame as `requestRedraw` does but leaves {@link FrameLoop.contentPending}
   *  alone. */
  repaint(): void;
  /** Whether a redraw was asked for, other than by {@link FrameLoop.repaint}, since the last paint began: what the
   *  surface last painted may not be what it would paint now. */
  contentPending(): boolean;
  /** Run `fn` after every landed paint, with the frame's time. Returns an
   *  unsubscribe. */
  subscribeFrame(fn: (time: number) => void): () => void;
  /** Run `fn` before each paint attempt, with the frame's time.
   *  A landed frame sends that same time to `subscribeFrame`. An attempt that throws
   *  or lands no pixels sends no after-paint notification. Advance state by time.
   *  Returns an unsubscribe. */
  subscribeBeforePaint(fn: (time: number) => void): () => void;
  /** Run `fn` when the loop leaves suspension, before the frame that follows.
   *  Returns an unsubscribe. */
  subscribeResume(fn: () => void): () => void;
}

export interface FrameLoopOptions {
  /** Paint in the caller's own stack — the commit or event that asked for the
   *  redraw — instead of on the next animation frame. Read live, so toggling
   *  it takes effect from the next `requestRedraw` on. */
  syncPaint?: boolean;
  /** The surface being painted. Given one, the loop also stops while that
   *  element sits outside the viewport, not only while the tab is hidden. */
  target?: VisibleRafTarget;
}

/**
 * @param paint Runs on the frame; returns whether pixels landed. A `false`
 *   leaves the surface dirty and notifies nobody, so the next request retries.
 */
export function useFrameLoop(paint: () => boolean, options: FrameLoopOptions = {}): FrameLoop {
  const dirtyRef = useRef(true);
  /** Set by every request but `repaint`, cleared as a paint begins. */
  const contentRef = useRef(true);
  const aliveRef = useRef(true);
  const paintingRef = useRef(false);
  const paintRef = useLatest(paint);
  const syncRef = useLatest(options.syncPaint ?? false);
  const subsRef = useRef<Emitter<[number]>>(createEmitter());
  const beforeRef = useRef<Emitter<[number]>>(createEmitter());
  const resumeRef = useRef<Emitter>(createEmitter());
  /** The last time handed to subscribers. A sync paint reads the clock at the
   *  call and a rAF frame carries its frame's start, so within one animation
   *  frame the second can be the earlier of the two. */
  const lastTimeRef = useRef(-Infinity);

  /** Set while recovering from a paint that threw, so one bad frame is retried
   *  and a permanently throwing one still doesn't spin at frame rate. */
  const retriedRef = useRef(false);
  /** `frame.request`, which doesn't exist until after `runPaint` is built. */
  const rearmRef = useRef<(() => void) | null>(null);

  const runPaint = useCallback((at: number): boolean => {
    const time = Math.max(at, lastTimeRef.current);
    lastTimeRef.current = time;
    dirtyRef.current = false;
    let content = contentRef.current;
    paintingRef.current = true;
    try {
      beforeRef.current.emit(time);
      content = contentRef.current;
      contentRef.current = false;
      const landed = paintRef.current();
      // Any paint that returns ends the recovery, so a later throw gets its own retry.
      retriedRef.current = false;
      if (!landed) {
        dirtyRef.current = true;
        contentRef.current ||= content;
        return false;
      }
      // Notified inside the guard: a subscriber calling `requestRedraw` under
      // `syncPaint` would otherwise re-enter this synchronously, without bound.
      subsRef.current.emit(time);
      return true;
    } catch (err) {
      // A throw skips the `!landed` branch above, so without this the surface
      // is left clean but unpainted — the pixels on screen are whatever the
      // last landed frame left, and nothing repaints until something
      // unrelated happens to request a redraw. That is how a single
      // malformed node blanked a whole document until the pointer moved.
      dirtyRef.current = true;
      contentRef.current ||= content;
      if (!retriedRef.current) {
        retriedRef.current = true;
        rearmRef.current?.();
      }
      throw err;
    } finally {
      paintingRef.current = false;
    }
  }, [paintRef]);

  const frame = useVisibleRaf(
    useCallback((time: number) => {
      if (!aliveRef.current || !dirtyRef.current) return;
      runPaint(time);
    }, [runPaint]),
    {
      target: options.target,
      onResume: useCallback(() => { resumeRef.current.emit(); }, []),
    },
  );
  useInsertionEffect(() => {
    rearmRef.current = () => { frame.request(); };
  });

  const redraw = useCallback((inPlace: boolean, content = true): boolean => {
    dirtyRef.current = true;
    if (content) contentRef.current = true;
    // The gate suppresses the sync path too: a background tab still commits
    // React updates, and that is the one paint browser throttling does not stop.
    // A request made from inside a draw or a frame subscriber would recurse
    // forever if it painted here, so re-entrant ones fall through to a frame.
    if (inPlace && aliveRef.current && !paintingRef.current && frame.isVisible() && runPaint(performance.now())) {
      return true;
    }
    frame.request();
    return false;
  }, [frame, runPaint]);
  const requestRedraw = useCallback(() => { redraw(syncRef.current); }, [redraw, syncRef]);
  const paintNow = useCallback(() => redraw(true), [redraw]);
  const repaint = useCallback(() => { redraw(false, false); }, [redraw]);
  const contentPending = useCallback(() => contentRef.current, []);

  const subscribeFrame = useCallback((fn: (time: number) => void) => subsRef.current.subscribe(fn), []);
  const subscribeBeforePaint = useCallback((fn: (time: number) => void) => beforeRef.current.subscribe(fn), []);
  const subscribeResume = useCallback((fn: () => void) => resumeRef.current.subscribe(fn), []);

  // `requestRedraw` outlives the component: `@weasel-js/hud` calls it from a
  // `.then()`, and `viewRegistry.attachSurface` hands it to the consumer.
  // Re-armed in setup because refs survive StrictMode's simulated remount, and
  // a layout effect so the arming precedes Canvas's own layout effects — the
  // sync-paint path runs in one of those.
  useLayoutEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      subsRef.current = createEmitter();
      beforeRef.current = createEmitter();
      resumeRef.current = createEmitter();
    };
  }, []);

  return { requestRedraw, paintNow, repaint, contentPending, subscribeFrame, subscribeBeforePaint, subscribeResume };
}

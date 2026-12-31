import type { InvocationCtx, OngoingHandle, Point2 } from '../../actions/invoker';
import { isEmptyOngoingHandle } from './inFlightGestures';

/**
 * The handle for a drag whose action starts only once the pointer has traveled `thresholdPx` client
 * pixels from `from`, the press's client point (`InvocationCtx.screen`), however the surface is scaled; a drag
 * with no client point to measure starts at its first move. Until then it holds the gesture and answers nothing else; past it, `start`
 * runs and every read goes to the handle it returns, beginning with the move that crossed. A `start`
 * that declines, with an empty handle, passes the drag on, as it would have fallen through at the
 * press. A release ends a gesture that never started: one past the threshold is handed to it as a move first, by whoever
 * asked `crossedBy`, which says whether a move to a client point would call `start`. A `start` that throws is
 * handed to `threw` with the context of the move that called it; `threw` ends the drag, and `start` is never called again; so
 * is a throw from the started handle's `subscribe`. A `start` that ends the drag itself (a `cancelAll` or a release from
 * inside it) has the handle it returns ended at once, for the same reason, and one ended while its subscription is set up hears no move after. `started` says
 * whether `start` has returned a handle that engages.
 */
export function deferredStart(
  start: () => OngoingHandle, thresholdPx: number, threw: (err: unknown, on: 'start' | 'subscribe', ctx: InvocationCtx) => void,
  from: Point2 | undefined,
): { handle: OngoingHandle; started: () => boolean; crossedBy: (at: Point2 | undefined) => boolean } {
  let inner: OngoingHandle | null = null;
  let failed = false;
  let starting = false;
  let ended: { ctx: InvocationCtx; reason: 'commit' | 'cancel' } | null = null;
  // Asked again after `start` and `subscribe`, either of which may end the drag.
  const end = (): typeof ended => ended;
  const traveled = (at: Point2 | undefined): number | undefined =>
    (from && at ? Math.hypot(at.x - from.x, at.y - from.y) : undefined);
  // A drag with no client point to measure (a programmatic one) cannot be held, and starts at its first move.
  const shortOf = (ctx: InvocationCtx): boolean => (traveled(ctx.screen) ?? thresholdPx) < thresholdPx;
  // One per subscription, so a listener subscribed twice is let go by each unsubscribe in turn.
  const subscriptions = new Set<{ changed: () => void; off?: (() => void) | undefined }>();
  // A listener the subscription tells at once may unsubscribe there, before its unsubscribe is recorded.
  const hear = (handle: OngoingHandle): void => {
    for (const sub of [...subscriptions]) {
      if (!subscriptions.has(sub)) continue;
      const off = handle.subscribe?.(sub.changed);
      if (subscriptions.has(sub)) sub.off = off;
      else off?.();
    }
  };
  /** Run `start`, handing a throw to `threw`: the handle it returned, or `null` when it threw. A move or release that
   *  `start` dispatches itself finds it starting, and starts nothing again. */
  const begin = (ctx: InvocationCtx): OngoingHandle | null => {
    starting = true;
    let thrown: { err: unknown } | null = null;
    try {
      inner = start();
    } catch (err) {
      thrown = { err };
    } finally {
      starting = false;
    }
    if (thrown) {
      failed = true;
      threw(thrown.err, 'start', ctx);
    }
    return inner;
  };
  let queued: InvocationCtx[] | undefined;
  const firstMove = (started: OngoingHandle, ctx: InvocationCtx): void | 'pass' => {
    const pending = [ctx];
    queued = pending;
    try {
      try {
        hear(started);
      } catch (err) {
        threw(err, 'subscribe', ctx);
        return;
      }
      for (const move of pending) {
        if (end()) return;
        if (started.onMove?.(move) === 'pass') return 'pass';
      }
    } finally {
      queued = undefined;
    }
  };
  const onMove = (ctx: InvocationCtx): void | 'pass' => {
    if (end()) return;
    if (queued) {
      queued.push(ctx);
      return;
    }
    if (inner) return inner.onMove?.(ctx);
    if (failed || starting || shortOf(ctx)) return;
    const started = begin(ctx);
    if (!started) return;
    if (isEmptyOngoingHandle(started)) return 'pass';
    const early = end();
    if (early) {
      started.onEnd?.(early.ctx, early.reason);
      return;
    }
    return firstMove(started, ctx);
  };
  const onEnd = (ctx: InvocationCtx, reason: 'commit' | 'cancel'): void => {
    ended = { ctx, reason };
    inner?.onEnd?.(ctx, reason);
  };
  // Heard from the press on, so a dispatcher subscribing then hears the handle `start` returns later.
  const subscribe = (changed: () => void): (() => void) => {
    const sub = { changed, off: inner?.subscribe?.(changed) };
    subscriptions.add(sub);
    return () => {
      if (subscriptions.delete(sub)) sub.off?.();
    };
  };
  // A proxy rather than a copy of each field: an absent method and one answering null mean
  // different things to the canvas (`previewPose`), so each must be absent until the action starts.
  const read = (key: PropertyKey): unknown => {
    if (key === 'onMove') return onMove;
    if (key === 'onEnd') return onEnd;
    if (key === 'subscribe') return subscribe;
    if (!inner) return undefined;
    const value: unknown = Reflect.get(inner, key);
    return typeof value === 'function' ? value.bind(inner) : value;
  };
  const handle = new Proxy({} as OngoingHandle, {
    get: (_target, key) => read(key),
    has: (_target, key) => read(key) !== undefined,
  });
  return {
    handle,
    started: () => inner !== null && !isEmptyOngoingHandle(inner),
    crossedBy: (at) => !inner && !failed && !starting && (traveled(at) ?? 0) >= thresholdPx,
  };
}

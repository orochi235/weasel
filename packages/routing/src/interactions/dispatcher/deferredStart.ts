import type { InvocationCtx, OngoingHandle, Point2 } from '../actions/invoker';
import { isEmptyOngoingHandle } from './inFlightGestures';

/**
 * The handle for a drag whose action starts only once the pointer has traveled `thresholdPx` client
 * pixels from `from`, the press's client point (`InvocationCtx.screen`), however the surface is scaled; a drag
 * with no client point to measure starts at its first move. Until then it holds the gesture and answers nothing else; past it, `start`
 * runs and every read goes to the handle it returns, beginning with the move that crossed. A `start`
 * that declines, with an empty handle, passes the drag on, as it would have fallen through at the
 * press. A release short of the threshold ends a gesture that never started; one past it starts the action,
 * which hears the release as a move and then its end. A `start` that throws is
 * handed to `threw`, which ends the drag, and is never called again. A `start` that ends the drag
 * itself (a `cancelAll` from inside it) has the handle it returns canceled at once. `started` says
 * whether `start` has returned a handle that engages.
 */
export function deferredStart(
  start: () => OngoingHandle, thresholdPx: number, threw: (err: unknown) => void, from: Point2 | undefined,
): { handle: OngoingHandle; started: () => boolean } {
  let inner: OngoingHandle | null = null;
  let failed = false;
  let ended: InvocationCtx | null = null;
  const at = (ctx: InvocationCtx): number | undefined =>
    (from && ctx.screen ? Math.hypot(ctx.screen.x - from.x, ctx.screen.y - from.y) : undefined);
  // A drag with no client point to measure (a programmatic one) cannot be held, and starts at its first move.
  const shortOf = (ctx: InvocationCtx): boolean => (at(ctx) ?? thresholdPx) < thresholdPx;
  const listeners = new Map<() => void, (() => void) | undefined>();
  // A listener the subscription tells at once may unsubscribe there, before its unsubscribe is recorded.
  const hear = (handle: OngoingHandle): void => {
    for (const changed of [...listeners.keys()]) {
      const off = handle.subscribe?.(changed);
      if (listeners.has(changed)) listeners.set(changed, off);
      else off?.();
    }
  };
  /** Run `start`, handing a throw to `threw`: the handle it returned, or `null` when it threw. */
  const begin = (): OngoingHandle | null => {
    try {
      inner = start();
    } catch (err) {
      failed = true;
      threw(err);
    }
    return inner;
  };
  const onMove = (ctx: InvocationCtx): void | 'pass' => {
    if (!inner) {
      if (failed || shortOf(ctx)) return;
      const started = begin();
      if (!started) return;
      if (isEmptyOngoingHandle(started)) return 'pass';
      if (ended) {
        started.onEnd?.(ended, 'cancel');
        return;
      }
      hear(started);
    }
    return inner?.onMove?.(ctx);
  };
  // A release that first crosses the threshold starts the action too; one that declines simply ends, since a release
  // cannot be passed on.
  const onEnd = (ctx: InvocationCtx, reason: 'commit' | 'cancel'): void => {
    ended = ctx;
    if (!inner && !failed && reason === 'commit' && (at(ctx) ?? 0) >= thresholdPx) {
      const started = begin();
      if (!started || isEmptyOngoingHandle(started)) return;
      started.onMove?.(ctx);
    }
    inner?.onEnd?.(ctx, reason);
  };
  // Heard from the press on, so a dispatcher subscribing then hears the handle `start` returns later.
  const subscribe = (changed: () => void): (() => void) => {
    listeners.set(changed, inner?.subscribe?.(changed));
    return () => {
      listeners.get(changed)?.();
      listeners.delete(changed);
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
  return { handle, started: () => inner !== null && !isEmptyOngoingHandle(inner) };
}

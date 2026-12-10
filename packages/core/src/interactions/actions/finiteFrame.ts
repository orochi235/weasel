import type { InvocationCtx } from '@weasel-js/routing';

/** Whether every number in `v`, however deep in its arrays, maps, and objects, is finite. */
export function finiteThroughout(v: unknown): boolean {
  const seen = new WeakSet<object>();
  const visit = (value: unknown): boolean => {
    if (typeof value === 'number') return Number.isFinite(value);
    if (value === null || typeof value !== 'object' || seen.has(value)) return true;
    seen.add(value);
    if (ArrayBuffer.isView(value)) return Array.prototype.every.call(value, visit);
    if (value instanceof Map || value instanceof Set) return [...value.values()].every(visit);
    return Object.values(value).every(visit);
  };
  return visit(v);
}

/**
 * A drag's next frame, built by `next` from the move `ctx`, or `prev` when the pointer is no finite number or what
 * the frame `shows` is no longer finite (a move carrying a pose past the double range): such a move lands nowhere,
 * and the drag goes on from the last frame that did.
 */
export function finiteFrame<F>(
  prev: F,
  ctx: Pick<InvocationCtx, 'world' | 'drag'>,
  next: () => F,
  shows: (frame: F) => unknown,
): F {
  if (!finiteThroughout(ctx.world) || !finiteThroughout(ctx.drag?.current)) return prev;
  const frame = next();
  return finiteThroughout(shows(frame)) ? frame : prev;
}

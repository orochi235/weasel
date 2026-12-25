import type { Ref } from 'react';

/**
 * Write `value` into a ref a caller passed in, whichever shape it has: call a
 * callback ref, set an object ref's `current`, ignore `null` or `undefined`.
 *
 * For a component that keeps the element (or handle) for itself and also
 * forwards it to a ref prop — call this from the component's own callback ref.
 */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

/**
 * Write `value` into a ref a caller passed in, as {@link assignRef} does, and return what takes it out again: the
 * cleanup a callback ref returned, else writing `null`. A component's own callback ref returns it, so React 19 detaches
 * the caller's ref through its cleanup rather than calling it with `null`.
 */
export function attachRef<T>(ref: Ref<T> | undefined, value: T): () => void {
  if (typeof ref === 'function') {
    const release: unknown = ref(value);
    return typeof release === 'function' ? release as () => void : () => { ref(null); };
  }
  if (ref) (ref as { current: T | null }).current = value;
  return () => { if (ref) (ref as { current: T | null }).current = null; };
}

/**
 * The body of a component's own callback ref that forwards what it receives to `ref`; return its result from that
 * callback ref. Given an element, it attaches `ref` as {@link attachRef} does and returns the cleanup React 19 runs to
 * detach, which calls `release` (undoing whatever the component kept) and then detaches `ref`. Given `null`, which
 * React 18 passes in place of running a cleanup, it does the same in the same order, `release` and then writing `null`
 * into `ref`, and returns nothing. So `release` may run twice for one element where a caller passes `null` itself as
 * well; make it idempotent.
 */
export function relayRef<T>(ref: Ref<T> | undefined, value: T | null, release?: () => void): (() => void) | undefined {
  if (value === null) {
    release?.();
    assignRef(ref, null);
    return undefined;
  }
  const detach = attachRef(ref, value);
  return () => {
    release?.();
    detach();
  };
}

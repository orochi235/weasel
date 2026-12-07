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

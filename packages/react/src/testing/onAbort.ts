/**
 * Runs `heard` once `signal` aborts, until the returned undo. It listens on a signal of its own that depends on the
 * caller's, so a listener that stops the caller's `abort` event cannot keep it from hearing: the platform takes a
 * listener added with `signal` off either way.
 */
export function onAbort(signal: AbortSignal, heard: () => void): () => void {
  // Through the signal's own constructor: it can come from another realm than this module's `AbortSignal`.
  const own = (signal.constructor as typeof AbortSignal).any([signal]);
  own.addEventListener('abort', heard, { once: true });
  return () => own.removeEventListener('abort', heard);
}

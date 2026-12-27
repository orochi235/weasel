import { createEmitter } from '@weasel-js/registry';

let ready = createEmitter();

/** Tell every {@link subscribeImageReady} listener that an image has something new to show, or has failed. */
export function notifyImageReady(): void {
  ready.emit();
}

/** Subscribe to load-resolution events (fires after any `src` resolves or
 *  errors, and after an image element registered as a texture and drawn loads
 *  again). Returns an unsubscribe. */
export function subscribeImageReady(cb: () => void): () => void {
  return ready.subscribe(cb);
}

/** Test helper. Do not call from product code. */
export function _resetImageReadyForTests(): void {
  ready = createEmitter();
}

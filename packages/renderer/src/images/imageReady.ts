import { createEmitter } from '@weasel-js/registry';

let ready = createEmitter();
const beforeReady = createEmitter();

/** Update internal image consumers before notifying public subscribers. */
export const subscribeBeforeImageReady = beforeReady.subscribe;

/** Tell every {@link subscribeImageReady} listener that an image has something new to show, or has failed. */
export function notifyImageReady(): void {
  beforeReady.emit();
  ready.emit();
}

/** Subscribe to image changes after a source resolves, fails, or is released,
 *  or an image element registered as a texture loads again. Returns an unsubscribe. */
export function subscribeImageReady(cb: () => void): () => void {
  return ready.subscribe(cb);
}

/** Test helper. Do not call from product code. */
export function _resetImageReadyForTests(): void {
  ready = createEmitter();
}

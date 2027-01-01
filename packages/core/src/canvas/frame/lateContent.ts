import { subscribeGlyphReady } from '@weasel-js/font';
import { paintDrawKindRegistry, subscribeImageReady, subscribeTileReady } from '@weasel-js/renderer';
import { paintKindRegistry } from '@weasel-js/paint-kinds';
import { subscribeNodeShapes } from '../shapeTrait/NodeShape';

/**
 * Run `fn` whenever something a paint could not draw becomes drawable: an image
 * finishes decoding, a refused pattern tile rasterizes, a deferred glyph bake or font load lands, a paint kind
 * or its draw half registers late or is overridden, or the node shape set changes. Each of these drew nothing (or
 * a placeholder, or the old painter) on the frame that asked for it and says
 * nothing further unless something is listening. Returns an unsubscribe.
 */
export function subscribeLateContent(fn: () => void): () => void {
  const offs = [
    subscribeImageReady(fn), subscribeTileReady(fn), subscribeGlyphReady(fn), paintKindRegistry.subscribe(fn),
    paintDrawKindRegistry.subscribe(fn), subscribeNodeShapes(fn),
  ];
  return () => { for (const off of offs) off(); };
}

let landed = 0;
let watching = false;

/** A number that moves each time late content lands after this is first called: for pixels kept across
 *  frames, which hold whatever could be drawn when they were made. */
export function lateContentGeneration(): number {
  if (!watching) {
    watching = true;
    subscribeLateContent(() => { landed++; });
  }
  return landed;
}

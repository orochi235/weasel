import { replayedInputSurface } from '@weasel-js/gestures';
import { cancelPointerSessionsWithin } from '../pointerSession/pointerSession';

const resets = new WeakMap<Element, Set<() => void>>();
const held = new WeakMap<Element, object>();

export function registerSurfaceReset(surface: Element, reset: () => void): () => void {
  let listeners = resets.get(surface);
  if (!listeners) {
    listeners = new Set();
    resets.set(surface, listeners);
  }
  const own = () => reset();
  listeners.add(own);
  return () => { listeners.delete(own); };
}

export function acceptsSurfaceInput(surface: Element | null, event: Event): boolean {
  const replay = replayedInputSurface(event);
  return replay ? replay === surface : !surface || !held.has(surface);
}

/** End this surface's live input and isolate its dispatcher for one playback. Release in a finally block. */
export function beginSurfaceReplay(surface: Element): () => void {
  if (held.has(surface)) throw new Error('This surface is already playing a recording.');
  const own = {};
  held.set(surface, own);
  const release = () => {
    if (held.get(surface) === own) held.delete(surface);
  };
  try {
    for (const reset of resets.get(surface) ?? []) reset();
    cancelPointerSessionsWithin(surface);
    return release;
  } catch (error) {
    release();
    throw error;
  }
}

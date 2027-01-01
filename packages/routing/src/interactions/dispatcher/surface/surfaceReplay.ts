import { replayedInputSurface } from '@weasel-js/gestures';
import { createEmitter, createPart } from '@weasel-js/registry';
import { cancelPointerSessionsWithin } from '../../pointerSession/pointerSession';
import { surfaceTextEditor } from './surfaceText';

const resetsOf = createPart((_surface: Element) => createEmitter());
const held = new WeakMap<Element, object>();

export function registerSurfaceReset(surface: Element, reset: () => void): () => void {
  return resetsOf(surface).subscribe(reset);
}

export function acceptsSurfaceInput(surface: Element | null, event: Event): boolean {
  const replay = replayedInputSurface(event);
  return replay ? replay === surface : !surface || !held.has(surface);
}

/** End this surface's live input, committing a text edit open over it, and isolate its dispatcher for one playback.
 *  Release in a finally block. */
export function beginSurfaceReplay(surface: Element): () => void {
  if (held.has(surface)) throw new Error('This surface is already playing a recording.');
  const own = {};
  held.set(surface, own);
  const release = () => {
    if (held.get(surface) === own) held.delete(surface);
  };
  try {
    resetsOf(surface).emit();
    cancelPointerSessionsWithin(surface);
    surfaceTextEditor(surface)?.end('commit');
    return release;
  } catch (error) {
    release();
    throw error;
  }
}

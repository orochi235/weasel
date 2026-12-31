/**
 * The outline registry as DOM text sees it: where a face's CSS source is, and what it hears, a face's bytes arriving
 * and a registration going. One listener each, in-package only; `domFace.ts` holds both.
 */
import type { OutlineFaceInfo } from './outlineRegistry';

/**
 * Where DOM text gets one face, from `outlineCssSource`. `registration`
 * is the same object until the face is registered again.
 */
export type OutlineCssSource =
  /** The registration's `cssSrc`, which names what the bytes cannot. */
  | { registration: OutlineFaceInfo; src: string }
  /** A URL source, as `url(…)`: interchangeable with its bytes. */
  | { registration: OutlineFaceInfo; url: string }
  | { registration: OutlineFaceInfo; bytes: () => Promise<ArrayBuffer> };

/** `registration` is the one `outlineCssSource` names. */
type BytesListener = (registration: OutlineFaceInfo, bytes: ArrayBuffer) => void;
type RemovedListener = (registration: OutlineFaceInfo) => void;

let bytesListener: BytesListener | null = null;
let removedListener: RemovedListener | null = null;

/**
 * Hear about a face's bytes the moment they are in hand — handed to
 * `registerFontOutlines` directly, or read because the canvas asked for the
 * face. Never earlier: a URL or thunk registration fetches nothing until then.
 */
export function onOutlineBytes(listener: BytesListener): void {
  bytesListener = listener;
}

/**
 * Hear about a registration that can no longer serve its face: unregistered, released, replaced by another for the
 * same variant, or failed to load.
 */
export function onOutlineRemoved(listener: RemovedListener): void {
  removedListener = listener;
}

/** Tell the listener `registration`'s bytes are in hand; the registry has checked it is still the current one. */
export function emitOutlineBytes(registration: OutlineFaceInfo, bytes: ArrayBuffer): void {
  try {
    bytesListener?.(registration, bytes);
  } catch {
    // DOM text falling behind must not cost the canvas its outlines.
  }
}

export function emitOutlineRemoved(registration: OutlineFaceInfo): void {
  try {
    removedListener?.(registration);
  } catch {
    // DOM text falling behind must not cost the canvas its outlines.
  }
}

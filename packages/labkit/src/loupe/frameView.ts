import { contentOf } from './elementMap';
import type { LoupePoint } from './lens/lensTypes';
import { type Affine, applyAffine, frameMapTo, invertAffine } from './placement';

/** A frame's document as a point outside the frame meets it. */
export interface FrameView {
  /** The point in the document's client px. */
  at: LoupePoint;
  /** From the frame document to outer client px. */
  map: Affine;
  /** The viewport the document is laid out in. */
  width: number;
  height: number;
}

/** Where `client`, a client point of `outer`, lies in the document `frame` shows, through every frame between the two,
 *  whether or not it is inside their viewports. Null where the point has no place there. */
export function frameViewAt(
  frame: HTMLIFrameElement,
  client: LoupePoint,
  outer: Document,
): FrameView | null {
  const map = frameMapTo(frame, outer);
  const inverse = map && invertAffine(map);
  if (!map || !inverse) return null;
  const { width, height } = contentOf(frame);
  return { at: applyAffine(inverse, client), map, width, height };
}

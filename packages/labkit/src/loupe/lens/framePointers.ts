import { watchOpenTree } from '../watchOpenTree';
import { isFrame, outOfFrame } from './intoFrames';
import type { LoupePoint } from './lensTypes';

const CAPTURE = { capture: true, passive: true } as const;

/** A same-origin frame's document, or null for a cross-origin one or one not loaded. */
function documentOf(frame: HTMLIFrameElement): Document | null {
  try {
    return frame.contentDocument;
  } catch {
    return null;
  }
}

/** Reports `frame`'s document's pointer moves, and those in frames inside it, mapped out to the client px of the
 *  document holding `frame`, following the frame onto each document it loads. Returns the detach. */
function trackFrame(frame: HTMLIFrameElement, record: (p: LoupePoint) => void): () => void {
  const out = (p: LoupePoint) => {
    const at = outOfFrame(frame, p.x, p.y);
    if (at) record(at);
  };
  const attach = (): (() => void) => {
    const doc = documentOf(frame);
    if (!doc) return () => {};
    const move = (e: PointerEvent) => out({ x: e.clientX, y: e.clientY });
    doc.addEventListener('pointermove', move, CAPTURE);
    const offNested = trackFramePointers(doc, out);
    return () => {
      doc.removeEventListener('pointermove', move, CAPTURE);
      offNested();
    };
  };
  let off = attach();
  const reload = () => {
    off();
    off = attach();
  };
  frame.addEventListener('load', reload);
  return () => {
    off();
    frame.removeEventListener('load', reload);
  };
}

/**
 * Reports pointer moves inside the same-origin frames in `root`, which never reach `root`'s own listeners, in
 * `root`'s document's client px, even if the pointer was already inside a frame when tracking began.
 * Returns the detach.
 */
export function trackFramePointers(
  root: HTMLElement | Document,
  record: (p: LoupePoint) => void,
): () => void {
  return watchOpenTree(root, (el) => (isFrame(el) ? trackFrame(el, record) : undefined));
}

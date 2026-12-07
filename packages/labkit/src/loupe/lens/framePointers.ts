import { isElement } from '@weasel-js/gestures';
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
 * `root`'s document's client px: from when the pointer enters a frame until it moves over anything else in `root`.
 * Returns the detach.
 */
export function trackFramePointers(
  root: HTMLElement | Document,
  record: (p: LoupePoint) => void,
): () => void {
  let leave: (() => void) | null = null;
  const over = (e: Event) => {
    leave?.();
    leave = null;
    const target = e.target;
    if (isElement(target) && isFrame(target)) leave = trackFrame(target, record);
  };
  root.addEventListener('pointerover', over, CAPTURE);
  return () => {
    leave?.();
    leave = null;
    root.removeEventListener('pointerover', over, CAPTURE);
  };
}

import { watchOpenTree } from '../watchOpenTree';
import { isFrame, outOfFrame } from './intoFrames';
import type { LoupePoint } from './lensTypes';

type Schedule = (run: () => void) => void;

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
function trackFrame(
  frame: HTMLIFrameElement,
  record: (p: LoupePoint) => void,
  schedule?: Schedule,
): () => void {
  let current: Document | null = null;
  let off: (() => void) | undefined;
  let pending = false;
  const out = (p: LoupePoint) => {
    const at = outOfFrame(frame, p.x, p.y);
    if (at) record(at);
  };
  const check = () => {
    if (!pending) return;
    const doc = documentOf(frame);
    if (doc && doc !== current) {
      pending = false;
      attach(doc);
    } else schedule?.(check);
  };
  const waitForDocument = () => {
    if (!schedule || pending) return;
    pending = true;
    schedule(check);
  };
  const stopWaiting = () => {
    pending = false;
  };
  const attach = (doc: Document | null) => {
    if (doc === current) return;
    off?.();
    current = doc;
    off = undefined;
    if (!doc) return;
    const view = doc.defaultView;
    const move = (e: PointerEvent) => out({ x: e.clientX, y: e.clientY });
    doc.addEventListener('pointermove', move, CAPTURE);
    view?.addEventListener('pagehide', waitForDocument);
    view?.addEventListener('pageshow', stopWaiting);
    const offNested = trackFramePointers(doc, out, schedule);
    off = () => {
      doc.removeEventListener('pointermove', move, CAPTURE);
      offNested();
      // `view` follows the frame's navigations, and throws on any use once the frame shows another origin.
      if (!documentOf(frame)) return;
      view?.removeEventListener('pagehide', waitForDocument);
      view?.removeEventListener('pageshow', stopWaiting);
    };
  };
  const reload = () => {
    pending = false;
    attach(documentOf(frame));
  };
  const first = documentOf(frame);
  attach(first);
  if (
    first?.URL === 'about:blank' &&
    ((frame.getAttribute('src') && frame.src !== 'about:blank') || frame.hasAttribute('srcdoc'))
  )
    waitForDocument();
  frame.addEventListener('load', reload);
  return () => {
    pending = false;
    off?.();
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
  schedule?: Schedule,
): () => void {
  return watchOpenTree(root, (el) => (isFrame(el) ? trackFrame(el, record, schedule) : undefined));
}

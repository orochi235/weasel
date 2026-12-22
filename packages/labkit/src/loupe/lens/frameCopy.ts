import { intoFrames, isFrame } from './intoFrames';
import type { LoupePoint } from './lensTypes';

/** A frame's document that a lens copies whole, because its reticle lies inside the frame. */
export interface FramedRoot {
  /** The frame document's root element. */
  root: HTMLElement;
  hit: Element;
  /** The frame showing that document, in the document holding the lens. */
  frame: HTMLIFrameElement;
  /** The reticle in the frame document's client px. */
  at: LoupePoint;
  /** Outer client px per client px of the frame's document. */
  scale: { x: number; y: number };
}

/** The document of the frame `el` at `client`, as a browser's own hit test would follow the point into it through
 *  frames and open shadow trees, or null where the point does not reach a document inside `el`. */
export function framedRootAt(el: Element, client: LoupePoint): FramedRoot | null {
  const p = intoFrames(el, client.x, client.y);
  const doc = p.el.ownerDocument;
  const frame = doc.defaultView?.frameElement;
  if (doc === el.ownerDocument || !frame || !isFrame(frame)) return null;
  return { root: doc.documentElement, hit: p.el, frame, at: { x: p.x, y: p.y }, scale: p.scale };
}

/** Takes out of a copy what would load or play a second time: a frame's, object's or embed's page, and autoplay. */
export function stillLoads(copy: Element): void {
  // The copy itself included: a root selector can match a frame.
  const all = (selector: string) => [
    ...(copy.matches(selector) ? [copy] : []),
    ...copy.querySelectorAll(selector),
  ];
  for (const frame of all('iframe, frame, embed')) {
    frame.removeAttribute('src');
    frame.removeAttribute('srcdoc');
  }
  for (const object of all('object')) object.removeAttribute('data');
  for (const media of all('[autoplay]')) media.removeAttribute('autoplay');
}

/** A script type no browser runs. */
const INERT_SCRIPT = 'text/x-lk-lens-copy';

/** The class of the frame a lens shows a copy of a frame's document in. */
export const COPY_FRAME_CLASS = 'lk-lens-copy__frame';

/**
 * Puts a copy of `root`, a frame's whole document, in `box`, inside a frame of the box's own that runs no script, so
 * the document's own stylesheets apply to it as they do in its frame and to nothing else. Returns the copy, or null
 * where the box's frame has no document to hold it.
 */
export function copyFrameDocument(box: HTMLElement, root: HTMLElement): HTMLElement | null {
  let view = box.firstElementChild;
  if (view?.className !== COPY_FRAME_CLASS || !isFrame(view)) {
    view = box.ownerDocument.createElement('iframe');
    view.className = COPY_FRAME_CLASS;
    view.setAttribute('sandbox', 'allow-same-origin');
    box.replaceChildren(view);
  }
  const doc = (view as HTMLIFrameElement).contentDocument;
  if (!doc) return null;
  // A document's mode comes from its doctype as it is parsed, so the copy's is reparsed to the source's.
  const standards = root.ownerDocument.compatMode === 'CSS1Compat';
  if ((doc.compatMode === 'CSS1Compat') !== standards) {
    doc.open();
    doc.write(standards ? '<!DOCTYPE html>' : '');
    doc.close();
  }
  const copy = doc.importNode(root, true);
  stillLoads(copy);
  // The copy keeps the source's elements in the source's order, which the lens's scroll and control state mirroring
  // pairs them by: a script is made inert where it stands, and a base it lacks goes after everything else.
  for (const script of copy.querySelectorAll('script')) script.setAttribute('type', INERT_SCRIPT);
  // The copy's own document has another URL, so a relative base would resolve against it: give it the source's base
  // resolved.
  const baseURI = root.ownerDocument.baseURI;
  const base = copy.querySelector('base[href]');
  if (base) base.setAttribute('href', baseURI);
  else {
    const added = doc.createElement('base');
    added.href = baseURI;
    copy.append(added);
  }
  if (doc.documentElement) doc.replaceChild(copy, doc.documentElement);
  else doc.append(copy);
  return copy;
}

import { copyPairs, copyStyles, importOpenShadow } from './copyTree';
import { intoFrames, isFrame } from './intoFrames';
import type { LoupePoint } from './lensTypes';

/** A frame's document that a lens copies whole, because its reticle lies inside the frame. */
export interface FramedRoot {
  /** The frame document's root element. */
  root: HTMLElement;
  hit: Element;
  /** The frame showing that document, in the document holding the lens. */
  frame: HTMLIFrameElement;
}

/** The document of the frame `el` at `client`, as a browser's own hit test would follow the point into it through
 *  frames and open shadow trees, or null where the point does not reach a document inside `el`. */
export function framedRootAt(el: Element, client: LoupePoint): FramedRoot | null {
  const p = intoFrames(el, client.x, client.y);
  const doc = p.el.ownerDocument;
  const frame = doc.defaultView?.frameElement;
  if (doc === el.ownerDocument || !frame || !isFrame(frame)) return null;
  return { root: doc.documentElement, hit: p.el, frame };
}

function stillElement(el: Element): void {
  if (el.matches('iframe, frame, embed')) {
    el.removeAttribute('src');
    el.removeAttribute('srcdoc');
  }
  if (el.localName === 'object') el.removeAttribute('data');
  if (el.hasAttribute('autoplay')) el.removeAttribute('autoplay');
}

/** Takes out what would load or play a second time. */
export function stillLoads(copy: Element): void {
  stillElement(copy);
  for (const el of copy.querySelectorAll('iframe, frame, embed, object, [autoplay]'))
    stillElement(el);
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
  for (const [, el] of copyPairs([root, copy], importOpenShadow)) {
    stillElement(el);
    if (el.localName === 'script') el.setAttribute('type', INERT_SCRIPT);
  }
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
  copyStyles(root.ownerDocument, doc);
  for (const [source, target] of copyPairs([root, copy])) {
    if (source.shadowRoot && target.shadowRoot) copyStyles(source.shadowRoot, target.shadowRoot);
  }
  return copy;
}

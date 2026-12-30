/** Outlines over the elements an axe finding names, drawn in the document that holds them. */
export interface A11yHighlighter {
  /** Outlines every element `targets` reaches, replacing what was shown; an empty list clears. */
  show(targets: readonly (readonly string[])[]): void;
  dispose(): void;
}

const CSS = `[data-fg-a11y-highlight] {
  position: fixed;
  z-index: var(--wzl-z-drag, 10000);
  box-sizing: border-box;
  pointer-events: none;
  border: 2px solid var(--wzl-danger, #e5484d);
  border-radius: 2px;
  background: color-mix(in srgb, var(--wzl-danger, #e5484d) 15%, transparent);
}
`;

/**
 * The element an axe target reaches: each entry after the first steps into the frame or shadow root before it. The
 * first is looked up within `root`, the element or document the audit ran on, so a copy of the story elsewhere in the
 * document that the same selector also matches is never taken for the audited one.
 */
export function resolveTarget(doc: Document, target: readonly string[], root: Document | Element = doc): Element | null {
  return findTarget(doc, target, root);
}

function findTarget(doc: Document, target: readonly string[], root: Document | Element, visit?: (scope: Document | ShadowRoot) => void): Element | null {
  let scope: Document | ShadowRoot | null | undefined = doc;
  let found: Element | null = null;
  const within = 'matches' in root ? root : null;
  for (const [i, selector] of target.entries()) {
    if (!scope) return null;
    visit?.(scope);
    try {
      // `querySelector` on an element never returns the element itself, though the audit may have named it.
      found = i === 0 && within ? (within.matches(selector) ? within : within.querySelector(selector)) : scope.querySelector(selector);
    } catch {
      return null;
    }
    if (!found) return null;
    const inner: Document | ShadowRoot | null | undefined =
      found.shadowRoot ?? (found as HTMLIFrameElement).contentDocument;
    scope = inner;
  }
  return found;
}

/** The frame elements between `el` and `doc`, innermost first: each one's document holds the next. */
function framesBetween(doc: Document, el: Element): Element[] {
  const frames: Element[] = [];
  for (let at = el.ownerDocument; at !== doc; ) {
    const frame = at.defaultView?.frameElement;
    if (!frame) break;
    frames.push(frame);
    at = frame.ownerDocument;
  }
  return frames;
}

type OutlineRect = { left: number; top: number; width: number; height: number };

/** The visible part of the element after clipping through each enclosing frame. */
function rectIn(doc: Document, el: Element): OutlineRect | null {
  let { left, top, width, height } = el.getBoundingClientRect();
  for (const frame of framesBetween(doc, el)) {
    const at = frame.getBoundingClientRect();
    const style = frame.ownerDocument.defaultView?.getComputedStyle(frame);
    const { offsetWidth, offsetHeight } = frame as HTMLElement;
    const paddingLeft = parseFloat(style?.paddingLeft ?? '') || 0;
    const paddingTop = parseFloat(style?.paddingTop ?? '') || 0;
    const contentWidth = frame.clientWidth - paddingLeft - (parseFloat(style?.paddingRight ?? '') || 0);
    const contentHeight = frame.clientHeight - paddingTop - (parseFloat(style?.paddingBottom ?? '') || 0);
    const right = Math.min(left + width, contentWidth);
    const bottom = Math.min(top + height, contentHeight);
    left = Math.max(left, 0);
    top = Math.max(top, 0);
    width = right - left;
    height = bottom - top;
    if (width <= 0 || height <= 0) return null;
    const scaleX = offsetWidth ? at.width / offsetWidth : 1;
    const scaleY = offsetHeight ? at.height / offsetHeight : 1;
    left = at.left + (left + frame.clientLeft + paddingLeft) * scaleX;
    top = at.top + (top + frame.clientTop + paddingTop) * scaleY;
    width *= scaleX;
    height *= scaleY;
  }
  return { left, top, width, height };
}

interface Outline {
  box: HTMLElement;
  rect?: OutlineRect | null;
}

function placeOutline(doc: Document, el: Element, outline: Outline): void {
  const { box, rect: previous } = outline;
  const rect = rectIn(doc, el);
  if (previous === rect || (previous && rect && previous.left === rect.left && previous.top === rect.top &&
    previous.width === rect.width && previous.height === rect.height)) return;
  outline.rect = rect;
  box.style.display = rect ? '' : 'none';
  if (!rect) return;
  box.style.left = `${rect.left}px`;
  box.style.top = `${rect.top}px`;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
}

/** Outlines in `doc`, finding each target within `root`, the element or document the audit ran on. */
export function createA11yHighlighter(doc: Document, root: Document | Element = doc): A11yHighlighter {
  let style: HTMLStyleElement | null = null;
  const boxes = new Map<Element, Outline>();
  const overlays = new WeakSet<Node>();
  const scopes = new Set<Document | ShadowRoot | Element>();
  const view = doc.defaultView;
  let targets: readonly (readonly string[])[] = [];
  let frame: number | null = null;
  let dirty = false;

  const schedule = () => {
    if (frame === null && view) frame = view.requestAnimationFrame(place);
  };
  const invalidate = () => {
    dirty = true;
    schedule();
  };
  const observer = view && new view.MutationObserver((records) => {
    if (records.some((record) => !overlays.has(record.target) &&
      (record.type !== 'childList' || [...record.addedNodes, ...record.removedNodes].some((node) => !overlays.has(node))))) {
      invalidate();
    }
  });

  const stopWatching = () => {
    observer?.disconnect();
    for (const scope of scopes) scope.removeEventListener('load', invalidate, true);
    scopes.clear();
  };
  const watch = (scope: Document | ShadowRoot | Element) => {
    if (scopes.has(scope)) return;
    scopes.add(scope);
    observer?.observe(scope, { subtree: true, childList: true, attributes: true, characterData: true });
    scope.addEventListener('load', invalidate, true);
  };

  const makeOutline = (): Outline => {
    if (!style) {
      style = doc.createElement('style');
      style.setAttribute('data-fg-a11y-highlight-style', '');
      style.textContent = CSS;
      overlays.add(style);
      doc.head.append(style);
    }
    const box = doc.createElement('div');
    box.setAttribute('data-fg-a11y-highlight', '');
    box.setAttribute('aria-hidden', 'true');
    overlays.add(box);
    doc.documentElement.append(box);
    return { box };
  };

  const resolve = () => {
    dirty = false;
    stopWatching();
    if (targets.length > 0) watch(root);
    const elements = new Set<Element>();
    for (const target of targets) {
      const el = findTarget(doc, target, root, watch);
      if (el?.isConnected) elements.add(el);
    }
    for (const [el, { box }] of boxes) {
      if (elements.has(el)) continue;
      box.remove();
      boxes.delete(el);
    }
    for (const el of elements) if (!boxes.has(el)) boxes.set(el, makeOutline());
  };

  function place() {
    frame = null;
    if (dirty) resolve();
    for (const [el, outline] of boxes) placeOutline(doc, el, outline);
    if (boxes.size > 0) schedule();
  }

  const show: A11yHighlighter['show'] = (next) => {
    if (frame !== null) view?.cancelAnimationFrame(frame);
    targets = next;
    dirty = true;
    place();
  };
  return {
    show,
    dispose() {
      show([]);
      style?.remove();
      style = null;
    },
  };
}

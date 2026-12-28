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
  let scope: Document | ShadowRoot | null | undefined = doc;
  let found: Element | null = null;
  const within = 'matches' in root ? root : null;
  for (const [i, selector] of target.entries()) {
    if (!scope) return null;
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

/** Outlines in `doc`, finding each target within `root`, the element or document the audit ran on. */
export function createA11yHighlighter(doc: Document, root: Document | Element = doc): A11yHighlighter {
  let style: HTMLStyleElement | null = null;
  let boxes: { el: Element; box: HTMLElement }[] = [];
  /** `doc`'s window and every frame's a box's element sits in: a scroll in any of them moves the element. */
  let views: Window[] = [];
  const observers: (ResizeObserver | MutationObserver)[] = [];
  const view = doc.defaultView;
  let frame: number | null = null;

  const place = () => {
    for (const { el, box } of boxes) {
      const rect = rectIn(doc, el);
      box.style.display = rect ? '' : 'none';
      if (!rect) continue;
      box.style.left = `${rect.left}px`;
      box.style.top = `${rect.top}px`;
      box.style.width = `${rect.width}px`;
      box.style.height = `${rect.height}px`;
    }
  };

  const schedule = () => {
    if (!view || frame !== null) return;
    frame = view.requestAnimationFrame(() => {
      frame = null;
      place();
    });
  };

  const clear = () => {
    for (const observer of observers.splice(0)) observer.disconnect();
    if (frame !== null) view?.cancelAnimationFrame(frame);
    frame = null;
    for (const { box } of boxes) box.remove();
    boxes = [];
    for (const view of views) {
      view.removeEventListener('scroll', place, true);
      view.removeEventListener('resize', place);
    }
    views = [];
  };

  return {
    show(targets) {
      clear();
      const elements = targets.map((target) => resolveTarget(doc, target, root)).filter((el) => el !== null);
      if (elements.length === 0) return;
      if (!style) {
        style = doc.createElement('style');
        style.setAttribute('data-fg-a11y-highlight-style', '');
        style.textContent = CSS;
        doc.head.append(style);
      }
      boxes = elements.map((el) => {
        const box = doc.createElement('div');
        box.setAttribute('data-fg-a11y-highlight', '');
        box.setAttribute('aria-hidden', 'true');
        doc.documentElement.append(box);
        return { el, box };
      });
      place();
      const docs = new Set<Document>([doc]);
      for (const el of elements) {
        docs.add(el.ownerDocument);
        for (const frame of framesBetween(doc, el)) docs.add(frame.ownerDocument);
      }
      for (const owner of docs) {
        if (typeof ResizeObserver !== 'undefined') {
          const resize = new ResizeObserver(schedule);
          if (owner.body) resize.observe(owner.body);
          for (const el of elements) {
            if (el.ownerDocument === owner) resize.observe(el);
            for (const frame of framesBetween(doc, el)) {
              if (frame.ownerDocument === owner) resize.observe(frame);
            }
          }
          observers.push(resize);
        }
        const mutations = new MutationObserver((records) => {
          if (records.some(({ target }) => !boxes.some(({ box }) => box === target))) schedule();
        });
        mutations.observe(owner, { subtree: true, attributes: true, childList: true, characterData: true });
        observers.push(mutations);
      }
      views = [...docs].map((d) => d.defaultView).filter((v) => v !== null);
      for (const view of views) {
        view.addEventListener('scroll', place, true);
        view.addEventListener('resize', place);
      }
    },
    dispose() {
      clear();
      style?.remove();
      style = null;
    },
  };
}

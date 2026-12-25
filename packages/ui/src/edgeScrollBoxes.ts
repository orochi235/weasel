import type { EdgeScrollBox } from '@weasel-js/ui-input';

/** Whether a computed overflow lets the user scroll that way. */
const scrolls = (overflow: string): boolean => overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';

/** The element holding `el`, across a shadow root's boundary. */
function holder(el: Element): Element | null {
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}

/** `el` and every element holding it that the user can scroll along `axis`, innermost first, the document's own
 *  scrolling element left out. */
function scrollingAncestors(el: Element, axis: 'x' | 'y'): Element[] {
  const doc = el.ownerDocument;
  const view = doc.defaultView;
  const found: Element[] = [];
  for (let at: Element | null = el; at && view; at = holder(at)) {
    if (at === doc.documentElement || at === doc.body) continue;
    const style = view.getComputedStyle(at);
    if (scrolls(axis === 'y' ? style.overflowY : style.overflowX)) found.push(at);
  }
  return found;
}

/** `el` as a box scrolling along `axis`, its span its padding box on screen. */
function elementBox(el: Element, axis: 'x' | 'y'): EdgeScrollBox {
  return {
    span() {
      const r = el.getBoundingClientRect();
      return axis === 'y'
        ? { from: r.top + el.clientTop, to: r.top + el.clientTop + el.clientHeight }
        : { from: r.left + el.clientLeft, to: r.left + el.clientLeft + el.clientWidth };
    },
    scrollBy(delta) {
      // Measured rather than worked out, so a right-to-left box's negative scrollLeft needs nothing of its own.
      const before = axis === 'y' ? el.scrollTop : el.scrollLeft;
      if (axis === 'y') el.scrollTop = before + delta;
      else el.scrollLeft = before + delta;
      return (axis === 'y' ? el.scrollTop : el.scrollLeft) - before;
    },
  };
}

/** The document's scrolling element as a box: its span is the viewport, less any scrollbar. */
function documentBox(doc: Document, axis: 'x' | 'y'): EdgeScrollBox | null {
  const scroller = doc.scrollingElement;
  if (!scroller) return null;
  const box = elementBox(scroller, axis);
  return {
    span: () => ({ from: 0, to: axis === 'y' ? doc.documentElement.clientHeight : doc.documentElement.clientWidth }),
    scrollBy: box.scrollBy,
  };
}

/**
 * The boxes a drag in `el` can scroll along `axis`, innermost first: `el` itself if it scrolls, each element holding
 * it that the user can scroll that way, then the document. An element counts by its overflow style, whether or not
 * its content overflows now, so a list that grows mid-drag still scrolls; one with nothing to scroll moves 0, and
 * `createEdgeAutoScroll` goes on to the next.
 */
export function edgeScrollBoxes(el: Element, axis: 'x' | 'y'): EdgeScrollBox[] {
  const boxes = scrollingAncestors(el, axis).map((at) => elementBox(at, axis));
  const doc = documentBox(el.ownerDocument, axis);
  return doc ? [...boxes, doc] : boxes;
}

/** The screen axis the nearest box holding `el` scrolls along: one whose content overflows, `y` where it runs both
 *  ways or none does. Where a drag measures along a line of its own, this is the axis its edge scroll runs on. */
export function scrollAxisOf(el: Element): 'x' | 'y' {
  const view = el.ownerDocument.defaultView;
  for (let at: Element | null = el; at && view; at = holder(at)) {
    const style = view.getComputedStyle(at);
    const y = scrolls(style.overflowY) && at.scrollHeight > at.clientHeight;
    const x = scrolls(style.overflowX) && at.scrollWidth > at.clientWidth;
    if (y || x) return y ? 'y' : 'x';
  }
  return 'y';
}

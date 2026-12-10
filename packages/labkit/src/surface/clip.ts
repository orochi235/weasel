import type { Box } from './rect';

interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const clips = (overflow: string): boolean => overflow !== '' && overflow !== 'visible';

/** Whether `style` turns on paint containment, which clips both axes to the padding box as `overflow: clip` does.
 *  Containment and the clip margin are read by name, which answers '' where a browser lacks the property. */
function containsPaint(style: CSSStyleDeclaration): boolean {
  const contain = style.getPropertyValue('contain').split(/\s+/);
  if (contain.some((v) => v === 'paint' || v === 'content' || v === 'strict')) return true;
  return style.contentVisibility === 'auto';
}

/** Displays whose box neither `overflow` nor paint containment applies to: `contents` has none, a non-replaced
 *  inline one is never a scroll container, and of a table's internal boxes only a cell is a block container. */
const NO_CLIP_BOX = new Set([
  'contents',
  'inline',
  'table-row',
  'table-row-group',
  'table-header-group',
  'table-footer-group',
  'table-column',
  'table-column-group',
]);

/** Whether an element displayed as `display` has a box its `overflow` applies to. */
const hasClipBox = (display: string): boolean => !NO_CLIP_BOX.has(display);

const px = (v: string): number => Number.parseFloat(v) || 0;

// A tile can sit in a same-origin iframe's document while this code runs in its parent's, whose `HTMLElement` and
// `ShadowRoot` that document's nodes are no instances of: so the node's own realm is asked.

/** Whether `el` is an HTML element, in its own document's realm. */
function isHTMLElement(el: Element): el is HTMLElement {
  return el instanceof (el.ownerDocument.defaultView?.HTMLElement ?? HTMLElement);
}

/** Whether `node` is a shadow root, from any realm. */
export function isShadowRoot(node: Node): node is ShadowRoot {
  return node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in node;
}

/** How many viewport px one of `el`'s layout px is on each axis: its rect has every ancestor's transform in it. */
function scaleOf(el: Element, r: DOMRect): { sx: number; sy: number } | null {
  if (!isHTMLElement(el) || !(el.offsetWidth > 0 && el.offsetHeight > 0)) return null;
  return { sx: r.width / el.offsetWidth, sy: r.height / el.offsetHeight };
}

/** An element's padding box in viewport px, which is what its `overflow` cuts
 *  to: inside the border, and inside a scrollbar. */
function paddingEdges(el: Element): Edges {
  const r = el.getBoundingClientRect();
  const scale = scaleOf(el, r);
  if (!scale || !isHTMLElement(el)) {
    return { left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height };
  }
  const { sx, sy } = scale;
  const left = r.left + el.clientLeft * sx;
  const top = r.top + el.clientTop * sy;
  if (el === el.ownerDocument.documentElement) {
    // The root's client size is the viewport's, not its own.
    const style = getComputedStyle(el);
    const right = r.right - px(style.borderRightWidth) * sx;
    return { left, top, right, bottom: r.bottom - px(style.borderBottomWidth) * sy };
  }
  return { left, top, right: left + el.clientWidth * sx, bottom: top + el.clientHeight * sy };
}

/** The overflow clip edge `overflow: clip` and paint containment cut to: `overflow-clip-margin`'s box, padding by
 *  default, grown by its length. */
function clipMarginEdges(el: Element, style: CSSStyleDeclaration): Edges {
  const tokens = style.getPropertyValue('overflow-clip-margin').split(/\s+/).filter(Boolean);
  const visualBox = tokens.find((t) => t.endsWith('-box')) ?? 'padding-box';
  const margin = px(tokens.find((t) => !t.endsWith('-box')) ?? '0');
  const r = el.getBoundingClientRect();
  const { sx, sy } = scaleOf(el, r) ?? { sx: 1, sy: 1 };
  let e: Edges;
  if (visualBox === 'border-box') {
    e = { left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height };
  } else {
    e = paddingEdges(el);
    if (visualBox === 'content-box') {
      e.left += px(style.paddingLeft) * sx;
      e.top += px(style.paddingTop) * sy;
      e.right -= px(style.paddingRight) * sx;
      e.bottom -= px(style.paddingBottom) * sy;
    }
  }
  if (margin === 0) return e;
  return {
    left: e.left - margin * sx,
    top: e.top - margin * sy,
    right: e.right + margin * sx,
    bottom: e.bottom + margin * sy,
  };
}

/** The viewport in viewport px, inside its scrollbars; null where the document lays nothing out (jsdom). */
function viewportEdges(doc: Document): Edges | null {
  const root = doc.documentElement;
  if (root.clientWidth === 0 && root.clientHeight === 0) return null;
  return { left: 0, top: 0, right: root.clientWidth, bottom: root.clientHeight };
}

/** Whether the `overflow` `a` computes to goes to the viewport rather than `a`'s own box: the root's always does,
 *  and the body's does when the root's is `visible` on both axes and neither contains its paint. */
function overflowToViewport(a: Element, style: CSSStyleDeclaration): boolean {
  const doc = a.ownerDocument;
  if (a === doc.documentElement) return true;
  if (a !== doc.body || containsPaint(style)) return false;
  const root = getComputedStyle(doc.documentElement);
  return !clips(root.overflowX) && !clips(root.overflowY) && !containsPaint(root);
}

const cut = (out: Edges, edges: Edges, x: boolean, y: boolean): void => {
  if (x) {
    out.left = Math.max(out.left, edges.left);
    out.right = Math.min(out.right, edges.right);
  }
  if (y) {
    out.top = Math.max(out.top, edges.top);
    out.bottom = Math.min(out.bottom, edges.bottom);
  }
};

const TOP_LAYER = [':modal', ':fullscreen', ':popover-open'];

/** Whether `el` is drawn in the top layer, where no ancestor's overflow reaches. Each pseudo-class is tried on its
 *  own: a browser that cannot parse one throws for a whole list holding it, and one it lacks is never matched. */
function inTopLayer(el: Element): boolean {
  return TOP_LAYER.some((selector) => {
    try {
      return el.matches(selector);
    } catch {
      return false;
    }
  });
}

/** The element `el`'s box is laid out inside: its slot when it is slotted, its shadow host when it heads a shadow
 *  tree, otherwise its parent element. */
export function boxParent(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.parentNode;
  return root && isShadowRoot(root) ? root.host : null;
}

/**
 * The part of `box` — `el`'s own, in viewport px — that every ancestor
 * clipping its overflow, or containing its paint, leaves showing; nothing under `content-visibility: hidden`.
 * Each axis is cut only by the ancestors that clip that axis. Where nothing is left the box comes back with a zero
 * width or height.
 *
 * Follows ancestors in the flattened tree, through slots and out of shadow roots, up to the first one in the top
 * layer, then cuts to the viewport. An ancestor an
 * absolutely or fixed positioned element escapes is still counted.
 */
export function clipToAncestors(el: Element, box: Box): Box {
  const out: Edges = {
    left: box.left,
    top: box.top,
    right: box.left + box.width,
    bottom: box.top + box.height,
  };
  for (let a = inTopLayer(el) ? null : boxParent(el); a; a = boxParent(a)) {
    const style = getComputedStyle(a);
    const boxed = hasClipBox(style.display);
    if (boxed && style.contentVisibility === 'hidden') {
      return { left: out.left, top: out.top, width: 0, height: 0 };
    }
    const contained = boxed && containsPaint(style);
    const own = boxed && !overflowToViewport(a, style);
    // A scroll container cuts to its padding box; `overflow: clip` and paint containment to the clip edge.
    const scrollX = own && clips(style.overflowX) && style.overflowX !== 'clip';
    const scrollY = own && clips(style.overflowY) && style.overflowY !== 'clip';
    const clipX = !scrollX && (contained || (own && style.overflowX === 'clip'));
    const clipY = !scrollY && (contained || (own && style.overflowY === 'clip'));
    if (scrollX || scrollY) cut(out, paddingEdges(a), scrollX, scrollY);
    if (clipX || clipY) cut(out, clipMarginEdges(a, style), clipX, clipY);
    if (inTopLayer(a)) break;
  }
  // The viewport clips whatever the root's overflow computes to: `visible` there is read as `auto`.
  const viewport = viewportEdges(el.ownerDocument);
  if (viewport) cut(out, viewport, true, true);
  return {
    left: out.left,
    top: out.top,
    width: Math.max(0, out.right - out.left),
    height: Math.max(0, out.bottom - out.top),
  };
}

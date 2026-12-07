/**
 * The scroll of an overlay whose node clips its text at the box: the box is a
 * scroll container, and this keeps its offset where the canvas would show the
 * text, and brings the caret into view after the user moves it.
 */
import { docOf, isElement, selectionIn } from './ownDocument';
import type { TextEditScreenPose } from './textEditTypes';

/** What a reveal needs of the placed box, all pre-scale. */
export interface ScrollFrame {
  width: number;
  height: number;
  inset: NonNullable<TextEditScreenPose['clip']>;
  zoom: number;
  frame?: TextEditScreenPose['frame'];
  /** The height of a line, which the caret's must fit in the box. */
  lineHeight: number;
}

/** What a controller carries to the one an edit moving to another container opens: the user's scroll from where the
 *  alignment rests, and whether the user has touched the text, which lets a reveal move it. */
export interface ScrollState {
  readonly offset: { readonly x: number; readonly y: number };
  readonly armed: boolean;
}

export interface OverlayScroll {
  /**
   * Where the canvas would show the text: `(x, y)` scrolled into the box.
   * The user's own scroll is kept as an offset from it, so a center- or
   * bottom-aligned text that grows moves as the canvas would move it.
   */
  rebase(x: number, y: number, frame: ScrollFrame): void;
  /** The box no longer scrolls: back to the top left. */
  reset(): void;
  /** Bring the caret into the box, if a key, a press, or an edit has moved
   *  it since the edit opened. Run on every selection change, and after an
   *  edit re-places the overlay. */
  reveal(): void;
  /** Focus the overlay, where focusing would scroll its box to the start. */
  focus(): void;
  /** The scroll to carry to another container's controller. */
  state(): ScrollState;
  /** Take up a carried scroll, applying it at once if the box is placed. */
  seed(carried: ScrollState): void;
  dispose(): void;
}

export function overlayScroll(box: HTMLElement, overlay: HTMLElement): OverlayScroll {
  let frame: ScrollFrame | null = null;
  let base = { x: 0, y: 0 };
  let offset = { x: 0, y: 0 };
  // Until the user touches the text, it stays where the canvas showed it: the
  // caret it opens with is not a reason to move it, and Chromium scrolls a
  // freshly focused box by itself.
  let armed = false;
  const arm = () => { armed = true; };
  const read = () => { offset = { x: box.scrollLeft - base.x, y: box.scrollTop - base.y }; };
  /** Where this module last scrolled the box: the box clamping it there is no scroll of the user's. */
  let placed: { x: number; y: number } | null = null;
  const place = (x: number, y: number) => {
    box.scrollLeft = x;
    box.scrollTop = y;
    placed = { x: box.scrollLeft, y: box.scrollTop };
  };
  const onScroll = () => {
    if (!frame || (placed && box.scrollLeft === placed.x && box.scrollTop === placed.y)) return;
    placed = null;
    if (armed) return read();
    place(base.x + offset.x, base.y + offset.y);
  };
  box.addEventListener('scroll', onScroll);
  box.addEventListener('wheel', arm, { passive: true });
  for (const type of ['keydown', 'pointerdown', 'beforeinput']) overlay.addEventListener(type, arm);

  const api: OverlayScroll = {
    rebase(x, y, next) {
      const moved = !frame || x !== base.x || y !== base.y;
      frame = next;
      if (!moved) return;
      base = { x, y };
      // The offset stays the user's even where the box cannot scroll that far, so it comes back when the box can.
      place(x + offset.x, y + offset.y);
    },
    reset() {
      frame = null;
      base = { x: 0, y: 0 };
      offset = { x: 0, y: 0 };
      if (box.scrollLeft !== 0) box.scrollLeft = 0;
      if (box.scrollTop !== 0) box.scrollTop = 0;
    },
    reveal() {
      if (!frame || !armed) return;
      const at = caretInBox(box, overlay, frame);
      if (!at) return;
      const { width, height, inset, lineHeight } = frame;
      // The caret's own height where a larger run makes it taller than the node's line.
      const half = Math.max(lineHeight, at.height) / 2;
      box.scrollTop += verticalReveal(at.y - half, at.y + half, height, inset);
      if (at.x < 0) box.scrollLeft -= inset.left - at.x;
      else if (at.x > width) box.scrollLeft += at.x - (width - inset.right);
      placed = { x: box.scrollLeft, y: box.scrollTop };
      read();
    },
    state: () => ({ offset, armed }),
    seed(carried) {
      offset = { ...carried.offset };
      armed = carried.armed;
      if (!frame) return;
      place(base.x + offset.x, base.y + offset.y);
    },
    focus() {
      const { scrollLeft, scrollTop } = box;
      overlay.focus({ preventScroll: true });
      box.scrollLeft = scrollLeft;
      box.scrollTop = scrollTop;
    },
    dispose() {
      box.removeEventListener('scroll', onScroll);
      box.removeEventListener('wheel', arm);
      docOf(box).removeEventListener('selectionchange', reveal);
      for (const type of ['keydown', 'pointerdown', 'beforeinput']) overlay.removeEventListener(type, arm);
    },
  };
  const reveal = () => api.reveal();
  docOf(box).addEventListener('selectionchange', reveal);
  return api;
}

/**
 * How far to scroll a box `height` tall for a caret spanning `top` to `bottom` in it. A caret already in the box stays
 * put; one outside it comes in as far as the text's own inset, so it does not sit on the edge. One too tall to fit
 * shows its top, unless it already fills the box, so revealing it again leaves it where it is.
 */
function verticalReveal(top: number, bottom: number, height: number, inset: ScrollFrame['inset']): number {
  if (bottom - top > height - inset.top - inset.bottom) return top <= 0 && bottom >= height ? 0 : top - inset.top;
  if (top < 0) return top - inset.top;
  return bottom > height ? bottom - (height - inset.bottom) : 0;
}

/**
 * The selection's focus, in the box's own pre-transform pixels from its
 * visible corner, with the height of the caret there, or `null` when it is not in the overlay or has no box.
 * Taken through the centers of both rects, which a turned frame keeps.
 */
function caretInBox(
  box: HTMLElement, overlay: HTMLElement, f: ScrollFrame,
): { x: number; y: number; height: number } | null {
  const sel = selectionIn(overlay);
  const node = sel?.focusNode;
  if (!sel || !node || !overlay.contains(node)) return null;
  const r = caretRect(node, sel.focusOffset);
  const b = box.getBoundingClientRect();
  if (!r || (b.width === 0 && b.height === 0)) return null;
  const dx = r.left + r.width / 2 - (b.left + b.width / 2);
  const dy = r.top + r.height / 2 - (b.top + b.height / 2);
  const [a, bb, c, d] = f.frame ?? [1, 0, 0, 1];
  const det = (a * d - bb * c) * f.zoom;
  if (det === 0) return null;
  return {
    x: f.width / 2 + (d * dx - c * dy) / det,
    y: f.height / 2 + (a * dy - bb * dx) / det,
    // How far the screen rect's corners reach along the box's vertical.
    height: (Math.abs(a) * r.height + Math.abs(bb) * r.width) / Math.abs(det),
  };
}

/** What a reveal reads of a rect. */
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

const hasBox = (r: Box | undefined): r is Box => r !== undefined && (r.width > 0 || r.height > 0);

/** The rect of a collapsed range at `(node, offset)`. Between two children, where that has none, the edge of the
 *  line the point sits on: the start of the child after it, else the end of the one before; at an empty element, its
 *  box. */
function caretRect(node: Node, offset: number): Box | null {
  const range = docOf(node).createRange();
  range.setStart(node, offset);
  range.collapse(true);
  const own = typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : null;
  if (own && hasBox(own)) return own;
  if (!isElement(node)) return null;
  const after = node.childNodes[offset];
  const before = node.childNodes[offset - 1];
  const edge = after ? lineEdge(after, 'start') : before ? lineEdge(before, 'end') : null;
  if (edge) return edge;
  const r = node.getBoundingClientRect();
  return r && hasBox(r) ? r : null;
}

/** A zero-width rect at `side` of `n`'s first or last line box. */
function lineEdge(n: Node, side: 'start' | 'end'): Box | null {
  let rects: ArrayLike<Box> = [];
  if (isElement(n)) rects = n.getClientRects();
  else {
    const range = docOf(n).createRange();
    range.selectNodeContents(n);
    if (typeof range.getClientRects === 'function') rects = range.getClientRects();
  }
  const r = side === 'start' ? rects[0] : rects[rects.length - 1];
  if (!hasBox(r)) return null;
  return { left: side === 'start' ? r.left : r.left + r.width, top: r.top, width: 0, height: r.height };
}

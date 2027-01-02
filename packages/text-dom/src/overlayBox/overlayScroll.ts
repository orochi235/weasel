/**
 * The scroll of an overlay whose node clips its text at the box: the box is a
 * scroll container, and this keeps its offset where the canvas would show the
 * text, and brings the caret into view after the user moves it.
 */
import { docOf, isElement, isText, selectedIn } from '../ownDocument';
import type { TextEditScreenPose } from '../textEditTypes';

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
  /** Take up a scroll the user has made that its event has not reported yet. Call before laying the box out, which can
   *  clamp its scroll on the way. */
  takeUp(): void;
  /**
   * Where the canvas would show the text: `(x, y)` scrolled into the box.
   * The user's own scroll is kept as an offset from it, so a center- or
   * bottom-aligned text that grows moves as the canvas would move it. Call whenever the box or its text may have
   * changed size, `takeUp` having gone first.
   */
  rebase(x: number, y: number, frame: ScrollFrame): void;
  /** The box no longer scrolls: back to the top left. */
  reset(): void;
  /** Bring the caret into the box, if a key, a press, or an edit has moved
   *  it since the edit opened. Run on every selection change, and after an
   *  edit re-places the overlay. */
  reveal(): void;
  /** Reveal a caret the host explicitly placed, even before the user touches the text. */
  revealExplicit(): void;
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
  /** Where the box was last seen: a scroll event that finds it there has been taken up already. */
  let seen = { x: 0, y: 0 };
  const look = () => { seen = { x: box.scrollLeft, y: box.scrollTop }; };
  /** Scroll the box to the offset from the alignment, as near as it can. The offset stays whole where the box cannot
   *  scroll that far, so it comes back when the box can. */
  const place = () => {
    const x = base.x + offset.x;
    const y = base.y + offset.y;
    if (box.scrollLeft !== x) box.scrollLeft = x;
    if (box.scrollTop !== y) box.scrollTop = y;
    look();
  };
  /** Take up a scroll the user made since the box was last seen, on each axis apart from the browser's clamping. */
  const takeUp = () => {
    const { scrollLeft: x, scrollTop: y } = box;
    if (x !== seen.x && !clamped(seen.x, x, box.scrollWidth - box.clientWidth)) offset.x = x - base.x;
    if (y !== seen.y && !clamped(seen.y, y, box.scrollHeight - box.clientHeight)) offset.y = y - base.y;
    seen = { x, y };
  };
  const onScroll = () => {
    if (!frame) return;
    if (armed) takeUp();
    else if (box.scrollLeft !== seen.x || box.scrollTop !== seen.y) place();
  };
  box.addEventListener('scroll', onScroll);
  box.addEventListener('wheel', arm, { passive: true });
  for (const type of ['keydown', 'pointerdown', 'beforeinput']) overlay.addEventListener(type, arm);

  const api: OverlayScroll = {
    takeUp() {
      if (frame && armed) takeUp();
    },
    rebase(x, y, next) {
      frame = next;
      base = { x, y };
      place();
    },
    reset() {
      frame = null;
      base = { x: 0, y: 0 };
      offset = { x: 0, y: 0 };
      if (box.scrollLeft !== 0) box.scrollLeft = 0;
      if (box.scrollTop !== 0) box.scrollTop = 0;
      seen = { x: 0, y: 0 };
    },
    reveal() {
      if (!frame || !armed) return;
      takeUp();
      const at = caretInBox(box, overlay, frame);
      if (!at) return;
      const { width, height, inset, lineHeight } = frame;
      // The caret's own height where a larger run makes it taller than the node's line.
      const half = Math.max(lineHeight, at.height) / 2;
      const dy = verticalReveal(at.y - half, at.y + half, height, inset);
      const dx = at.x < 0 ? at.x - inset.left : at.x > width ? at.x - (width - inset.right) : 0;
      if (dy !== 0) box.scrollTop += dy;
      if (dx !== 0) box.scrollLeft += dx;
      if (box.scrollTop !== seen.y) offset.y = box.scrollTop - base.y;
      if (box.scrollLeft !== seen.x) offset.x = box.scrollLeft - base.x;
      look();
    },
    revealExplicit() {
      armed = true;
      api.reveal();
    },
    state: () => ({ offset, armed }),
    seed(carried) {
      offset = { ...carried.offset };
      armed = carried.armed;
      if (frame) place();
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

/** Whether a box that went from `from` to `to` was clamped: it rests at its new `max`, short of where it was. Scroll
 *  offsets are fractional and `max` is of rounded sizes, so it rests there within a pixel. */
function clamped(from: number, to: number, max: number): boolean {
  return from > to && Math.abs(to - max) <= 1;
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
  const sel = selectedIn(overlay);
  if (!sel) return null;
  const caret = caretRect(sel.focusNode, sel.focusOffset);
  const b = box.getBoundingClientRect();
  if (!caret || (b.width === 0 && b.height === 0)) return null;
  const { rect: r } = caret;
  const dx = r.left + r.width / 2 - (b.left + b.width / 2);
  const dy = r.top + r.height / 2 - (b.top + b.height / 2);
  const [a, bb, c, d] = f.frame ?? [1, 0, 0, 1];
  const det = (a * d - bb * c) * f.zoom;
  if (det === 0) return null;
  return {
    x: f.width / 2 + (d * dx - c * dy) / det,
    y: f.height / 2 + (a * dy - bb * dx) / det,
    // A caret is a segment along the box's vertical, which the frame turns and stretches as it does (c, d).
    height: caret.height ?? Math.hypot(r.width, r.height) / (f.zoom * Math.hypot(c, d)),
  };
}

/** What a reveal reads of a rect. */
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

const hasBox = (r: Box | undefined): r is Box => r !== undefined && (r.width > 0 || r.height > 0);

/** A caret's rect on screen, and its height in the box's own pixels where the rect is of an element with a width. */
interface CaretRect {
  readonly rect: Box;
  readonly height?: number;
}

/** The caret at `(node, offset)`. Between two children, where a range has no box, it is the caret at the near end of
 *  the text in the child after it, else in the one before, which the browser puts on the right side for the text's
 *  direction. An element with no text to stand a caret in gives its own box. */
function caretRect(node: Node, offset: number): CaretRect | null {
  const own = collapsedRect(node, offset);
  if (own) return { rect: own };
  if (!isElement(node)) return null;
  const after = node.childNodes[offset];
  const before = node.childNodes[offset - 1];
  return (after && edgeCaret(after, 'start')) ?? (before && edgeCaret(before, 'end')) ?? elementCaret(node);
}

function collapsedRect(node: Node, offset: number): Box | null {
  const range = docOf(node).createRange();
  range.setStart(node, offset);
  range.collapse(true);
  const r = typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : undefined;
  return hasBox(r) ? r : null;
}

/** The caret at the start or the end of `n`'s text, passing over text that is not drawn. */
function edgeCaret(n: Node, side: 'start' | 'end'): CaretRect | null {
  const texts = textsIn(n);
  if (side === 'end') texts.reverse();
  for (const text of texts) {
    // A browser gives no box past a trailing line feed, so the end is the last place before one.
    const at = side === 'start' ? 0 : text.data.length;
    const rect = collapsedRect(text, at)
      ?? (side === 'end' && text.data.endsWith('\n') ? collapsedRect(text, text.data.replace(/\n+$/, '').length) : null);
    if (rect) return { rect };
  }
  return texts.length === 0 && isElement(n) ? elementCaret(n) : null;
}

function textsIn(n: Node): Text[] {
  if (isText(n)) return n.data === '' ? [] : [n];
  return Array.from(n.childNodes).flatMap(textsIn);
}

/** The box of an element with no text, whose width is not the caret's. */
function elementCaret(el: Element): CaretRect | null {
  if (textsIn(el).length > 0) return null;
  const rect = el.getBoundingClientRect();
  if (!hasBox(rect)) return null;
  const height = (el as Partial<HTMLElement>).offsetHeight;
  return height ? { rect, height } : { rect };
}

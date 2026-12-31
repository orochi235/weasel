/**
 * The white space a line ends in, hung as the canvas hangs it. The canvas aligns each line on its ink and lets the
 * spaces and tabs before a hard break, or at the end of the text, run past the aligned edge (`hungWidth` in
 * `layoutLines`). A browser counts them under `white-space: pre`, and under `pre-wrap` wherever they fit, so the
 * overlay puts each such run in a `<span data-hang>` piece whose negative margin takes its width back out of the line.
 * The piece is presentation only: it holds the source characters, carries no style a run reads back, and is written by
 * `writeRuns` and kept by `normalizeSmallCaps` like the small-caps pieces.
 */
import { hangs, isHardLineBreak } from '@weasel-js/text';
import { docOf, isText } from '../ownDocument';

/** The attribute on a hang piece: `end` on the piece that closes its line's run, which carries the margin for all. */
export const HANG_ATTR = 'data-hang';

export const isHangPiece = (el: Element): boolean => el.hasAttribute(HANG_ATTR);

/** A stretch `[start, end)` of the source text. */
export interface SourceSpan { readonly start: number; readonly end: number }

/** Each run of spaces and tabs `source` ends a line with: before a hard break, or at the end of the text. A line the
 *  browser soft-wraps already hangs its spaces, so only these need a piece. */
export function hungSpans(source: string): SourceSpan[] {
  const out: SourceSpan[] = [];
  let lineStart = 0;
  for (let i = 0; i <= source.length; i++) {
    if (i < source.length && !isHardLineBreak(source.charCodeAt(i))) continue;
    let j = i;
    while (j > lineStart && hangs(source.charCodeAt(j - 1))) j--;
    if (j < i) out.push({ start: j, end: i });
    lineStart = i + 1;
  }
  return out;
}

/**
 * Append `text`, which sits at `start` in the source, to `parent`: what hangs, by `hung`, in pieces, and the rest
 * through `write`, called with each stretch and where it starts in the source.
 */
export function appendHung(
  parent: Node, text: string, start: number, hung: readonly SourceSpan[],
  write: (into: Node, stretch: string, at: number) => void,
): void {
  const end = start + text.length;
  let at = start;
  for (const span of hung) {
    if (span.end <= at) continue;
    if (span.start >= end) break;
    const from = Math.max(span.start, at);
    const to = Math.min(span.end, end);
    if (from > at) write(parent, text.slice(at - start, from - start), at);
    const piece = docOf(parent).createElement('span');
    piece.setAttribute(HANG_ATTR, to === span.end ? 'end' : '');
    piece.textContent = text.slice(from - start, to - start);
    parent.appendChild(piece);
    at = to;
  }
  if (at < end) write(parent, text.slice(at - start), at);
}

/** The screen vector one CSS pixel along `el`'s own x axis spans: every transform, `scale`, `rotate`, and `zoom` on it
 *  and its ancestors. */
function screenAxis(el: Element, view: Window & typeof globalThis): { x: number; y: number } {
  let m = new view.DOMMatrix();
  for (let n: Element | null = el; n; n = n.parentElement) {
    const cs = view.getComputedStyle(n);
    let own = new view.DOMMatrix();
    const rotate = /^(-?[\d.]+)deg$/.exec(cs.rotate ?? '');
    if (rotate) own = own.rotate(Number(rotate[1]));
    const scale = cs.scale && cs.scale !== 'none' ? cs.scale.split(/\s+/).map(Number) : null;
    if (scale && scale.every(Number.isFinite)) own = own.scale(scale[0], scale[1] ?? scale[0]);
    if (cs.transform && cs.transform !== 'none') own = own.multiply(new view.DOMMatrix(cs.transform));
    m = own.multiply(m);
  }
  const zoom = (el as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  return { x: m.a * zoom, y: m.b * zoom };
}

/** Where a caret at `offset` in `text` is drawn, in screen pixels. */
function caretAt(range: Range, text: Text, offset: number): { x: number; y: number } | null {
  range.setStart(text, offset);
  range.collapse(true);
  const rect = range.getClientRects()[0];
  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null;
}

/**
 * Give each line's hang pieces a margin that takes their width back out of the line, on the side their spaces run
 * to: the right in a left-to-right paragraph, the left in a right-to-left one, as the browser lays them out. The width
 * is measured in the overlay's own pixels, so it is measured again every time the overlay is placed: the text, its
 * face, size, tracking and the view's zoom all change it.
 */
export function fitHangs(overlay: HTMLElement): void {
  const pieces = overlay.querySelectorAll<HTMLElement>(`[${HANG_ATTR}]`);
  if (pieces.length === 0) return;
  const doc = docOf(overlay);
  const view = doc.defaultView as (Window & typeof globalThis) | null;
  const range = doc.createRange();
  // Nothing to measure with outside a layout engine.
  if (!view?.DOMMatrix || typeof range.getClientRects !== 'function') return;
  const axis = screenAxis(overlay, view);
  const norm = axis.x * axis.x + axis.y * axis.y;
  let from: { x: number; y: number } | null = null;
  for (const piece of Array.from(pieces)) {
    const text = piece.firstChild;
    // One an edit put anything but its text in waits, unmeasured, for the normalize that dissolves it.
    if (!isText(text) || piece.childNodes.length !== 1 || norm === 0) { setHang(piece, 0); from = null; continue; }
    from ??= caretAt(range, text, 0);
    if (piece.getAttribute(HANG_ATTR) !== 'end') { setHang(piece, 0); continue; }
    const to = caretAt(range, text, text.length);
    // How far the run reaches along the overlay's x axis, in its own pixels: negative where it runs leftward.
    const reach = from && to ? ((to.x - from.x) * axis.x + (to.y - from.y) * axis.y) / norm : 0;
    setHang(piece, reach);
    from = null;
  }
}

function setHang(piece: HTMLElement, reach: number): void {
  const right = reach > 0 ? `${-reach}px` : '';
  const left = reach < 0 ? `${reach}px` : '';
  if (piece.style.marginRight !== right) piece.style.marginRight = right;
  if (piece.style.marginLeft !== left) piece.style.marginLeft = left;
}

/**
 * Character offsets in the edit overlay's DOM, counted the way `domToRuns`
 * reads its text (`overlayLines.ts`): every text node's characters, plus one
 * newline for each `<br>` or block edge that reads as a line break.
 */

import { SHOWS_ATTR, walkOverlayNodes, type LineBreakAt } from './overlayLines';
import { docOf } from '../ownDocument';

/** One stretch of the overlay's text, in document order: a text node, or a line break with none of its own. */
export type OverlayPiece = { text: Text } | LineBreakAt;

/** `parent`'s text as pieces, read by the walk `domToRuns` reads it with. */
export function overlayPieces(parent: Element): OverlayPiece[] {
  const out: OverlayPiece[] = [];
  walkOverlayNodes(parent.childNodes, {
    text: (text) => { out.push({ text }); },
    lineBreak: (at) => { out.push(at); },
  });
  return out;
}

const indexIn = (el: Element): number => Array.prototype.indexOf.call(el.parentNode!.childNodes, el);

/** The DOM position just past a break piece, where the next character goes. */
function afterBreak(piece: LineBreakAt): { node: Node; offset: number } {
  return 'br' in piece ? { node: piece.br.parentNode!, offset: indexIn(piece.br) + 1 } : piece.at;
}

/** The stand-in `text` holds the source of, if any: a caret goes beside one, never into its hidden source. */
const standInOf = (text: Text): Element | null => text.parentElement?.closest(`[${SHOWS_ATTR}]`) ?? null;

/** `text`'s position `offset`, or for a stand-in's source, its start or its end. */
function textPosition(text: Text, offset: number): { node: Node; offset: number } {
  const stand = standInOf(text);
  if (!stand) return { node: text, offset };
  return { node: stand.parentNode!, offset: indexIn(stand) + (offset > 0 ? 1 : 0) };
}

/**
 * The DOM position of plain-text character position `offset`: a text node
 * and an offset into it wherever one holds the position, otherwise an element
 * and a child index (just past a `<br>` that ends the text). Offsets beyond
 * the text clamp to its end, and a negative one to its start. Returns `{ node: parent, offset: 0 }` for an
 * overlay with no text. Offsets inside an atomic small-caps stand-in snap to its end.
 */
export function charOffsetToDomPosition(
  parent: HTMLElement,
  offset: number,
): { node: Node; offset: number } | null {
  return positionInPieces(parent, offset, overlayPieces(parent));
}

/** The two endpoints of a character range, both read from one walk of the overlay. */
export function charRangeToDomPositions(parent: HTMLElement, start: number, end: number) {
  const pieces = overlayPieces(parent);
  const a = positionInPieces(parent, start, pieces);
  return [a, start === end ? a : positionInPieces(parent, end, pieces)] as const;
}

function positionInPieces(parent: HTMLElement, offset: number, pieces: readonly OverlayPiece[]): { node: Node; offset: number } {
  let remaining = offset > 0 ? offset : 0;
  let end: { node: Node; offset: number } = { node: parent, offset: 0 };
  /** Set while the position sits just past a break, with no text met since. */
  let pending: { node: Node; offset: number } | null = null;
  for (const piece of pieces) {
    if ('text' in piece) {
      const len = piece.text.data.length;
      if (remaining <= len) return textPosition(piece.text, remaining);
      remaining -= len;
      end = textPosition(piece.text, len);
      pending = null;
      continue;
    }
    if (remaining === 0) {
      return pending ?? ('br' in piece
        ? { node: piece.br.parentNode!, offset: indexIn(piece.br) }
        : afterBreak(piece));
    }
    remaining -= 1;
    end = afterBreak(piece);
    pending = remaining === 0 ? end : null;
  }
  return end;
}

/**
 * The characters that precede the DOM position `(node, offset)`. For an atomic
 * small-caps stand-in, only its edges round-trip through `charOffsetToDomPosition`.
 * Interior positions read as its end.
 *
 * When `node` is an element the DOM offset indexes *child nodes*, not
 * characters — `(overlay, 0)` is the start of the text and `(overlay,
 * childNodes.length)` its end. That shape is not exotic: `Range.
 * selectNodeContents`, which `useTextEdit` uses for its select-all caret,
 * produces exactly it. So an element position is resolved by counting the
 * pieces that end at or before the boundary point.
 */
export function domPositionToCharOffset(
  parent: HTMLElement,
  node: Node,
  offset: number,
): number {
  const pieces = overlayPieces(parent);
  let total = 0;
  const isText = node.nodeType === 3;
  const clamped = Math.max(0, Math.min(offset, isText ? (node as Text).data.length : node.childNodes.length));
  if (isText) {
    for (const piece of pieces) {
      if (!('text' in piece)) { total += 1; continue; }
      if (piece.text === node) return total + (standInOf(piece.text) && clamped > 0 ? piece.text.data.length : clamped);
      total += piece.text.data.length;
    }
    // An empty text node is no piece, so it is placed among them as an element position is.
    total = 0;
  }
  const point = docOf(parent).createRange();
  point.setStart(node, clamped);
  point.collapse(true);
  for (const piece of pieces) {
    if ('text' in piece) {
      // A text node cannot contain the point, so it is wholly before or after.
      if (point.comparePoint(piece.text, 0) < 0) total += piece.text.data.length;
    } else {
      const past = afterBreak(piece);
      if (point.comparePoint(past.node, past.offset) <= 0) total += 1;
    }
  }
  return total;
}

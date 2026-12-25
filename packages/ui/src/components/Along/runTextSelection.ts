import { HIDES } from './runTextMask';

const SVG = 'http://www.w3.org/2000/svg';

/** One drawn line of a copy, as selection painting reads it: the node's characters it draws, and where. */
export interface PaintedLine {
  along: SVGTextPathElement;
  data: string;
  from: number;
  kept: number;
}

/** The characters `[start, end)` of `node` that `selection` holds, or null where it holds none. */
export function selectedIn(node: Text, selection: Selection | null): [number, number] | null {
  if (selection === null || selection.rangeCount === 0 || selection.isCollapsed) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < selection.rangeCount; i++) {
    const r = selection.getRangeAt(i);
    if (!r.intersectsNode(node)) continue;
    lo = Math.min(lo, r.startContainer === node ? r.startOffset : 0);
    hi = Math.max(hi, r.endContainer === node ? r.endOffset : node.length);
  }
  return lo < hi ? [lo, hi] : null;
}

/**
 * The fill `parent`'s author gives selected text (its `::selection` text fill, else its color), or null where that
 * is the fill it shows unselected. Read with the mask's mark off, since the mask hides the straight selected glyphs
 * by a `::selection` rule of its own; nothing paints between the two writes.
 */
export function selectionFill(parent: Element): string | null {
  const had = parent.hasAttribute(HIDES);
  if (had) parent.removeAttribute(HIDES);
  const sel = getComputedStyle(parent, '::selection');
  const fill = sel.webkitTextFillColor || sel.color;
  const normal = getComputedStyle(parent);
  const plain = normal.webkitTextFillColor || normal.color;
  if (had) parent.setAttribute(HIDES, '');
  return !fill || fill === plain ? null : fill;
}

/**
 * Draws the part of each of `lines` that `selected` (node offsets) covers in `fill`, as a `tspan`, and the rest as
 * plain text; with no selection or no fill, plain text only. The line's text content is unchanged either way.
 */
export function paintSelection(lines: readonly PaintedLine[], selected: [number, number] | null, fill: string | null): void {
  for (const line of lines) {
    const a = selected === null ? 0 : Math.max(0, Math.min(line.kept, selected[0] - line.from));
    const b = selected === null ? 0 : Math.max(0, Math.min(line.kept, selected[1] - line.from));
    const { along, data } = line;
    if (fill === null || a >= b) {
      if (along.childElementCount > 0 || along.textContent !== data) along.textContent = data;
      continue;
    }
    const doc = along.ownerDocument;
    const span = doc.createElementNS(SVG, 'tspan');
    span.style.fill = fill;
    span.textContent = data.slice(a, b);
    along.replaceChildren(...[data.slice(0, a)].filter(Boolean), span, ...[data.slice(b)].filter(Boolean));
  }
}

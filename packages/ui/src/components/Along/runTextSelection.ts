/** Marks an element whose own text has a copy along the run. */
export const HIDES = 'data-run-text-hides';

const SELECTION_COLOR = '--weasel-run-selection-color';
const SELECTION_FILL = '--weasel-run-selection-fill';

const SVG = 'http://www.w3.org/2000/svg';

/** One drawn line of a copy, as selection painting reads it: the node's characters it draws, and where. */
export interface PaintedLine {
  along: SVGTextPathElement;
  data: string;
  from: number;
  kept: number;
}

type Interval = [start: number, end: number];
const EMPTY: readonly Interval[] = [];

/** The selected character intervals in node order. */
export function selectedIn(node: Text, selection: Selection | null): readonly Interval[] {
  if (selection === null || selection.rangeCount === 0 || selection.isCollapsed) return EMPTY;
  const intervals: Interval[] = [];
  for (let i = 0; i < selection.rangeCount; i++) {
    const range = selection.getRangeAt(i);
    if (range.collapsed || !range.intersectsNode(node)) continue;
    const start = range.startContainer === node ? range.startOffset : 0;
    const end = range.endContainer === node ? range.endOffset : node.length;
    if (start < end) intervals.push([start, end]);
  }
  if (intervals.length <= 1) return intervals;
  intervals.sort(([a], [b]) => a - b);
  let count = 1;
  for (let i = 1; i < intervals.length; i++) {
    const interval = intervals[i]!;
    const last = intervals[count - 1]!;
    if (interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
    else intervals[count++] = interval;
  }
  intervals.length = count;
  return intervals;
}

interface SelectionInk {
  color: string;
  fill: string;
  plainColor: string;
  plainFill: string;
}

function selectionInk(parent: Element): SelectionInk {
  const masked: Element[] = [];
  for (let el: Element | null = parent; el !== null; el = el.parentElement) {
    if (el.hasAttribute(HIDES)) {
      masked.push(el);
      el.removeAttribute(HIDES);
    }
  }
  try {
    const selection = getComputedStyle(parent, '::selection');
    const color = selection.color;
    const fill = selection.webkitTextFillColor || color;
    const normal = getComputedStyle(parent);
    return { color, fill, plainColor: normal.color, plainFill: normal.webkitTextFillColor || normal.color };
  } finally {
    for (const el of masked) el.setAttribute(HIDES, '');
  }
}

export function restoreChildSelection(parent: HTMLElement | SVGElement): void {
  if (!parent.ownerDocument.defaultView?.CSS?.supports('selector(::selection)')) return;
  const { color, fill, plainColor } = selectionInk(parent);
  const restoredColor = color && color !== plainColor ? color : 'currentColor';
  const restoredFill = fill && fill !== color ? fill : 'currentColor';
  if (parent.style.getPropertyValue(SELECTION_COLOR) !== restoredColor) parent.style.setProperty(SELECTION_COLOR, restoredColor);
  if (parent.style.getPropertyValue(SELECTION_FILL) !== restoredFill) parent.style.setProperty(SELECTION_FILL, restoredFill);
}

export function releaseChildSelection(parent: HTMLElement | SVGElement): void {
  parent.style.removeProperty(SELECTION_COLOR);
  parent.style.removeProperty(SELECTION_FILL);
}

/** The author's selection fill where it differs from the unselected ink. */
export function selectionFill(parent: Element): string | null {
  const { fill, plainFill } = selectionInk(parent);
  return !fill || fill === plainFill ? null : fill;
}

/**
 * Draws the part of each of `lines` that `selected` (node offsets) covers in `fill`, as `tspan` elements, and the rest as
 * plain text; with no selection or no fill, plain text only. The line's text content is unchanged either way.
 */
export function paintSelection(lines: readonly PaintedLine[], selected: readonly Interval[], fill: string | null): void {
  for (const { along, data, from, kept } of lines) {
    let at = 0;
    let parts: (string | SVGTSpanElement)[] | undefined;
    if (fill !== null) {
      for (const [start, end] of selected) {
        if (start >= from + kept) break;
        const a = Math.max(0, start - from);
        const b = Math.min(kept, end - from);
        if (a >= b) continue;
        parts ??= [];
        if (a > at) parts.push(data.slice(at, a));
        const span = along.ownerDocument.createElementNS(SVG, 'tspan');
        span.style.fill = fill;
        span.textContent = data.slice(a, b);
        parts.push(span);
        at = b;
      }
    }
    if (parts === undefined) {
      if (along.childElementCount > 0 || along.textContent !== data) along.textContent = data;
    } else {
      if (at < data.length) parts.push(data.slice(at));
      along.replaceChildren(...parts);
    }
  }
}

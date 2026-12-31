import type { Point } from '@weasel-js/geom';
import { BAR_ITEM, BAR_LEAD, BAR_MORE } from '../reorder/barMarks';
import { layoutHeight, layoutWidth } from '../../Along/layoutWidth';

/** A client point in a bar's own untransformed frame, or null where a transform flattens the bar. */
export type ToLine = (clientX: number, clientY: number) => Point | null;

/**
 * `frame`'s map from client points into its own px, an SVG laid at the bar's corner: inverted through its screen matrix,
 * so a scaled or rotated ancestor maps back. Without one (no frame, or jsdom, which has no screen matrix) a point stays
 * in client px.
 */
export function lineFrame(frame: Element | null): ToLine {
  // Duck-typed, not `instanceof SVGGraphicsElement`: an SVG portaled into an iframe has that window's classes.
  const m = frame !== null && 'getScreenCTM' in frame ? (frame as SVGGraphicsElement).getScreenCTM() : null;
  if (m === null) return (x, y) => ({ x, y });
  const inverse = m.inverse();
  return (x, y) => {
    // A flattening matrix has no inverse, and its DOM inverse is all NaN.
    const p = new DOMPoint(x, y).matrixTransform(inverse);
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
  };
}

// Past any screen coordinate, so a later line's every place lies past an earlier one's.
const LINE = 1e6;

/** A line of a wrapped bar, as the span it takes across the bar's run. */
interface Band {
  from: number;
  to: number;
}

/** The span `cell` takes across the bar's run, in the bar's own frame, or null where a transform flattens it. */
function spanOf(cell: HTMLElement, toLine: ToLine, vertical: boolean): Band | null {
  // Its middle mapped into the frame, and its untransformed size across the run, or its box's where it has none.
  const box = cell.getBoundingClientRect();
  const mid = toLine(box.left + box.width / 2, box.top + box.height / 2);
  if (mid === null) return null;
  const half = (vertical ? layoutWidth(cell) || box.width : layoutHeight(cell) || box.height) / 2;
  const at = vertical ? mid.x : mid.y;
  return { from: at - half, to: at + half };
}

/** The lines a wrapped bar's cells lie on, as spans across its run in its own frame, in the order the lines read. */
function bandsOf(root: HTMLElement, toLine: ToLine, vertical: boolean, rtl: boolean): Band[] {
  const spans = Array.from(root.querySelectorAll<HTMLElement>(`:scope > [${BAR_ITEM}], :scope > [${BAR_MORE}], :scope > [${BAR_LEAD}]`), (cell) => spanOf(cell, toLine, vertical))
    .filter((span) => span !== null).sort((a, b) => a.from - b.from);
  const bands: Band[] = [];
  for (const span of spans) {
    const last = bands.at(-1);
    if (last && span.from < last.to) last.to = Math.max(last.to, span.to);
    else bands.push({ ...span });
  }
  // A wrapped column runs its lines from the right under right-to-left.
  return vertical && rtl ? bands.reverse() : bands;
}

/** The index of the band `across` lies in, or nearest it. */
function bandAt(bands: readonly Band[], across: number): number {
  let line = 0;
  let best = Number.POSITIVE_INFINITY;
  for (const [i, band] of bands.entries()) {
    const off = across < band.from ? band.from - across : across > band.to ? across - band.to : 0;
    if (off < best) {
      best = off;
      line = i;
    }
  }
  return line;
}

/** The dividers of the wrapped bar at `root` at an end of one of its lines, a neighbor of them being on another; null
 *  where a transform flattens the bar. */
export function strandedDividers(root: HTMLElement, toLine: ToLine, vertical: boolean): readonly Element[] | null {
  const bands = bandsOf(root, toLine, vertical, false);
  const lineOf = (el: Element | null): number | null => {
    const span = el && spanOf(el as HTMLElement, toLine, vertical);
    return span && bandAt(bands, (span.from + span.to) / 2);
  };
  const dividers = Array.from(root.querySelectorAll(`:scope > [${BAR_ITEM}][role='separator']`));
  const lines = dividers.map((el) => [lineOf(el), lineOf(el.previousElementSibling), lineOf(el.nextElementSibling)]);
  if (lines.some((near) => near.includes(null))) return null;
  return dividers.filter((_, i) => new Set(lines[i]).size > 1);
}

/**
 * How far along a wrapped bar's lines `p`, a point in its own frame by `toLine`, lies, read line after line: the line
 * it is across from, nearest where it is between two or past the ends, then its place along that line.
 */
export function wrappedPosition(root: HTMLElement, p: Point, toLine: ToLine, vertical: boolean, rtl: boolean): number {
  const bands = bandsOf(root, toLine, vertical, rtl);
  const line = bandAt(bands, vertical ? p.x : p.y);
  const along = vertical ? p.y : rtl ? -p.x : p.x;
  return line * LINE + along;
}

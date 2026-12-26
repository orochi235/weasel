/**
 * The body of a `<text>` from the lines the renderer laid it out into: each
 * line a `<tspan>` placed at the layout's own `x` and baseline `y`, so a
 * reader that cannot wrap, justify, or pitch a line around a larger run still
 * draws the lines where weasel does. A line the layout justified also gives
 * every word its own `x`, since `text-anchor` has no justify.
 */
import { separatesWords, type LaidOutCell, type LaidOutLineBox, type TextPoseLayout } from '@weasel-js/text';
import { maxOf, minOf } from '@weasel-js/geom';
import { LINES_ATTR, stepsOf, type LinePiece } from './tspanLines';
import { breaksAttrs, breaksIn } from './hardBreaks';
import { trimNumber } from './transform';
import { escapeText } from '@weasel-js/registry';

/** The `<text>` attribute saying its lines were written from a layout. */
export const LAID_ATTR = 'data-weasel-layout';

/** Which point of a chunk its `x` names, as `text-anchor` reads it. */
export interface ChunkAnchor { anchor: 'start' | 'middle' | 'end'; rtl: boolean }

/** Whether `layout` placed anything: with no face able to measure the text it
 *  lays out to zero width, and its positions say nothing. */
export function layoutMeasured(layout: TextPoseLayout, text: string): boolean {
  return layout.laid.bounds.width > 0 || text.trim() === '';
}

/** `layout` where `textXml` writes from it: given and {@link layoutMeasured}; null where it writes unlaid lines. */
export function usableLayout(layout: TextPoseLayout | null | undefined, text: string): TextPoseLayout | null {
  return layout && layoutMeasured(layout, text) ? layout : null;
}

function anchorX(cells: readonly LaidOutCell[], { anchor, rtl }: ChunkAnchor): number {
  const left = minOf(cells, (c) => c.x);
  const right = maxOf(cells, (c) => c.x + c.advance);
  if (anchor === 'middle') return (left + right) / 2;
  return (anchor === 'start') === !rtl ? left : right;
}

/** Where each word starts in `[start, end)` of `text`: after a run of the word separators justification widens
 *  (`separatesWords`), so each is a chunk of its own wherever the layout spaced it. */
function wordStarts(text: string, start: number, end: number): number[] {
  const out = [start];
  let after = false;
  for (let i = start; i < end;) {
    const cp = text.codePointAt(i)!;
    const separates = separatesWords(cp);
    if (after && !separates) out.push(i);
    after = separates;
    i += cp > 0xffff ? 2 : 1;
  }
  return out;
}

/** The pieces' text in `[start, end)`, the first tspan carrying `lead`. */
function rangeXml(
  pieces: readonly LinePiece[], offsets: readonly number[], start: number, end: number, lead: string[],
): string {
  let out = '';
  let first = true;
  pieces.forEach((piece, k) => {
    const from = Math.max(start, offsets[k]);
    const to = Math.min(end, offsets[k] + piece.text.length);
    if (from >= to) return;
    const text = piece.text.slice(from - offsets[k], to - offsets[k]);
    const attrs = [...(piece.attrs ?? []), ...(first ? lead : [])];
    first = false;
    out += piece.attrs === null && attrs.length === 0
      ? escapeText(text)
      : `<tspan${[...(piece.tspan ?? []), ...attrs].map((a) => ` ${a}`).join('')}>${escapeText(text)}</tspan>`;
  });
  return out;
}

/**
 * Write `pieces` as `layout` broke them. A line the layout wrapped onto says
 * it steps down `0` lines, so weasel's reader joins it back into its
 * paragraph. Blank lines are not written: the next line's count covers them,
 * as `linesXml` folds them.
 */
export function laidLinesXml(
  pieces: readonly LinePiece[], layout: TextPoseLayout, anchor: ChunkAnchor,
): string {
  const text = pieces.map((p) => p.text).join('');
  const offsets: number[] = [];
  pieces.reduce((at, p) => { offsets.push(at); return at + p.text.length; }, 0);
  const px = (x: number) => `x="${trimNumber(layout.x + x)}"`;
  const py = (line: LaidOutLineBox) => `y="${trimNumber(layout.y + line.baselineY)}"`;
  let out = '';
  let wrote = false;
  let prevEnd = 0;
  /** The previous line's baseline, which the steps down to the next are shares of the way from. */
  let prevY: number | undefined;
  const count = (seps: readonly string[], x: string, y: number): string[] => {
    const lines = seps.length;
    // A count past what the reader holds steps down in empty tspans first, each stating its share.
    const steps = stepsOf(lines);
    let done = 0;
    for (const n of steps.slice(0, -1)) {
      const at = prevY === undefined ? y : prevY + ((y - prevY) * (done + n)) / lines;
      out += `<tspan ${[x, `y="${trimNumber(at)}"`, `${LINES_ATTR}="${n}"`, ...breaksAttrs(seps.slice(done, done + n))].join(' ')}></tspan>`;
      done += n;
    }
    const own = steps[steps.length - 1];
    const stated = [...(own !== 1 || !wrote ? [`${LINES_ATTR}="${own}"`] : []), ...breaksAttrs(seps.slice(done))];
    wrote = true;
    prevY = y;
    return stated;
  };
  for (const line of layout.laid.lines) {
    if (line.cells.length === 0) continue;
    const start = minOf(line.cells, (c) => c.srcIndex);
    const stepped = breaksIn(text.slice(prevEnd, start));
    prevEnd = line.srcEnd;
    const starts = line.justified ? wordStarts(text, start, line.srcEnd) : [start];
    starts.forEach((from, k) => {
      const to = starts[k + 1] ?? line.srcEnd;
      const cells = line.cells.filter((c) => c.srcIndex >= from && c.srcIndex < to);
      const x = px(anchorX(cells, anchor));
      const lead = [x, ...(k === 0 ? [py(line), ...count(stepped, x, layout.y + line.baselineY)] : [])];
      out += rangeXml(pieces, offsets, from, to, lead);
    });
  }
  const trailing = breaksIn(text.slice(prevEnd));
  const last = layout.laid.lines[layout.laid.lines.length - 1];
  // It sits on the last line's baseline, so only its stated count says it steps at all.
  if (trailing.length > 0 && last) {
    let done = 0;
    for (const n of stepsOf(trailing.length)) {
      out += `<tspan ${[px(last.x0), py(last), `${LINES_ATTR}="${n}"`, ...breaksAttrs(trailing.slice(done, done + n))].join(' ')}></tspan>`;
      done += n;
    }
  }
  return out;
}

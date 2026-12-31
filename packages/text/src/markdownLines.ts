/**
 * Measuring and setting the lines of `layoutCanvasRuns`: the width of a span
 * of its sequence, and a line's pieces placed along it.
 */
import type { FaceMetrics } from '@weasel-js/font';
import type { StyledRun } from './runs';
import type { CanvasMeasureFn, CanvasPositionedRun, CanvasRunsLine, MarkdownFont } from './markdownText';
import { clustersIn, clustersOf, continuesPiece, type Piece, type RunSequence } from './markdownSequence';
import { hangs, type HyphenWidth } from './layout/lineBreak/wrapLines';
import { NO_BREAK } from './layout/lineBreak/lineBreaks';
import { wrapOpportunities } from './layout/lineBreak/wordBreaks';
import { firstTabFrom, tabAdvance, widthWithTabs, type TabStop } from './layout/fitting/tabStops';

/** A run of the sequence with everything resolved that measuring and painting it read. */
export interface PlacedRun {
  run: StyledRun;
  face: FaceMetrics | undefined;
  /** Baseline offset, positive down. */
  y: number;
  runSize: number;
  /** The size it holds a line at. */
  holds: number;
  font: MarkdownFont;
  tracking: number;
}

/** What a line of the sequence covers: its pieces in the order they are set, its
 *  ink `[from, end)`, and the code points `[from, to)` whose sizes hold it: the
 *  line's own, the white space it hangs included and the hard break closing it
 *  not, or for an empty line that break, the only size it has. */
export interface LineSpan { pieces: Piece[]; from: number; end: number; to: number }

/** The measures and line setting `layoutCanvasRuns` wraps with. */
export interface LineSetter {
  widthOf(start: number, end: number): number;
  hyphenOf: HyphenWidth;
  setLine(line: LineSpan): CanvasRunsLine;
}

export function createLineSetter(
  seq: RunSequence,
  placed: readonly PlacedRun[],
  measure: CanvasMeasureFn,
  opts: { tabSize: number; fontSize: number; lineHeight: number },
): LineSetter {
  const pieceText = (p: Piece): string => {
    const text = placed[p.run].run.text;
    return p.hyphen ? `${text.slice(p.start, p.end - 1)}‐` : text.slice(p.start, p.end);
  };
  const pieceWidth = (p: Piece): number => {
    const { font, tracking } = placed[p.run];
    return measure(pieceText(p), font) + (tracking === 0 ? 0 : clustersIn(seq, p) * tracking);
  };
  // A tab is not tracked, but its stops are spaces with their tracking, as on the GL tier.
  const stopOf = (run: number): TabStop => {
    const { font, tracking } = placed[run];
    const space = measure(' ', font);
    return { stop: opts.tabSize * (space + tracking), min: space / 2 };
  };
  const tabs: number[] = [];
  seq.cps.forEach((cp, k) => { if (cp === 9) tabs.push(k); });
  const spans = createSpanWidths(seq, pieceWidth);
  const widthOf = (start: number, end: number): number => {
    spans.openLine(start);
    return widthWithTabs(start, end, tabs, (k) => stopOf(seq.runOf[k]), spans.widthOf);
  };
  const hyphenOf: HyphenWidth = (start, k) => {
    let from = k;
    while (from > start && continuesPiece(seq, from)) from--;
    const last: Piece = { run: seq.runOf[k], start: seq.startOf[from], end: seq.endOf[k] };
    return pieceWidth({ ...last, hyphen: true }) - pieceWidth(last);
  };

  let breaks: Uint8Array | null = null;
  /** The widest `[start, end)` measures to its ink before each break opportunity,
   *  as `reachOf` finds it on the GL tier: tracking tighter than the glyphs can
   *  carry a line's end back before a word ending earlier on it. */
  const reachOf = (start: number, end: number): number => {
    breaks ??= wrapOpportunities(seq.cps, (k) => placed[seq.runOf[k]].run.lang);
    let reach = 0;
    for (let k = start + 1; k < end; k++) {
      if (breaks[k] === NO_BREAK) continue;
      let ink = k;
      while (ink > start && hangs(seq.cps[ink - 1])) ink--;
      reach = Math.max(reach, widthOf(start, ink));
    }
    return reach;
  };

  /** Each tab's advance on the line `[from, end)`, by where the tab opens in its joined texts. A tab takes
   *  the paragraph's level, so its stops count from the edge the paragraph starts at: its advance comes
   *  from the width before it in logical order, the measure the wrap used, as `breakLines` sets it. */
  const tabAdvancesOn = (from: number, end: number): Map<number, number> => {
    const out = new Map<number, number>();
    for (let i = firstTabFrom(tabs, from); i < tabs.length && tabs[i] < end; i++) {
      const k = tabs[i];
      const { stop, min } = stopOf(seq.runOf[k]);
      out.set(seq.runBase[seq.runOf[k]] + seq.startOf[k], tabAdvance(widthOf(from, k), stop, min));
    }
    return out;
  };

  function setLine({ pieces, from, end, to }: LineSpan): CanvasRunsLine {
    const tabAdvances = tabAdvancesOn(from, end);
    let x = 0;
    const runs: CanvasPositionedRun[] = [];
    for (const p of pieces) {
      const { run, face, font, tracking, y, runSize } = placed[p.run];
      const tab = tabAdvances.get(seq.runBase[p.run] + p.start);
      const width = tab ?? pieceWidth(p);
      runs.push({
        ...run, text: pieceText(p), x, width, y, font, lineSize: runSize, tracking, clusters: clustersOf(seq, p),
        ...(face ? { face } : {}),
        ...(p.direction ? { direction: p.direction } : {}),
      });
      x += width;
    }
    // As on the GL tier, every code point on the line holds it, hung white space included.
    let maxSize = 0;
    for (let k = from; k < to; k++) maxSize = Math.max(maxSize, placed[seq.runOf[k]].holds);
    const dips = pieces.some((p) => placed[p.run].tracking < 0);
    const width = Math.max(x, dips ? reachOf(from, end) : 0);
    return { runs, width, height: (maxSize > 0 ? maxSize : opts.fontSize) * opts.lineHeight };
  }

  return { widthOf, hyphenOf, setLine };
}

/** A span's pieces as far as it was last measured, with their widths; `settled` sums
 *  all but the last, in order, so the total matches summing every piece afresh. */
interface MeasuredSpan { end: number; pieces: Piece[]; widths: number[]; settled: number; settledCount: number }

/**
 * Widths of spans of `seq` without tabs, kept per span start while one line is
 * wrapped: the wrapper asks again at each opportunity with a later end, so only
 * the piece that grew and the pieces after it are measured, not the line's
 * whole prefix. `openLine` drops what an earlier line kept.
 */
function createSpanWidths(seq: RunSequence, pieceWidth: (p: Piece) => number) {
  const spans = new Map<number, MeasuredSpan>();
  let line = -1;
  const openLine = (start: number): void => {
    if (start === line) return;
    spans.clear();
    line = start;
  };
  const widthOf = (start: number, end: number): number => {
    let span = spans.get(start);
    if (span === undefined || end < span.end) {
      span = { end: start, pieces: [], widths: [], settled: 0, settledCount: 0 };
      spans.set(start, span);
    }
    const { pieces, widths } = span;
    let first = pieces.length;
    for (let k = span.end; k < end; k++) {
      if (k > start && continuesPiece(seq, k)) {
        pieces[pieces.length - 1].end = seq.endOf[k];
        first = Math.min(first, pieces.length - 1);
      } else {
        pieces.push({ run: seq.runOf[k], start: seq.startOf[k], end: seq.endOf[k] });
      }
    }
    span.end = end;
    for (let i = first; i < pieces.length; i++) widths[i] = pieceWidth(pieces[i]);
    while (span.settledCount < widths.length - 1) span.settled += widths[span.settledCount++];
    return widths.length === 0 ? 0 : span.settled + widths[widths.length - 1];
  };
  return { openLine, widthOf };
}

import { resolveScreenLength } from '@weasel-js/paint';
import type { StyledRun } from './runs';
import type { FaceMetrics, FontStyle } from '@weasel-js/font';
import { resolveRunFace, scriptMetrics } from './runs/resolveRuns';
import { piecesOf, sequenceOf, visualPiecesOf, type RunSequence } from './markdownSequence';
import { registeredBidi, warnRtlWithoutEngine } from './layout/bidi/bidiRegistry';
import { analyzeParagraphs, isParagraphSeparator, orderLine, type AnalyzedParagraphs } from './layout/bidi/bidiLines';
import { createLineSetter, type PlacedRun } from './markdownLines';
import { transformRunTexts } from './runs/textTransform';
import { rejoinSplitPairs } from './runs/codePointCuts';
import { hasOwnSmallCaps, smallCapsScale, smallCapsText } from './runs/smallCaps';
import { endsHyphenated, hangs, wrapLines } from './layout/lineBreak/wrapLines';
import { DEFAULT_TAB_SIZE } from './layout/fitting/tabStops';

export type { StyledRun };

/** The font a run is set in: its own family, weight and style where it
 *  names them, else the node's, as `resolveRuns` resolves them for the GL
 *  path, at the run's resolved size in px. */
export interface MarkdownFont {
  fontFamily: string;
  fontWeight: number;
  fontStyle: FontStyle;
  fontSize: number;
  /** Set where the face draws small caps from its own `smcp` glyphs, which the
   *  canvas font then names; a synthesized small cap is a capital at a smaller size. */
  fontVariantCaps?: 'small-caps';
}

/** Width of `text` set in `font`, glyphs only: `layoutCanvasRuns` adds a run's
 *  letter spacing itself. `createMarkdownRenderer` measures with its canvas. */
export type CanvasMeasureFn = (text: string, font: MarkdownFont) => number;

/** The face a run's rules and script presets come from, for `layoutCanvasRuns`.
 *  `createMarkdownRenderer` supplies one that looks the family up in the font
 *  registry, so a registered face places them as it does on the GL tier. */
export type FaceMetricsFn = (font: Omit<MarkdownFont, 'fontSize'>) => FaceMetrics | undefined;

/** Where a grapheme cluster closes in a positioned run's text, as a UTF-16 offset, and whether the
 *  run's tracking follows it. A cluster the next run continues closes there untracked, and is tracked
 *  in the run holding its last code point. */
export interface RunCluster { end: number; tracked: boolean }

/** A `StyledRun` with its resolved size and its position relative to the
 *  start of its line: `x` along the line, `y` off its baseline. */
export interface CanvasPositionedRun extends StyledRun {
  x: number;
  /** Advance width: what the layout's `CanvasMeasureFn` measured, plus `tracking`
   *  after every grapheme cluster that closes in it, the last included. A cluster
   *  two runs split is tracked once, in the run holding its last code point. */
  width: number;
  /** Baseline offset, positive down — a superscript's is negative. Add it to
   *  the line's baseline when painting. */
  y: number;
  /** The font it is measured and painted in. Its size has `fontScale` and
   *  `script` already folded in, resolved once here so layout and paint
   *  cannot disagree about it. */
  font: MarkdownFont;
  /** The size of the run it was cut from, which holds the line and sizes its
   *  decoration rules. Differs from `font.fontSize` only on a small-caps
   *  piece drawn at the small size. */
  lineSize: number;
  /** Its letter spacing in px: added after each grapheme cluster. */
  tracking: number;
  /** Its grapheme clusters as the layout measured them, found across the runs' texts joined, so they can
   *  differ from its own text's: where each closes in `text`, the last at its end. */
  clusters: readonly RunCluster[];
  /** The face that placed the run's script and places its rules. */
  face?: FaceMetrics;
  /** Set where a registered bidi engine ordered its line: the way the run reads,
   *  which the painter draws it under. A line's runs are in visual order, left to right. */
  direction?: 'ltr' | 'rtl';
}

/**
 * A run's size and baseline offset, resolved the way `resolveRuns` resolves
 * them for the GL path: an absolute `fontSize` wins over a multiplier, and
 * the rise is measured against the *inherited* size so it does not shrink
 * along with the run.
 */
function runMetrics(run: StyledRun, fontSize: number, face: FaceMetrics | undefined): { size: number; y: number } {
  const script = run.script ? scriptMetrics(face)[run.script] : undefined;
  const scale = run.fontScale ?? script?.size ?? 1;
  const shiftEm = run.baselineShift ?? script?.shift ?? 0;
  return {
    size: run.fontSize !== undefined
      ? resolveScreenLength(run.fontSize, 1)
      : fontSize * scale,
    // Canvas y grows downward; a positive shift is a rise. Guarded so an
    // unshifted run reports 0 rather than -0.
    y: shiftEm === 0 ? 0 : -shiftEm * fontSize,
  };
}

/** A run as `layoutCanvasRuns` walks it: small caps has split it where its
 *  size changes, and marked the pieces drawn at the small size. */
type Segment = StyledRun & { smallCaps?: true; ownSmallCaps?: true; source?: StyledRun };

/** A single laid-out line of text: its positioned runs, total width, and computed line height. */
export interface CanvasRunsLine {
  runs: CanvasPositionedRun[];
  /** How far its ink reaches: its last pen position, or farther where tracking
   *  tighter than the glyphs carries the pen back before a word's end. Never below 0. */
  width: number;
  height: number;
}

/** Output of `layoutCanvasRuns`: per-line breakdown plus overall block dimensions. */
export interface CanvasRunsLayout {
  lines: CanvasRunsLine[];
  width: number;
  height: number;
}

/** `runs` as drawn: transformed, and split by small caps where the size
 *  changes, with the small pieces marked. */
function segmentsOf(authored: readonly StyledRun[], node: Parameters<typeof resolveRunFace>[1]): Segment[] {
  const runs = rejoinSplitPairs(authored);
  // No caret reads this layout, so the transformed text simply replaces the source.
  const shown = transformRunTexts(
    runs.map((r) => r.text), runs.map((r) => r.textTransform ?? 'none'), runs.map((r) => r.lang),
  );
  const segs: Segment[] = [];
  runs.forEach((r, i) => {
    const text = shown[i].text;
    if (r.fontVariantCaps !== 'small-caps') { segs.push(text === r.text ? r : { ...r, text }); return; }
    const face = resolveRunFace(r, node);
    if (hasOwnSmallCaps(face.fontFamily, face.fontWeight, face.fontStyle)) {
      segs.push({ ...r, text, ownSmallCaps: true });
      return;
    }
    const caps = smallCapsText(text, undefined, r.lang);
    if (!caps.small) { segs.push({ ...r, text: caps.text }); return; }
    let at = 0;
    for (const piece of caps.text) {
      const small = caps.small[at];
      at += piece.length;
      const prev = segs[segs.length - 1];
      if (prev?.source === r && (prev.smallCaps === true) === small) prev.text += piece;
      else segs.push({ ...r, text: piece, source: r, ...(small ? { smallCaps: true as const } : {}) });
    }
  });
  return segs;
}

/**
 * Word-wrap parsed runs into lines bounded by `maxWidth`, breaking at the
 * UAX #14 opportunities `layoutRuns` breaks at; with `Infinity` a line
 * ends only at a hard break. A tab is a run of its own, as wide as it takes to reach
 * its next stop, `tabSize` spaces apart.
 */
export function layoutCanvasRuns(
  runs: StyledRun[],
  maxWidth: number,
  fontSize: number,
  measure: CanvasMeasureFn,
  opts: LayoutCanvasRunsOptions = {},
): CanvasRunsLayout {
  const node = {
    fontFamily: opts.family ?? 'sans-serif', fontWeight: opts.weight ?? 400, fontStyle: 'normal' as const,
  };
  if (runs.length === 0) return { lines: [], width: 0, height: 0 };
  const segs = segmentsOf(runs, node);

  // One sequence across every run, so a break opportunity that depends on a
  // neighbor in the next run is found the way `layoutRuns` finds it.
  const seq = sequenceOf(segs);
  const { cps } = seq;
  const placed = segs.map((seg) => placeSegment(seg, fontSize, node, opts));
  const setter = createLineSetter(seq, placed, measure, {
    tabSize: opts.tabSize ?? DEFAULT_TAB_SIZE, fontSize, lineHeight: opts.lineHeight ?? 1.3,
  });

  const bidi = registeredBidi();
  const paragraphs = bidi
    ? analyzeParagraphs(bidi, cps, (k) => isParagraphSeparator(cps[k]), opts.direction ?? 'auto')
    : null;
  if (!bidi) warnRtlWithoutEngine(cps, 'weasel layoutCanvasRuns');
  const wrapped = wrapLines(cps, maxWidth, setter.widthOf, setter.hyphenOf, (k) => segs[seq.runOf[k]].lang);
  const lines = wrapped.map((line, i) => {
    let end = line.end;
    // A line's trailing spaces and tabs hang past the edge, as they do in `layoutRuns`.
    while (end > line.start && hangs(cps[end - 1])) end--;
    const pieces = linePieces(seq, paragraphs, line.start, end);
    if (endsHyphenated(cps, line.end, line.wrapped)) {
      pieces.find((p) => p.run === seq.runOf[end - 1] && p.end === seq.endOf[end - 1])!.hyphen = true;
    }
    const to = line.end > line.start ? line.end : wrapped[i + 1]?.start ?? cps.length;
    return setter.setLine({ pieces, from: line.start, end, to });
  });

  if (lines.length === 0) return { lines: [], width: 0, height: 0 };
  const width = lines.reduce((w, l) => Math.max(w, l.width), 0);
  const height = lines.reduce((sum, l) => sum + l.height, 0);
  return { lines, width, height };
}

/** The code points `[start, end)` of a line as the spans it is drawn in: in
 *  visual order where a bidi engine is registered, else in logical order. */
function linePieces(seq: RunSequence, paragraphs: AnalyzedParagraphs | null, start: number, end: number) {
  return paragraphs === null
    ? piecesOf(seq, start, end)
    : visualPiecesOf(seq, start, orderLine(paragraphs, start, end - start));
}

/** A segment with its face, size, baseline offset and tracking resolved.
 *  Already a screen-pixel layout, so a run's `{ px }` size is its size. */
function placeSegment(
  { smallCaps, ownSmallCaps, source: _source, ...run }: Segment,
  fontSize: number,
  node: Parameters<typeof resolveRunFace>[1],
  opts: LayoutCanvasRunsOptions,
): PlacedRun {
  const runFace = resolveRunFace(run, node);
  const face = opts.faceOf?.(runFace);
  const { size: runSize, y } = runMetrics(run, fontSize, face);
  const font: MarkdownFont = {
    ...runFace,
    fontSize: smallCaps ? runSize * smallCapsScale(face) : runSize,
    ...(ownSmallCaps ? { fontVariantCaps: 'small-caps' as const } : {}),
  };
  const tracking = run.letterSpacing !== undefined
    ? resolveScreenLength(run.letterSpacing, 1)
    : opts.letterSpacing ?? 0;
  // As on the GL tier: the run's size holds the line, however small its capitals, and a size
  // relative to the node's holds it at least at the node's (`strutSize`).
  const holds = run.fontSize === undefined ? Math.max(runSize, fontSize) : runSize;
  return { run, face, y, runSize, holds, font, tracking };
}

/** Font styling options threaded through `createMarkdownRenderer`. */
export interface MarkdownFontOptions {
  /** Font-family spec (e.g. `'"Iowan Old Style", Georgia, serif'`). Defaults to `sans-serif`. */
  family?: string;
  /** Weight of a run that names none and is not bold; a bold one is 700. Default 400. */
  weight?: string | number;
  /** Letter spacing in px of a run that sets none, added after each grapheme cluster. Default 0. */
  letterSpacing?: number;
  /** Override fill color. When set, used for all runs (italic and bold). */
  color?: string;
  /** Multiplier applied to font size for line height. Default 1.3. */
  lineHeight?: number;
  /** Distance between tab stops, in spaces, as CSS `tab-size`. Default 8. */
  tabSize?: number;
}

/** What `layoutCanvasRuns` takes beyond its runs, width, size and measure. */
export interface LayoutCanvasRunsOptions extends Omit<MarkdownFontOptions, 'color'> {
  faceOf?: FaceMetricsFn;
  /** The direction each paragraph reads in, which the engine `registerBidi` was given
   *  orders its lines by; `'auto'` takes it from the paragraph's first strong
   *  character. With no engine registered, lines keep logical order, and right-to-left text warns
   *  once. Default `'auto'`. */
  direction?: 'ltr' | 'rtl' | 'auto';
}

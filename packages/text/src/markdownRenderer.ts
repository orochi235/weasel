/**
 * The 2D-canvas painter over `layoutCanvasRuns`: measures with the context it
 * is given and paints each positioned run, tracking and decoration rules
 * included, where the layout put it.
 */
import { cssFamilyName, faceMetricsFor, type FaceMetrics } from '@weasel-js/font';
import { fillHasInk, paintChipColor } from '@weasel-js/paint';
import { markdownToRuns, type StyledRun } from './runs';
import { fontString } from './textStyle';
import { graphemeEnds, trackedEnd } from './measure/graphemes';
import { glyphWidth } from './measure/measureText';
import { glyphTurn } from './glyphTurn';
import { joinsNext } from './joiningRuns';
import { readsRtlWithoutEngine } from './layout/bidi/bidiRegistry';
import { DECORATION_KINDS, decorationRule, type DecorationKind } from './layout/painting/decorationMetrics';
import {
  layoutCanvasRuns, type FaceMetricsFn, type MarkdownFont, type MarkdownFontOptions, type CanvasMeasureFn, type CanvasPositionedRun,
} from './markdownText';

/** Pluggable text-painting strategy. The default fills white at `(x, y)`; markdown renderers replace this. */
export type TextRenderer = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
) => void;

/** Whether `ctx` tracks text itself (`CanvasRenderingContext2D.letterSpacing`). */
const tracksItself = (ctx: CanvasRenderingContext2D): boolean => typeof ctx.letterSpacing === 'string';

/** Whether a positioned run draws glyphs: a tab is a run of its own that only advances,
 *  where `fillText` would draw the font's space glyph for it. */
const drawsGlyphs = (run: CanvasPositionedRun): boolean => run.text !== '\t';

/** `font` as the canvas `font` shorthand, naming small caps where the face draws its own. */
function canvasFont(font: MarkdownFont): string {
  if (!font.fontVariantCaps) return fontString(font);
  return `${font.fontStyle} small-caps ${font.fontWeight} ${font.fontSize}px ${cssFamilyName(font.fontFamily)}`;
}

function canvasMeasure(ctx: CanvasRenderingContext2D): CanvasMeasureFn {
  return (text, font) => {
    ctx.font = canvasFont(font);
    return glyphWidth(ctx, text);
  };
}

/** Paint `run` at `x` with its tracking after each grapheme cluster the layout tracked: through the
 *  context's own `letterSpacing` where it has one and the run's text segments as the layout's did, else a
 *  cluster at a time. A `rotate` turns each cluster that many degrees clockwise about its pen on the baseline. */
function paintTracked(
  c: CanvasRenderingContext2D, run: CanvasPositionedRun, x: number, y: number,
  draw: (text: string, x: number, y: number) => void,
): void {
  const { text, tracking, rotate } = run;
  if (!rotate && (tracking === 0 || (tracksItself(c) && segmentsAsLaidOut(run)))) {
    if (tracksItself(c)) c.letterSpacing = `${tracking}px`;
    draw(text, x, y);
    return;
  }
  if (tracksItself(c)) c.letterSpacing = '0px';
  // With no engine to order the line, a run of right-to-left letters alone still reads right to left.
  const rtl = run.direction ? run.direction === 'rtl' : readsRtlWithoutEngine(text);
  const pens = clusterPens(c, run, x, rtl);
  if (!rotate) {
    for (const [cluster, pen] of pens) draw(cluster, pen, y);
    return;
  }
  const below = alphabeticBaselineBelow(c);
  const [cos, sin] = glyphTurn(rotate);
  for (const [cluster, pen] of pens) {
    c.save();
    c.transform(cos, sin, -sin, cos, pen, y + below);
    draw(cluster, 0, -below);
    c.restore();
  }
}

/** Whether `run.text` alone segments into the clusters the layout found and tracked, as the canvas's own
 *  `letterSpacing` would track it. */
function segmentsAsLaidOut({ text, clusters }: CanvasPositionedRun): boolean {
  const own = graphemeEnds(text);
  if (own.length !== clusters.length) return false;
  let start = 0;
  return own.every((end, i) => {
    const alike = end === clusters[i].end && trackedEnd(text, start, end) === clusters[i].tracked;
    start = end;
    return alike;
  });
}

const ZWJ = '\u200d';
const LAM = 0x644;
/** The alefs a lam before them forms a mandatory ligature with. */
const LIGATING_ALEFS = new Set([0x622, 0x623, 0x625, 0x627]);

/** A stretch of a run's text drawn on its own: `[start, end)`, how many tracked clusters it holds,
 *  and whether its letters join the ones before and after it. */
interface DrawUnit { start: number; end: number; tracks: number; joinsBefore: boolean; joinsAfter: boolean }

/** The run's clusters as the layout found them, each drawn on its own, but a lam with the alef after it,
 *  which draw one ligature glyph. A cluster whose letter joins a neighbor's keeps that join (`joinsNext`). */
function drawUnits({ text, clusters }: CanvasPositionedRun): DrawUnit[] {
  const units: DrawUnit[] = [];
  let start = 0;
  for (const { end, tracked } of clusters) {
    units.push({ start, end, tracks: tracked ? 1 : 0, joinsBefore: false, joinsAfter: false });
    start = end;
  }
  const joins = joinsNext(units.map((u) => text.slice(u.start, u.end)));
  const out: DrawUnit[] = [];
  units.forEach((u, i) => {
    const last = out[out.length - 1];
    const ligates = last !== undefined && last.start === units[i - 1].start && joins[i - 1]
      && text.codePointAt(last.start) === LAM && LIGATING_ALEFS.has(text.codePointAt(u.start)!);
    if (ligates) {
      last.end = u.end;
      last.tracks += u.tracks;
      last.joinsAfter = joins[i];
      return;
    }
    out.push({ ...u, joinsBefore: i > 0 && joins[i - 1], joinsAfter: joins[i] });
  });
  return out;
}

/** The units of `run` that draw something, left to right, each with its text and the pen it starts at, in
 *  reverse when `rtl`. A unit keeps a joined form with a zero-width joiner on each side it joins, and its
 *  pen comes from measured prefixes of the whole run, so kerning and ligatures the layout measured hold:
 *  left to right, the prefix through it less its own width; right to left, the whole less the prefix
 *  through it. Each adds the tracking of the units before it on its left. */
function clusterPens(c: CanvasRenderingContext2D, run: CanvasPositionedRun, x: number, rtl: boolean): [string, number][] {
  const { text, tracking } = run;
  const width = (s: string): number => c.measureText(s).width;
  const units = drawUnits(run);
  const whole = width(text);
  const allTracks = units.reduce((n, u) => n + u.tracks, 0);
  const out: [string, number][] = [];
  let tracksBefore = 0;
  for (const u of units) {
    const after = u.joinsAfter ? ZWJ : '';
    const prefix = width(text.slice(0, u.end) + after);
    const drawn = (u.joinsBefore ? ZWJ : '') + text.slice(u.start, u.end) + after;
    const pen = rtl
      ? x + whole - prefix + tracking * (allTracks - tracksBefore - u.tracks)
      : x + prefix - width(drawn) + tracking * tracksBefore;
    tracksBefore += u.tracks;
    if (trackedEnd(text, u.start, u.end)) out.push([drawn, pen]);
  }
  if (rtl) out.reverse();
  return out;
}

/** Distance from the context's current `textBaseline` down to the alphabetic
 *  baseline, for the font already set on it; 0 where the metric is missing. */
function alphabeticBaselineBelow(ctx: CanvasRenderingContext2D): number {
  const current = ctx.textBaseline;
  if (current === 'alphabetic') return 0;
  const here = ctx.measureText('').fontBoundingBoxAscent;
  ctx.textBaseline = 'alphabetic';
  const alphabetic = ctx.measureText('').fontBoundingBoxAscent;
  ctx.textBaseline = current;
  const d = alphabetic - here;
  return Number.isFinite(d) ? d : 0;
}

/** How far toward its right edge the context's `textAlign` sets text: 0 for
 *  left, 1/2 for center, 1 for right, with `start` and `end` read against its
 *  `direction`. It places the block about `x` and each line within the block. */
function alignShare(ctx: CanvasRenderingContext2D): number {
  switch (ctx.textAlign) {
    case 'center': return 0.5;
    case 'right': return 1;
    case 'end': return readsRtl(ctx) ? 0 : 1;
    case 'start': return readsRtl(ctx) ? 1 : 0;
    default: return 0;
  }
}

/** Whether `ctx` reads right to left, an `'inherit'` direction resolved as the canvas resolves
 *  it: by which side of its pen `'start'` alignment sets text. */
function readsRtl(ctx: CanvasRenderingContext2D): boolean {
  if (ctx.direction !== 'inherit') return ctx.direction === 'rtl';
  const align = ctx.textAlign;
  ctx.textAlign = 'start';
  const m = ctx.measureText('M');
  ctx.textAlign = align;
  return m.actualBoundingBoxLeft > m.actualBoundingBoxRight;
}

/** What a run's glyphs and rules are filled with: `color`, the all-runs override, where set; else
 *  the run's own fill as one color; else the Markdown default. `null` for a run whose fill paints
 *  nothing, which draws no glyph interiors and no rules. */
function fillStyleOf(run: CanvasPositionedRun, color: string | undefined): string | null {
  if (color !== undefined) return color;
  const fallback = run.italic && !run.bold ? 'rgba(255, 255, 255, 0.7)' : '#FFFFFF';
  if (run.fill === undefined) return fallback;
  return fillHasInk(run.fill) ? paintChipColor(run.fill.paint) ?? fallback : null;
}

/**
 * Build a fill+stroke `TextRenderer` pair, laying the text out once.
 *
 * `text` is markdown, read by `markdownToRuns`, or runs already styled. The
 * block, and each line within it, is placed by the context's `textAlign`,
 * and each run by its `textBaseline`. Its `direction` is the base direction a
 * registered bidi engine orders each line by, `'inherit'` read as `'auto'`. The fill pass paints each run in
 * `fontOpts.color` where set, else its own fill, and with it underline, strikethrough and
 * overline, placed by the same metrics as the GL tier;
 * the stroke pass paints no rules, as on the GL tier.
 */
export function createMarkdownRenderer(
  ctx: CanvasRenderingContext2D,
  text: string | StyledRun[],
  fontSize: number,
  maxWidth: number = Infinity,
  fontOpts: MarkdownFontOptions = {},
): { renderer: TextRenderer; strokeRenderer: TextRenderer; width: number; height: number } {
  const parsed = typeof text === 'string' ? markdownToRuns(text) : text;
  const faceOf: FaceMetricsFn = (f) => faceMetricsFor(f.fontFamily, f.fontWeight, f.fontStyle);
  const direction = ctx.direction === 'ltr' || ctx.direction === 'rtl' ? ctx.direction : 'auto';
  const layout = layoutCanvasRuns(parsed, maxWidth, fontSize, canvasMeasure(ctx), { ...fontOpts, faceOf, direction });

  /** Walk the layout, setting each run's font and handing over its
   *  left-aligned paint position and the index of its line. */
  function walk(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    drawRun: (run: CanvasPositionedRun, rx: number, ry: number, lineIndex: number) => void,
  ): void {
    const align = c.textAlign;
    const reads = c.direction;
    const spacing = tracksItself(c) ? c.letterSpacing : null;
    const share = alignShare(c);
    const left = x - layout.width * share;
    c.textAlign = 'left';
    let lineY = y;
    layout.lines.forEach((line, li) => {
      const lineLeft = left + (layout.width - line.width) * share;
      for (const run of line.runs) {
        c.font = canvasFont(run.font);
        if (run.direction) c.direction = run.direction;
        drawRun(run, lineLeft + run.x, lineY + run.y, li);
      }
      lineY += line.height;
    });
    c.textAlign = align;
    c.direction = reads;
    if (spacing !== null) c.letterSpacing = spacing;
  }

  const renderer: TextRenderer = (_ctx, _text, x, y) => {
    interface Span {
      flags: Record<DecorationKind, boolean>;
      fill: string;
      size: number;
      face: FaceMetrics | undefined;
      baselineY: number;
      line: number;
      x0: number;
      x1: number;
    }
    let span: Span | null = null;
    const flush = (): void => {
      const s = span;
      span = null;
      if (!s || s.x1 <= s.x0) return;
      _ctx.fillStyle = s.fill;
      for (const kind of DECORATION_KINDS) {
        if (!s.flags[kind]) continue;
        const { y0, y1 } = decorationRule(kind, s.baselineY, s.size, s.face);
        _ctx.fillRect(s.x0, y0, s.x1 - s.x0, y1 - y0);
      }
    };

    walk(_ctx, x, y, (run, rx, ry, line) => {
      const fill = fillStyleOf(run, fontOpts.color);
      if (fill !== null) {
        _ctx.fillStyle = fill;
        if (drawsGlyphs(run)) paintTracked(_ctx, run, rx, ry, (t, tx, ty) => _ctx.fillText(t, tx, ty));
      }

      if (fill === null || !(run.underline || run.strikethrough || run.overline)) {
        flush();
        return;
      }
      const flags: Record<DecorationKind, boolean> = {
        underline: run.underline ?? false,
        strikethrough: run.strikethrough ?? false,
        overline: run.overline ?? false,
      };
      const baselineY = ry + alphabeticBaselineBelow(_ctx);
      const open = span;
      if (
        open !== null
        && open.line === line
        && open.x1 === rx
        && open.fill === fill
        && open.size === run.lineSize
        && open.face === run.face
        && open.baselineY === baselineY
        && DECORATION_KINDS.every((k) => open.flags[k] === flags[k])
      ) {
        open.x1 = rx + run.width;
      } else {
        flush();
        // The run's size, not the piece's: a small-caps word is one rule.
        span = { flags, fill, size: run.lineSize, face: run.face, baselineY, line, x0: rx, x1: rx + run.width };
      }
    });
    flush();
  };

  const strokeRenderer: TextRenderer = (_ctx, _text, x, y) => {
    walk(_ctx, x, y, (run, rx, ry) => {
      if (drawsGlyphs(run)) {
        paintTracked(_ctx, run, rx, ry, (t, tx, ty) => _ctx.strokeText(t, tx, ty));
      }
    });
  };

  return { renderer, strokeRenderer, width: layout.width, height: layout.height };
}

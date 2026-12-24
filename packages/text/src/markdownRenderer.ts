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
import { joiningRuns } from './joiningRuns';
import { DECORATION_KINDS, decorationRule, type DecorationKind } from './layout/decorationMetrics';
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

/** Paint `run` at `x` with its tracking after each grapheme cluster but a soft hyphen: through
 *  the context's own `letterSpacing` where it has one, else a stretch of letters that join at a time.
 *  A `rotate` turns each cluster that many degrees clockwise about its pen on the baseline. */
function paintTracked(
  c: CanvasRenderingContext2D, run: CanvasPositionedRun, x: number, y: number,
  draw: (text: string, x: number, y: number) => void,
): void {
  const { text, tracking, rotate } = run;
  const rtl = run.direction === 'rtl';
  if (rotate) {
    if (tracksItself(c)) c.letterSpacing = '0px';
    const below = alphabeticBaselineBelow(c);
    const [cos, sin] = glyphTurn(rotate);
    for (const [cluster, pen] of clusterPens(c, text, x, tracking, rtl)) {
      c.save();
      c.transform(cos, sin, -sin, cos, pen, y + below);
      draw(cluster, 0, -below);
      c.restore();
    }
    return;
  }
  if (tracksItself(c)) {
    c.letterSpacing = `${tracking}px`;
    draw(text, x, y);
    return;
  }
  if (tracking === 0) { draw(text, x, y); return; }
  for (const [stretch, pen] of clusterPens(c, text, x, tracking, rtl, true)) draw(stretch, pen, y);
}

/** `text`'s grapheme clusters left to right, each with the pen it starts at: in
 *  reverse when `rtl`, as a run at one right-to-left level shows them. With `joined`,
 *  each stretch of clusters that join one another (`joiningRuns`) is one, so Arabic keeps its
 *  joined forms. A cluster advances as far as it does beside the one to its right, kerning
 *  included, plus `tracking` for each tracked cluster in it, so the pens land where measuring
 *  the whole run put its glyphs. */
function clusterPens(
  c: CanvasRenderingContext2D, text: string, x: number, tracking: number, rtl: boolean, joined = false,
): [string, number][] {
  const graphemes: string[] = [];
  let from = 0;
  for (const end of graphemeEnds(text)) {
    graphemes.push(text.slice(from, end));
    from = end;
  }
  const clusters = joined ? joiningRuns(graphemes) : graphemes;
  let g = 0;
  const tracks = clusters.map((cluster) => {
    let n = 0;
    for (let length = 0; length < cluster.length; g++) {
      const grapheme = graphemes[g]!;
      length += grapheme.length;
      if (trackedEnd(grapheme, 0, grapheme.length)) n++;
    }
    return n;
  });
  if (rtl) { clusters.reverse(); tracks.reverse(); }
  const out: [string, number][] = [];
  let pen = x;
  clusters.forEach((cluster, i) => {
    out.push([cluster, pen]);
    const next = clusters[i + 1];
    const advance = next === undefined
      ? c.measureText(cluster).width
      : c.measureText(rtl ? next + cluster : cluster + next).width - c.measureText(next).width;
    pen += advance + tracking * tracks[i]!;
  });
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

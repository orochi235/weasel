/**
 * Text as path geometry: the glyph outlines a text node draws, placed in
 * world space and composed into one `Path`. The glyphs are the ones
 * `layoutRuns` placed, so they land exactly where the renderer's outline tier
 * puts them, with the tier forced on for every glyph whatever its size.
 */

import { paintAlpha, tryParseColor, type Stroke, type Fill, type Paint } from '@weasel-js/paint';

import { loadFontOutlines, cachedFontVariant, warmFonts, type FontStyle } from '@weasel-js/font';
import {
  PATH_L, PATH_M, PATH_Z, coordsFrom, joinPaths, originFor, poseFrameOf, transformPath, type PathInWorldPose, type PolygonPath, type Rect,
} from '@weasel-js/geom';
import {
  assertDrawnRunsOutlinable, assertRunsMeasurable, colorGlyphError, paintsOf, placedGlyphOutline, runFaceIsPending,
  runHasMetrics, runMayInk,
} from './glyphOutlines';
import { lineDecorations } from './layout/decorationMetrics';
import { layoutRuns } from './layout/layoutRuns';
import { rulePaintOf, runFaces } from './layout/paintRuns';
import { textPoseLayoutInput, type TextPoseLayoutInput } from './layout/textPoseLayout';
import { verticalAlignOffset, type TextVerticalAlign } from './measure/verticalAlign';
import type { TextPose } from './pose';
import type { StyledRun } from './runs';
import type { ResolvedRun } from './runs/resolveRuns';
import type { TextStyle } from './textStyle';
import type { TextFit } from './layout/textFit';

export { TextOutlinesError, type TextOutlinesFailure } from './glyphOutlines';

/** The fields of a text node's data that decide its glyph geometry, and the
 *  paint `textToPathsByPaint` splits it by. Paint never changes the geometry. */
export interface TextOutlineSource {
  text: string;
  runs?: readonly StyledRun[];
  style?: TextStyle;
  verticalAlign?: TextVerticalAlign;
  /** The node's `data.fit`: `'shrink'` sets the glyphs at the size that fits the box. */
  fit?: TextFit;
  /** The node's `data.fill`: absent or `null` is no fill. */
  fill?: Fill | null;
  /** The node's `data.stroke`: absent or `null` is no stroke. */
  stroke?: Stroke | null;
}

/** One paint's share of a text node's outlines — see {@link textToPathsByPaint}. */
export interface TextPaintPath {
  /** The resolved fill these glyphs wear: the run's own, else the node's.
   *  `null` for unfilled text, painted by its stroke alone. */
  fill: Fill | null;
  /** The resolved stroke — the run's own, else the node's — or absent. */
  stroke?: Stroke;
  /** World-space outlines, as {@link textToPath} builds them. */
  path: PolygonPath;
}

/** One outline layer, in drawing order. */
export interface TextPaintLayer extends TextPaintPath {
  layer: 'glyphs' | 'rules' | 'combined';
}

function mayBeTranslucent(paint: Paint): boolean {
  if (paintAlpha(paint) < 1) return true;
  const translucent = (color: string): boolean => (tryParseColor(color)?.[3] ?? 0) < 1;
  if ('stops' in paint) return paint.stops.some((stop) => translucent(stop.color));
  return paint.kind === undefined || paint.kind === 'solid' ? translucent(paint.color) : true;
}

/** A text node as {@link textToPath} reads it: its data and its pose. */
export interface TextNodeSource {
  data: TextOutlineSource;
  pose: PathInWorldPose;
}

/** Options for {@link textToPath}. */
export interface TextToPathOptions {
  /** The view scale a `{ px }` `fontSize` or `letterSpacing` resolves
   *  against, as for `textCommandFromPose`. Default 1. */
  scale?: number;
}

/** The face every run is set in, before and after variant resolution, or the substitute it waits for. */
function facesOf(runs: readonly ResolvedRun[]): { family: string; weight: number; style: FontStyle }[] {
  const out = new Map<string, { family: string; weight: number; style: FontStyle }>();
  const add = (family: string, weight: number, style: FontStyle) => {
    out.set(`${family}|${weight}|${style}`, { family, weight, style });
  };
  for (const r of runs) {
    add(r.fontFamily, r.fontWeight, r.fontStyle);
    const v = cachedFontVariant(r.fontFamily, r.fontWeight, r.fontStyle);
    // A substitute still loading is the face the text waits for.
    const { family, weight, style } = v.awaiting ?? v.resolved;
    add(family, weight, style);
  }
  return [...out.values()];
}

/** The resolved runs and layout options of `data` set in `box`. */
export function outlineLayoutInput(
  data: TextOutlineSource,
  box: Rect,
  opts: TextToPathOptions,
): TextPoseLayoutInput {
  const textPose: TextPose = {
    x: box.x, y: box.y, width: box.width, height: box.height,
    text: data.text,
    runs: data.runs as StyledRun[] | undefined,
    style: data.style,
    verticalAlign: data.verticalAlign,
    fit: data.fit,
    fill: data.fill,
    stroke: data.stroke,
  };
  return textPoseLayoutInput(textPose, opts.scale ?? 1);
}

function ruleContour(x0: number, y0: number, x1: number, y1: number): PolygonPath {
  const xy = [x0, y0, x1, y0, x1, y1, x0, y1];
  const origin = originFor(xy);
  return {
    kind: 'polygon',
    commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
    coords: coordsFrom(origin, xy),
    fillRule: 'nonzero',
    ...(origin ? { origin } : {}),
  };
}

/**
 * The one glyph walk behind both entry points: every placed glyph's outline
 * and every decoration rule, gathered by the paint it wears. A glyph wears its
 * run's fill and stroke, so an unfilled run's glyphs are geometry like any
 * other; a rule, as the renderer draws it, wears the fill alone, and an
 * unfilled run draws none.
 */
function walkOutlines(
  data: TextOutlineSource,
  pose: PathInWorldPose,
  opts: TextToPathOptions,
  caller: 'textToPath' | 'textToPathsByPaint',
): TextPaintLayer[] {
  const { runs, opts: layoutOpts } = outlineLayoutInput(data, pose, opts);
  if (!runs.some(runMayInk)) return [];
  // Checked before layout, which lays no glyph for a run it cannot measure.
  assertRunsMeasurable(runs, caller);
  const laid = layoutRuns(runs, layoutOpts);
  for (const line of laid.lines) {
    for (const g of line.glyphs) if (g.glyph?.color) throw colorGlyphError(runs[g.run]!, caller);
  }
  assertDrawnRunsOutlinable(runs, laid.lines, caller);
  const { paints, paintOf, ruleOf } = paintsOf(runs);
  const dx = pose.x;
  const dy = pose.y + verticalAlignOffset(data.verticalAlign, pose.height, laid.bounds.height);
  const parts: PolygonPath[][] = paints.map(() => []);
  const rules: { paint: number; path: PolygonPath }[] = [];
  const faceOf = runFaces(runs);
  const rulePaint = rulePaintOf(runs);
  for (const line of laid.lines) {
    const deco = lineDecorations(runs, faceOf, rulePaint);
    for (const g of line.glyphs) {
      deco.add(g);
      // A slot the layout left empty, such as a soft hyphen mid-line, though its face has a glyph.
      if (!line.cells[g.cell].drawsInk) continue;
      const glyph = placedGlyphOutline(g, dx, dy, caller);
      if (glyph) parts[paintOf[g.run]]!.push(glyph);
    }
    for (const r of deco.end()) {
      rules.push({ paint: ruleOf[r.run]!, path: ruleContour(r.x0 + dx, r.y0 + dy, r.x1 + dx, r.y1 + dy) });
    }
  }

  const frame = poseFrameOf(pose);
  const splitRules = caller === 'textToPathsByPaint' && rules.some(({ paint }) => {
    const fill = paints[paint]!.fill?.paint;
    return fill != null && mayBeTranslucent(fill);
  });
  const out: TextPaintLayer[] = [];
  const add = (paint: number, path: PolygonPath, layer: TextPaintLayer['layer']): void => {
    if (path.commands.length === 0) return;
    out.push({ ...paints[paint]!, path: frame ? transformPath(path, frame) as PolygonPath : path, layer });
  };
  const glyphPaints = new Set(parts.flatMap((paths, i) => paths.length > 0 ? [i] : []));
  const rulePaints = new Set<number>();
  if (!splitRules) {
    for (const { paint, path } of rules) {
      parts[paint]!.push(path);
      rulePaints.add(paint);
    }
  }
  parts.forEach((paths, paint) => {
    const layer = !rulePaints.has(paint) ? 'glyphs' : glyphPaints.has(paint) ? 'combined' : 'rules';
    if (paths.length > 0) add(paint, joinPaths(paths), layer);
  });
  if (splitRules) {
    for (const { paint, path } of rules) add(paint, path, 'rules');
  }
  return out;
}

/**
 * The outline geometry of a text node, in world space: every glyph and every
 * underline, strikethrough and overline rule it draws, as one `'nonzero'`
 * compound path whose filled region is their union. Glyphs keep the font's
 * curves; overlapping contours are not merged — run the result through
 * `pathUnion` for that, at the cost of flattening the curves.
 *
 * A glyph faked bold from a lighter face is grown by the distance the
 * renderer's field shift moves its edge, curves kept (`emboldenGlyph`).
 *
 * `pose` is the node's box, rotation, and `transform`. Throws
 * {@link TextOutlinesError} when the face of any run with text cannot
 * supply outlines — never returns a partial or empty path for that; an empty
 * run needs none. Text with nothing to draw (empty, or only spaces with no
 * decoration rule under them) returns an empty path.
 */
export function textToPath(
  data: TextOutlineSource,
  pose: PathInWorldPose,
  opts: TextToPathOptions = {},
): PolygonPath {
  return joinPaths(walkOutlines(data, pose, opts, 'textToPath').map(({ path }) => path));
}

/**
 * {@link textToPath}, split by resolved fill and stroke. A rule wears the
 * run's fill alone. When decorations can be translucent, glyph paths come
 * first and individual rules follow in renderer order, preserving alpha where
 * they overlap. Opaque decorations can share their glyphs' paths. A paint that
 * puts down no ink has no path. Throws as `textToPath` does.
 */
export function textToPathsByPaint(
  data: TextOutlineSource,
  pose: PathInWorldPose,
  opts: TextToPathOptions = {},
): TextPaintLayer[] {
  return walkOutlines(data, pose, opts, 'textToPathsByPaint');
}

/**
 * Load outlines for the requested and resolved faces that supply geometry
 * to {@link textToPath}, and wait for the metrics of every run with text,
 * which layout needs. Resolves once each font load settles.
 */
export async function loadTextOutlines(
  data: TextOutlineSource,
  opts: TextToPathOptions = {},
): Promise<void> {
  const { runs } = outlineLayoutInput(data, { x: 0, y: 0, width: 0, height: 0 }, opts);
  const measured = runs.filter((run) => run.text.length > 0);
  if (measured.length === 0) return;

  const loadOutlines = (of: readonly ResolvedRun[]) => Promise.all(facesOf(of).map(({ family, weight, style }) =>
    loadFontOutlines(family, { weight, style })));
  // Outlines for every run that may ink, and for one no face can measure yet, whose only metrics they may be.
  const loadFaces = () => loadOutlines(measured.filter((run) => runMayInk(run) || !runHasMetrics(run)));
  const requestOf = (run: ResolvedRun) => ({
    family: run.fontFamily, weight: run.fontWeight, style: run.fontStyle,
  });
  const warmRun = (run: ResolvedRun) => warmFonts([requestOf(run)]).catch(() => {});
  const pendingRuns = () => measured.filter((run) => {
    const { family, weight, style } = requestOf(run);
    return runFaceIsPending(run, cachedFontVariant(family, weight, style));
  });

  await Promise.all([loadOutlines(measured.filter(runMayInk)), ...measured.map(warmRun)]);
  await loadFaces();
  for (let pending = pendingRuns(); pending.length > 0; pending = pendingRuns()) {
    await Promise.all(pending.map(warmRun));
    await loadFaces();
  }
}

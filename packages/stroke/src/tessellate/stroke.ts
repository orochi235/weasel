import { remapPerAnchor, resolveCornersWithSources, type Path, type RectPath } from '@weasel-js/geom';
import type { Stroke, VertexWidth } from '@weasel-js/paint';
import { alignedStrokeRect, alignedStrokeRectHolds, DEFAULT_MITER_LIMIT, resolveScreenLength } from '@weasel-js/paint';
import { type Mesh, extractPolylines, type Polyline, withAuthoredAnchors } from '@weasel-js/geom/tessellate';
import { dashPolylines } from './dash';
import { strokeFlattening } from './flattening';
import { populateWidths, type WidthScale } from './vertexWidths';
import { type InsetLength, trimInSpace } from './insets';
import { pastMiterLimit } from './ribbon';
import { windowRibbon } from './ribbonWindow';
import { windowTrim } from '../trim/windowPolylines';
import { expandPolyline, joinBevels, type RibbonOut, type RibbonPolyline, type RibbonStyle } from './expandPolyline';
import {
  type StrokeMetric, coordsOutOfMetric, polylineOutOfMetric, rectIntoMetric, worldWidthInMetric,
  worldWidthInMetricAlongWorld,
} from './metric';

/** Options for stroke tessellation. */
export interface StrokeOptions {
  flattenTolerance?: number;
  /**
   * Shorten each open subpath by this much at its start / end: a length in
   * the ribbon's space, or one measured in a space of its own. Stroke markers
   * use this so a filled head is not speared by its own line; the caller
   * resolves the distance, because this layer knows nothing about the marker
   * registry.
   */
  startInset?: InsetLength;
  endInset?: InsetLength;
  /**
   * Build the ribbon in this metric's space and map it back out, so the
   * transform it was derived from draws it at an exact screen width — see
   * `./metric`. Width and dash are then lengths in that space; `vertexWidths`
   * stay world widths. The path is flattened in world first, so the ribbon
   * follows the same vertices its fill does.
   */
  metric?: StrokeMetric;
}

const EMPTY_MESH: Mesh = {
  vertices: new Float32Array(0),
  indices: new Uint32Array(0),
  anchorA: new Uint32Array(0),
  anchorB: new Uint32Array(0),
  anchorT: new Float32Array(0),
};


/**
 * Build a triangle-mesh ribbon from a stroked Path.
 *
 * Supports:
 *   - cap: 'butt' | 'round' | 'square'
 *   - join: 'miter' | 'round' | 'bevel'
 *   - center alignment directly; RectPath inner/outer alignment with mitered
 *     corners (a miter limit of at least √2) via a pre-shifted rect; any other
 *     inner/outer alignment (`ribbonAligns` says which) as a centered ribbon
 *     the caller cuts to its side
 *   - dash splitting
 */
export function tessellateStroke(
  path: Path,
  stroke: Stroke,
  opts: StrokeOptions = {},
): Mesh {
  const style = ribbonStyle(stroke);
  if (!widthHasInk(style.width)) return EMPTY_MESH;
  const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [] };
  for (const sub of ribbonRuns(path, stroke, style, opts)) expandPolyline(sub, style, out);
  const mesh = ribbonMesh(out, path);
  if (opts.metric) coordsOutOfMetric(mesh.vertices, opts.metric);
  return mesh;
}

/**
 * The outline of the ribbon {@link tessellateStroke} builds, as rings of flat
 * x, y pairs in the path's own offsets, whose nonzero fill is the region the
 * ribbon covers: a union of the rings (`ringsToPath`) resolves its overlaps
 * without one of its triangles. Dashes whose caps fill the gap between them
 * are one ring: a union's cost is the square of what overlaps, and a fine
 * dash under a wide stroke is thousands of dashes over one another.
 */
export function strokeOutlineRings(path: Path, stroke: Stroke, opts: StrokeOptions = {}): number[][] {
  const style = ribbonStyle(stroke);
  if (!widthHasInk(style.width)) return [];
  const rings: number[][] = [];
  const out: RibbonOut = { verts: [], idx: [], anchorA: [], anchorB: [], anchorT: [], rings };
  for (const sub of ribbonRuns(path, stroke, style, opts, style)) {
    // A run's rings read only the vertices it emitted.
    for (const list of [out.verts, out.idx, out.anchorA, out.anchorB, out.anchorT]) list.length = 0;
    expandPolyline(sub, style, out);
  }
  if (opts.metric) for (const ring of rings) coordsOutOfMetric(ring, opts.metric);
  return rings;
}

/** The runs tessellation expands, in ribbon space. */
export function strokeRunsForTest(path: Path, stroke: Stroke, opts: StrokeOptions): readonly Polyline[] {
  const style = ribbonStyle(stroke);
  return widthHasInk(style.width) ? ribbonRuns(path, stroke, style, opts) : [];
}

/** The pieces of `path` a ribbon drawn in `style` is drawn along: flattened, trimmed, inset, and dashed. Which joins
 *  bevel for their taper is read on each whole line first, so a cut that shortens a segment keeps its joins' shape.
 *  Dashes `caps` close up are one piece (`dashPolylines`). */
function ribbonRuns(path: Path, stroke: Stroke, style: RibbonStyle, opts: StrokeOptions, caps?: RibbonStyle): RibbonPolyline[] {
  const metric = opts.metric;
  const { polylines, rectInMetric } = strokePolylines(path, stroke, style.width, opts.flattenTolerance, metric);
  for (const pl of polylines) {
    const bevels = joinBevels(pl, style);
    if (bevels) pl.bevels = bevels;
  }

  // Trim before dashing, so the dash pattern fits the visible line rather than
  // running off under a marker head.
  const ribbonSpace = metric ?? null;
  const from = rectInMetric ? ribbonSpace : null;
  let runs: Polyline[];
  let phases: number[] | undefined;
  let dashLength: number | undefined;
  if (stroke.trim !== undefined) {
    if (from) for (const pl of polylines) polylineOutOfMetric(pl, from);
    // Resolved on the authored path, whose segments a rect shifted by alignment shares.
    ({ runs, phases, dashLength } = windowRibbon(
      polylines, windowTrim(polylines, path, stroke.trim), ribbonSpace,
      opts.startInset, opts.endInset, stroke.dash !== undefined,
    ));
  } else {
    runs = polylines.flatMap((pl) => trimInSpace(pl, from, ribbonSpace, opts.startInset, opts.endInset) ?? []);
  }
  return dashPolylines(runs, stroke.dash, phases, dashLength, stroke.dashOffset, caps);
}

/** How `stroke` draws its ribbon, its `{ px }` width read at scale 1. */
export function ribbonStyle(stroke: Stroke): RibbonStyle {
  // The renderer resolves `{ px }` against the accumulated transform before it
  // gets here; a stroke that reaches the tessellator unresolved is read at
  // scale 1, matching what the ribbon cache keys it under.
  return {
    width: resolveScreenLength(stroke.width ?? 1, 1),
    join: stroke.join ?? 'miter',
    cap: stroke.cap ?? 'butt',
    miterLimit: stroke.miterLimit ?? DEFAULT_MITER_LIMIT,
    varyingThreshold: stroke.varyingWidthJoinThreshold ?? DEFAULT_VARYING_WIDTH_JOIN_THRESHOLD,
  };
}

/**
 * The polylines `stroke` is tessellated along, widths populated: `path`
 * corner-resolved and flattened in world, or, for a rect under `metric`, in
 * that metric's space (`rectInMetric`).
 */
export function strokePolylines(
  path: Path, stroke: Stroke, width: number, flattenTolerance: number | undefined, metric?: StrokeMetric,
): { polylines: Polyline[]; rectInMetric: RectPath | null } {
  // RectPath fast path for inner/outer alignment: shift the rect by half-width
  // so the ribbon's center alignment lands the stroke on the desired side of
  // the original geometric edge. Arbitrary paths handle alignment via stencil
  // clipping at the renderer level (not here).
  const rectInMetric = metric && path.kind === 'rect' ? rectIntoMetric(path, metric) : null;
  let workingPath: Path = rectInMetric ?? path;
  // A rect a metric rotates out of its axes is stroked centered, `width` being a length in the metric's space.
  const shifts = !metric || rectInMetric !== null;
  const shifted = shifts && workingPath.kind === 'rect' ? alignedRect(workingPath, stroke, width) : null;
  if (shifted) workingPath = shifted;

  // Per-point widths come first, in the space the points are in, so a trim
  // interpolates them rather than re-reading an anchor's.
  // Expanded here rather than inside `extractPolylines`, so each width moves
  // to the anchors its corner's cut leaves.
  const outline = cornerResolved(workingPath, stroke.vertexWidths);
  workingPath = outline.path;
  const { vertexWidths } = outline;
  // A rect in the metric's space is flattened there, where the edges are isotropic; any other path in world, its
  // edges judged through the metric.
  const flattening = strokeFlattening(flattenTolerance, width, vertexWidths ?? undefined, rectInMetric ? undefined : metric);
  const polylines = extractPolylines(workingPath, flattening);
  const scale: WidthScale | undefined = !metric ? undefined
    : rectInMetric ? (tx, ty) => worldWidthInMetric(metric, tx, ty)
      : (ux, uy) => worldWidthInMetricAlongWorld(metric, ux, uy);
  for (const pl of polylines) populateWidths(pl, vertexWidths, stroke.nib, width, scale);
  return { polylines, rectInMetric };
}

/** `path` with its corners cut, and `vertexWidths` (null when empty) moved to
 *  the anchors the cuts leave: what a stroke's widths are read along. `sources`
 *  gives each anchor of the cut path the anchor of `path` it came from; null when
 *  the cuts added none. */
export function cornerResolved(
  path: Path, vertexWidths: readonly VertexWidth[] | undefined,
): { path: Path; vertexWidths: readonly VertexWidth[] | null; sources: Uint32Array | null } {
  const resolved = path.kind === 'polygon' ? resolveCornersWithSources(path) : null;
  const given = vertexWidths && vertexWidths.length > 0 ? vertexWidths : null;
  const sources = resolved?.anchorSources ?? null;
  return {
    path: resolved?.path ?? path,
    vertexWidths: given && sources ? remapPerAnchor(given, sources, 1) : given,
    sources,
  };
}

/**
 * Whether the ribbon {@link tessellateStroke} builds for `stroke` on `path` is
 * already on its `align` side: centered strokes, and a rect's inner or outer
 * one of a single width and square corners, built from the rect shifted by half
 * the width (in `metric`'s space, where one is given) while
 * {@link alignedStrokeRectHolds}.
 * Anything else gets a centered ribbon, which the caller cuts to its side of
 * the path.
 */
export function ribbonAligns(path: Path, stroke: Stroke, metric?: StrokeMetric): boolean {
  if ((stroke.align ?? 'center') === 'center') return true;
  if (path.kind !== 'rect') return false;
  const rect = metric ? rectIntoMetric(path, metric) : path;
  return rect !== null && alignedRect(rect, stroke, ribbonStyle(stroke).width) !== null;
}

/**
 * `rect` shifted by half of `width` to `stroke`'s `align` side, so a centered
 * ribbon along it draws on that side of `rect`; null for a centered stroke, an
 * inner one {@link alignedStrokeRectHolds} refuses, one whose `vertexWidths`
 * or nib give its edges widths of their own, which no one shift lands, and one
 * whose corners are not mitered: a shifted rect rounds or bevels its own corner,
 * not the one a centered ribbon cut to `rect`'s side leaves.
 */
function alignedRect(rect: RectPath, stroke: Stroke, width: number): RectPath | null {
  const align = stroke.align ?? 'center';
  if (align === 'center' || stroke.nib || (stroke.vertexWidths?.length ?? 0) > 0) return null;
  const { join, miterLimit } = ribbonStyle(stroke);
  if (join !== 'miter' || pastMiterLimit(Math.SQRT2, 1, miterLimit)) return null;
  if (!alignedStrokeRectHolds(rect, align, width)) return null;
  return { kind: 'rect', ...alignedStrokeRect(rect, align, width) };
}

/** What `out` holds, as a mesh placed where `path`'s own vertices are and numbered by its authored anchors. */
export function ribbonMesh(out: RibbonOut, path: Path): Mesh {
  const mesh: Mesh = {
    vertices: new Float32Array(out.verts),
    indices: new Uint32Array(out.idx),
    anchorA: new Uint32Array(out.anchorA),
    anchorB: new Uint32Array(out.anchorB),
    anchorT: new Float32Array(out.anchorT),
    ...(path.kind === 'polygon' && path.origin ? { origin: path.origin } : {}),
  };
  return path.kind === 'polygon' ? withAuthoredAnchors(mesh, resolveCornersWithSources(path).anchorSources) : mesh;
}

/** Default `Stroke.varyingWidthJoinThreshold`. */
const DEFAULT_VARYING_WIDTH_JOIN_THRESHOLD = 1.5;

/** Whether a ribbon `width` wide has vertices to give: positive and finite.
 *  An infinite one would put NaN in every vertex its normals scale. */
export function widthHasInk(width: number): boolean {
  return width > 0 && Number.isFinite(width);
}

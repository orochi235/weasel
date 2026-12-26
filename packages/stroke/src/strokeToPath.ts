/**
 * A stroke as geometry: the region its ink covers, as a fillable path.
 *
 * The ribbon the renderer draws already has the joins, caps, dashes, and
 * marker trims. Its outline is read off the same pieces, as rings that wind
 * once round each, and their nonzero union gives the silhouette with every
 * self-overlap resolved, so the outline and the drawn stroke cannot disagree.
 */
import type { MarkerPaint, Stroke } from '@weasel-js/paint';
import {
  DEFAULT_FLATTEN_TOLERANCE, PATH_L, PATH_M, PATH_Z, fillsOpenSubpaths, invert, transformPath, type Affine, type Path,
  type PolygonPath,
} from '@weasel-js/geom';
import { pathIntersect, pathSubtract, pathUnion, ringsToPath } from '@weasel-js/geom/booleans';
import { extractPolylines } from '@weasel-js/geom/tessellate';
import { strokeInsets } from './markerInset';
import { strokeAtScale } from './strokeAtScale';
import { alignedRibbonStroke } from './alignedRibbonStroke';
import { ribbonAligns, strokeOutlineRings, widthHasInk } from './tessellate/stroke';
import type { StrokeMetric, StrokeSpaces } from './tessellate/metric';
import { headInset } from './tessellate/insets';
import { markerHeads } from './markerHeads';

/** Options for {@link strokeToPath}. */
export interface StrokeToPathOptions {
  /** Screen pixels per world unit, for a `{ px }` width or marker size.
   *  Default 1. */
  scale?: number;
  /** Flatness tolerance for curves, in the path's units. */
  flattenTolerance?: number;
  /**
   * The frame the stroke is drawn in, as the matrix taking that frame to the
   * path's coordinates: a node's `poseFrameOf`. A frame that skews or
   * stretches does the same to the stroke, as it does on the canvas. For a
   * `{ px }` width under a view that scales each axis apart, the frame is the
   * screen: the inverse of the view's scale, with `scale` left at 1.
   */
  frame?: Affine;
  /**
   * Build the ribbon in this metric's space, as `tessellateStroke`'s `metric` does: width and dash are lengths
   * there, while a trim and `vertexWidths` stay measured along the path as given. Unlike `frame`, which moves the
   * whole path, it leaves those where they were. Marker heads are not built in it.
   */
  metric?: StrokeMetric;
  /**
   * Where the ribbon and each head are built, as `tessellateStroke`'s callers pass them (`strokeSpacesOf`): a part
   * given a screen space is built in its metric, each end stopped short of its head in that head's own space, and a
   * part given none in the path's coordinates. Every `{ px }` length resolves at `scale`, so give the scale the
   * spaces' metric was split from. Takes the place of `metric`.
   */
  spaces?: StrokeSpaces;
  /**
   * Which marker heads' ink the outline holds: `'all'` (the default), or `'line'`, only the fills
   * and outlines painted in the line's own paint, for a caller drawing the rest as their own commands.
   */
  markers?: 'all' | 'line';
}

const EMPTY: PolygonPath = {
  kind: 'polygon', commands: new Uint8Array(0), coords: new Float32Array(0), fillRule: 'nonzero',
};

/**
 * The region `stroke` covers when drawn along `path`, as a path to fill:
 * width, cap, join, miter limit, dash, alignment, per-vertex widths, and
 * marker heads all included. Curves are flattened, so the result holds only
 * M/L/Z. A stroke with no width answers an empty path, and so does one drawn
 * in a `frame` that flattens it.
 */
export function strokeToPath(path: Path, stroke: Stroke, opts: StrokeToPathOptions = {}): PolygonPath {
  const { frame, ...drawn } = opts;
  if (!frame) return outlineOf(path, stroke, drawn);
  const back = invert(frame);
  if (!back) return EMPTY;
  // The outline is built in the frame, where a path unit is as short as the frame's longest stretch allows.
  const flattenTolerance = (opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE) / longestStretch(frame);
  return transformPath(outlineOf(transformPath(path, back), stroke, { ...drawn, flattenTolerance }), frame) as PolygonPath;
}

/** How far `m` stretches a unit length in the direction it stretches most: its largest singular value. */
function longestStretch(m: Affine): number {
  const [a, b, c, d] = m;
  return Math.hypot((a + d) / 2, (b - c) / 2) + Math.hypot((a - d) / 2, (b + c) / 2);
}

/**
 * `path` as the renderer fills it, flattened to `tolerance` and written as M/L/Z: its corners cut, an open contour
 * closed where the fill closes it and left out where it does not, its fill rule and origin kept. What a cut or a
 * union with the ribbon reads, so the outline meets the drawn fill's chords rather than the true curves.
 */
function asFilled(path: Path, tolerance: number | undefined): PolygonPath {
  const closesOpen = path.kind === 'rect' || fillsOpenSubpaths(path);
  const commands: number[] = [];
  const coords: number[] = [];
  for (const pl of extractPolylines(path, tolerance === undefined ? {} : { flattenTolerance: tolerance })) {
    const p = pl.points;
    if (p.length < 2 || (!pl.closed && !closesOpen)) continue;
    for (let k = 0; k < p.length; k += 2) {
      commands.push(k === 0 ? PATH_M : PATH_L);
      coords.push(p[k]!, p[k + 1]!);
    }
    commands.push(PATH_Z);
  }
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  return {
    kind: 'polygon',
    commands: Uint8Array.from(commands),
    coords: Float32Array.from(coords),
    fillRule: path.kind === 'polygon' ? path.fillRule : 'nonzero',
    ...(origin ? { origin } : {}),
  };
}

function outlineOf(path: Path, stroke: Stroke, opts: StrokeToPathOptions): PolygonPath {
  // The ribbon, the heads and the booleans all work in the path's own offsets.
  if (path.kind === 'polygon' && path.origin) {
    const { origin, ...offsets } = path;
    const out = outlineOf(offsets, stroke, opts);
    if (out.coords.length === 0) return out;
    // The outline may come back measured from an origin of its own, among the offsets.
    const own = out.origin;
    return { ...out, origin: own ? { x: origin.x + own.x, y: origin.y + own.y } : origin };
  }
  const sized = strokeAtScale(stroke, opts.scale ?? 1);
  const width = sized.width;
  if (!widthHasInk(width)) return EMPTY;
  const tolerance = opts.flattenTolerance;
  const insets = strokeInsets(sized, width);
  const align = stroke.align ?? 'center';
  // A bare `metric` is a ribbon built in it, every head in the path's coordinates.
  const spaces: StrokeSpaces = opts.spaces ?? (opts.metric ? { ribbon: { metric: opts.metric, pxPerUnit: 1 } } : {});
  const metric = spaces.ribbon?.metric;
  // A rect's aligned ribbon is built in place. Any other path gets a centered
  // ribbon twice as wide, cut to the side of the path it belongs on.
  const cut = !ribbonAligns(path, sized, metric);
  const ribbonStroke = cut ? alignedRibbonStroke(sized) : sized;
  let ribbon = ringsToPath(strokeOutlineRings(path, ribbonStroke, {
    flattenTolerance: tolerance,
    startInset: headInset(insets.start, spaces.start, spaces.ribbon),
    endInset: headInset(insets.end, spaces.end, spaces.ribbon),
    metric,
  }));
  if (cut) {
    const side = asFilled(path, tolerance);
    ribbon = align === 'inner' ? pathIntersect(ribbon, side) : pathSubtract(ribbon, side);
  }

  const heads: PolygonPath[] = [];
  const holds = (paint: MarkerPaint) => (opts.markers === 'line' ? paint === 'line' : paint !== 'none');
  for (const { entry, path: head, size, space } of markerHeads(path, sized, width, tolerance, spaces, metric)) {
    if (holds(entry.fill ?? 'line')) heads.push(asFilled(head, tolerance));
    if (entry.outline && holds(entry.outline.paint ?? 'line')) {
      // A head's outline is as wide as the head is sized, so it is built in the head's space.
      const ring = { flattenTolerance: tolerance, ...(space ? { metric: space.metric } : {}) };
      heads.push(strokeToPath(head, { width: entry.outline.width * size, cap: 'round', join: 'round' }, ring));
    }
  }
  return heads.length === 0 ? ribbon : pathUnion(ribbon, ...heads);
}

/**
 * A stroke as geometry: the region its ink covers, as a fillable path.
 *
 * The ribbon the renderer draws already has the joins, caps, dashes, and
 * marker trims. Its outline is read off the same pieces, as rings that wind
 * once round each, and their nonzero union gives the silhouette with every
 * self-overlap resolved, so the outline and the drawn stroke cannot disagree.
 */
import type { Stroke } from '@weasel-js/paint';
import { DEFAULT_FLATTEN_TOLERANCE, invert, transformPath, type Affine, type Path, type PolygonPath } from '@weasel-js/geom';
import { pathIntersect, pathSubtract, pathUnion, ringsToPath } from '@weasel-js/geom/booleans';
import { strokeInsets } from './markerInset';
import { strokeAtScale } from './strokeAtScale';
import { alignedRibbonStroke } from './alignedRibbonStroke';
import { ribbonAligns, strokeOutlineRings, widthHasInk } from './tessellate/stroke';
import type { StrokeMetric } from './tessellate/metric';
import { markerHeads } from './markerHeads';
import type { MarkerPaint } from './strokeMarkers';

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

function outlineOf(path: Path, stroke: Stroke, opts: StrokeToPathOptions): PolygonPath {
  // The ribbon, the heads and the booleans all work in the path's own offsets.
  if (path.kind === 'polygon' && path.origin) {
    const { origin, ...offsets } = path;
    const out = outlineOf(offsets, stroke, opts);
    return out.coords.length === 0 ? out : { ...out, origin };
  }
  const sized = strokeAtScale(stroke, opts.scale ?? 1);
  const width = sized.width;
  if (!widthHasInk(width)) return EMPTY;
  const tolerance = opts.flattenTolerance;
  const insets = strokeInsets(sized, width);
  const align = stroke.align ?? 'center';
  // A rect's aligned ribbon is built in place. Any other path gets a centered
  // ribbon twice as wide, cut to the side of the path it belongs on.
  const cut = !ribbonAligns(path, sized, opts.metric);
  const ribbonStroke = cut ? alignedRibbonStroke(sized) : sized;
  let ribbon = ringsToPath(strokeOutlineRings(path, ribbonStroke, {
    flattenTolerance: tolerance, startInset: insets.start, endInset: insets.end, metric: opts.metric,
  }));
  if (cut) ribbon = align === 'inner' ? pathIntersect(ribbon, path) : pathSubtract(ribbon, path);

  const heads: PolygonPath[] = [];
  const holds = (paint: MarkerPaint) => (opts.markers === 'line' ? paint === 'line' : paint !== 'none');
  for (const { entry, path: head, size } of markerHeads(path, sized, width, tolerance)) {
    if (holds(entry.fill ?? 'line')) heads.push(head);
    if (entry.outline && holds(entry.outline.paint ?? 'line')) {
      heads.push(strokeToPath(head, { width: entry.outline.width * size, cap: 'round', join: 'round' }, opts));
    }
  }
  return heads.length === 0 ? ribbon : pathUnion(ribbon, ...heads);
}

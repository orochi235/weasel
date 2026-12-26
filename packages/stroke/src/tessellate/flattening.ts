import { DEFAULT_FLATTEN_TOLERANCE } from '@weasel-js/geom';
import { widestHalfWidth, type VertexWidth } from '@weasel-js/paint';
import type { ExtractOptions } from '@weasel-js/geom/tessellate';
import type { StrokeMetric } from './metric';

/**
 * How a stroke flattens its path. Every flattened vertex is a join on edges
 * half a width out, so the edges are held to the tolerance as well as the
 * path: a bend the path's tolerance passes in 40° steps reads as facets once
 * the stroke is thick. A stroke no wider than twice the tolerance keeps the
 * fill's vertices exactly: finer ones could leave a gap between its inner edge
 * and the fill's chords, which a wider one covers.
 *
 * Under `metric` the ribbon is built in that space: `width` is a length there and each edge's normal is taken there,
 * so the edge test is judged through it, while the path is still flattened in its own coordinates and keeps the
 * fill's vertices. `vertexWidths` stay world widths.
 */
export function strokeFlattening(
  flattenTolerance: number | undefined,
  width: number,
  vertexWidths?: readonly VertexWidth[],
  metric?: StrokeMetric,
): ExtractOptions {
  const tolerance = flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE;
  const widest = widestHalfWidth(width, vertexWidths);
  if (!metric) return widest > tolerance ? { flattenTolerance, offset: widest } : { flattenTolerance };
  // An edge a length `h` out in the metric's space sits at most `h · stretch` out in world, and a world width at most
  // `stretch` times wider there: `P`'s determinant is 1, so its largest stretch is that of its inverse too.
  const stretch = largestStretch(metric);
  const own = width / 2;
  const varies = (vertexWidths?.length ?? 0) > 0;
  const inPath = varies ? Math.max(own * stretch, widest) : own * stretch;
  if (!(inPath > tolerance)) return { flattenTolerance };
  return { flattenTolerance, offset: varies ? Math.max(own, widest * stretch) : own, offsetSpace: metric };
}

/** The largest eigenvalue of `P` = [[p, q], [q, r]]. */
function largestStretch({ p, q, r }: StrokeMetric): number {
  return (p + r) / 2 + Math.hypot((p - r) / 2, q);
}

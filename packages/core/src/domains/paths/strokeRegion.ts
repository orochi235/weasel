import { strokeMetricOf, strokeSpacesOf, strokeToPath } from '@weasel-js/stroke';
import type { Affine, Path, PolygonPath, Scale2 } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';

/** How Outline Stroke and a Boolean operation counting strokes measure one. */
export interface StrokeRegionOptions {
  /** The view scale a `{ px }` width resolves against: one number, or the
   *  view's own scale per axis. Default 1. */
  scale?: number | Scale2;
  /** Flatness tolerance for curves, in the units of the frame the stroke is
   *  drawn in. */
  flattenTolerance?: number;
}

/**
 * The region `stroke` covers along the world-space `path`, outlined as the
 * canvas draws it: built in `frame`, the node's own (`poseFrameOf`, to world),
 * which skews and stretches a world-sized part with the node and measures a
 * trim along the path as the node stores it, while each `{ px }`-sized part,
 * the ribbon or a head, keeps its size and shape on screen under the frame and
 * the view's scale together, as the renderer's stroke spaces build it.
 */
export function strokeRegion(
  path: Path,
  stroke: Stroke,
  frame: Affine | null | undefined,
  { scale = 1, flattenTolerance }: StrokeRegionOptions = {},
): PolygonPath {
  const tolerance = flattenTolerance === undefined ? {} : { flattenTolerance };
  const sx = typeof scale === 'number' ? scale : scale.x;
  const sy = typeof scale === 'number' ? scale : scale.y;
  const [a, b, c, d] = frame ?? [1, 0, 0, 1];
  // The linear map from the node's frame to the screen: the frame, then the view's scale.
  const toScreen = strokeMetricOf(sx * a, sy * b, sx * c, sy * d);
  const spaces = strokeSpacesOf(stroke, toScreen.metric, () => toScreen.scale);
  return strokeToPath(path, stroke, { ...tolerance, scale: toScreen.scale, spaces, ...(frame ? { frame } : {}) });
}

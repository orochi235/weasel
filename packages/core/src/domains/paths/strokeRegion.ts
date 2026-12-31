import { headParts, headRing, strokeMetricOf, strokeSpacesOf, strokeToPath, withoutHeadsApart, type StrokeSpaces } from '@weasel-js/stroke';
import {
  boundsOfPath, DEFAULT_FLATTEN_TOLERANCE, invert, multiply, transformPath, type Affine, type Path, type PolygonPath, type Rect, type Scale2,
} from '@weasel-js/geom';
import type { Paint, Stroke } from '@weasel-js/paint';

/** How Outline Stroke and a Boolean operation counting strokes measure one. */
export interface StrokeRegionOptions {
  /** The view scale a `{ px }` width resolves against: one number, or the
   *  view's own scale per axis. Default 1. */
  scale?: number | Scale2;
  /** The full world-to-screen map for a stroke drawn through a sheared copy. */
  toScreen?: Affine;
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
  { scale = 1, toScreen, flattenTolerance }: StrokeRegionOptions = {},
): PolygonPath {
  const tolerance = flattenTolerance === undefined ? {} : { flattenTolerance };
  return strokeToPath(path, stroke, { ...tolerance, ...drawnIn(stroke, frame, scale, toScreen), ...(frame ? { frame } : {}) });
}

/**
 * {@link strokeRegion} for `local`, the outline in the node's own frame as its painter strokes it, with the region
 * in world. A rect stays a rect, so an aligned stroke is built along the shifted rect the renderer strokes, which no
 * path carried to world and back can say.
 */
export function strokeRegionOfLocal(
  local: Path,
  stroke: Stroke,
  frame: Affine | null | undefined,
  { scale = 1, toScreen, flattenTolerance = DEFAULT_FLATTEN_TOLERANCE }: StrokeRegionOptions = {},
): PolygonPath {
  const drawn = drawnIn(stroke, frame, scale, toScreen);
  if (!frame) return strokeToPath(local, stroke, { ...drawn, flattenTolerance });
  const stretch = longestStretch(frame);
  if (invert(frame) === null) return strokeToPath(local, { width: 0 });
  return transformPath(strokeToPath(local, stroke, { ...drawn, flattenTolerance: flattenTolerance / stretch }), frame) as PolygonPath;
}

/** A path a stroke paints, in world, and its paint: the line's, or that of a marker head with a paint of its own,
 *  which is placed on the head's shape in `box` before `map` turns the two into the node's frame. */
export type StrokePart =
  | { paint: 'line'; path: Path }
  | { paint: Paint; path: Path; box: Rect; map: Affine };

/**
 * {@link strokeRegionOfLocal} split by paint, back to front as the canvas draws it: the line with every head in its
 * paint, then each fill and outline of a head that has a paint of its own. A part that covers nothing is left out.
 */
export function strokePartsOfLocal(
  local: Path,
  stroke: Stroke,
  frame: Affine | null | undefined,
  { scale = 1, toScreen, flattenTolerance = DEFAULT_FLATTEN_TOLERANCE }: StrokeRegionOptions = {},
): StrokePart[] {
  if (frame && invert(frame) === null) return [];
  const parts: StrokePart[] = [];
  if (stroke.paint !== undefined) {
    const line = strokeRegionOfLocal(local, withoutHeadsApart(stroke), frame, { scale, toScreen, flattenTolerance });
    parts.push({ paint: 'line', path: line });
  }
  const tolerance = frame ? flattenTolerance / longestStretch(frame) : flattenTolerance;
  const placed = (path: Path): Path => (frame ? transformPath(path, frame, { expandCorners: true }) : path);
  for (const part of headParts(local, stroke, { ...drawnIn(stroke, frame, scale, toScreen), flattenTolerance: tolerance })) {
    if (part.paint === 'line') {
      if (stroke.paint !== undefined) parts.push({ paint: part.paint, path: placed(part.path) });
    } else {
      const { paint, path: shape, map, ring } = part;
      const inked = ring === undefined ? shape : headRing(shape, ring, tolerance);
      parts.push({ paint, path: placed(transformPath(inked, map, { expandCorners: true })), box: boundsOfPath(shape), map });
    }
  }
  return parts.filter(({ path }) => path.kind === 'rect' || path.commands.length > 0);
}

/** How far `m` stretches a unit length in the direction it stretches most. */
function longestStretch([a, b, c, d]: Affine): number {
  return Math.hypot((a + d) / 2, (b - c) / 2) + Math.hypot((a - d) / 2, (b + c) / 2);
}

/** The scale and spaces `stroke` is built with in `frame` under a view at `scale`. */
function drawnIn(
  stroke: Stroke, frame: Affine | null | undefined, scale: number | Scale2, screen?: Affine,
): { scale: number; spaces: StrokeSpaces } {
  const sx = typeof scale === 'number' ? scale : scale.x;
  const sy = typeof scale === 'number' ? scale : scale.y;
  const [a, b, c, d] = frame ?? [1, 0, 0, 1];
  // The linear map from the node's frame to the screen: the frame, then the view's scale.
  const metric = screen ? (frame ? multiply(screen, frame) : screen) : undefined;
  const toScreen = metric ? strokeMetricOf(metric[0], metric[1], metric[2], metric[3])
    : strokeMetricOf(sx * a, sy * b, sx * c, sy * d);
  return { scale: toScreen.scale, spaces: strokeSpacesOf(stroke, toScreen.metric, () => toScreen.scale) };
}

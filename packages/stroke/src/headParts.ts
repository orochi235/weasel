/**
 * The marker heads drawn apart from the stroke's outline: those with a paint of their own, in the frames, paints, and
 * order the renderer draws them (`placedMarkerCommands`).
 */
import type { MarkerPaint, MarkerRef, Paint, Stroke } from '@weasel-js/paint';
import { transformPath, type Affine, type Path, type PolygonPath } from '@weasel-js/geom';
import { markerPlacementMap, markerPlacements, markerShape, type MarkerPlacement } from './markerHeads';
import { markerOf, type MarkerEntry } from './strokeMarkers';
import { strokeAtScale } from './strokeAtScale';
import { strokeToPath, type StrokeToPathOptions } from './strokeToPath';
import { widthHasInk } from './tessellate/stroke';

/** One fill or outline of a head. */
export type HeadPart =
  /** In the line's paint and frame: `path` as placed, an outline as the region it covers. */
  | { paint: 'line'; path: Path }
  /** In a paint of the head's own: its shape unplaced, `map` placing it, stroked `ring` wide where it is an outline. */
  | { paint: Paint; path: PolygonPath; map: Affine; ring?: number };

/** How {@link headParts} builds the heads, as `strokeToPath` takes it. */
export type HeadPartsOptions = Pick<StrokeToPathOptions, 'scale' | 'flattenTolerance' | 'spaces'>;

const isOwn = (paint: MarkerPaint): boolean => paint !== 'line' && paint !== 'none';

/** What `entry`'s fill and outline are painted in, `'none'` for an outline it does not have or whose width paints nothing. */
const paintsOf = (entry: MarkerEntry): { fill: MarkerPaint; outline: MarkerPaint } => ({
  fill: entry.fill ?? 'line',
  outline: entry.outline && widthHasInk(entry.outline.width) ? entry.outline.paint ?? 'line' : 'none',
});

/** Whether `entry` draws a fill or an outline in a paint of its own, so its head is drawn apart from the stroke's
 *  outline, whole, its parts in the line's paint included, in the order the renderer paints them. */
export const headDrawnApart = (entry: MarkerEntry): boolean => Object.values(paintsOf(entry)).some(isOwn);

/** `ref`, or where its head is drawn apart, one that draws nothing and stops the line as far short. */
function insetOnly(ref: MarkerRef | undefined): MarkerRef | undefined {
  const entry = markerOf(ref);
  if (ref === undefined || !entry || !headDrawnApart(entry)) return ref;
  return { ...(typeof ref === 'string' ? { key: ref } : ref), drawing: { d: 'M0 0', fill: 'none', inset: entry.inset } };
}

/** `stroke` with the heads {@link headParts} draws left out, each end still stopping short for its own. */
export function withoutHeadsApart(stroke: Stroke): Stroke {
  const out = { ...stroke };
  for (const role of ['markerStart', 'markerMid', 'markerEnd'] as const) {
    if (out[role] !== undefined) out[role] = insetOnly(out[role]);
  }
  return out;
}

/** The region a head's outline `width` wide covers along `path`, built in `space`'s metric where one is given. */
export function headRing(path: Path, width: number, flattenTolerance?: number, space?: MarkerPlacement['space']): PolygonPath {
  return strokeToPath(path, { width, cap: 'round', join: 'round' }, {
    ...(flattenTolerance === undefined ? {} : { flattenTolerance }), ...(space ? { metric: space.metric } : {}),
  });
}

/** The parts of every head `stroke` draws apart along `path`, bottom to top; none where the stroke has no width to draw. */
export function headParts(path: Path, stroke: Stroke, { scale = 1, flattenTolerance, spaces }: HeadPartsOptions = {}): HeadPart[] {
  const sized = strokeAtScale(stroke, scale);
  if (!widthHasInk(sized.width)) return [];
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  const out: HeadPart[] = [];
  for (const at of markerPlacements(path, sized, sized.width, flattenTolerance, spaces)) {
    if (!headDrawnApart(at.entry)) continue;
    const shape = markerShape(at.entry, at.size, sized, flattenTolerance);
    const [a, b, c, d, tx, ty] = markerPlacementMap(at);
    const map: Affine = [a, b, c, d, tx + (origin?.x ?? 0), ty + (origin?.y ?? 0)];
    const placed = (): Path => transformPath(shape, map, { expandCorners: true });
    const { fill, outline } = paintsOf(at.entry);
    if (fill === 'line') out.push({ paint: fill, path: placed() });
    else if (fill !== 'none') out.push({ paint: fill, path: shape, map });
    if (!at.entry.outline || outline === 'none') continue;
    const ring = at.entry.outline.width * at.size;
    if (outline === 'line') out.push({ paint: outline, path: headRing(placed(), ring, flattenTolerance, at.space) });
    else out.push({ paint: outline, path: shape, map, ring });
  }
  return out;
}

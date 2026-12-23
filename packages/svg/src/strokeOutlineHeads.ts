/**
 * The marker heads an outlined stroke draws apart from its outline: those with a paint of their own, in the frames,
 * paints, and order the renderer draws them (`placedMarkerCommands`).
 */
import { markerOf, markerPlacementMap, markerPlacements, markerShape, strokeAtScale, widthHasInk, type MarkerEntry } from '@weasel-js/stroke';
import { strokeToPath, type MarkerPaint, type MarkerRef, type Paint, type Stroke } from '@weasel-js/core';
import { transformPath, type Path } from '@weasel-js/geom';
import type { Matrix } from './types';

/** One fill or outline of a head. */
export type HeadPart =
  /** In the line's paint and frame: `path` as placed, an outline as the region it covers. */
  | { paint: 'line'; path: Path }
  /** In a paint of the head's own: its shape unplaced, `map` placing it, stroked `ring` wide where it is an outline. */
  | { paint: Paint; path: Path; map: Matrix; ring?: number };

const isOwn = (paint: MarkerPaint): boolean => paint !== 'line' && paint !== 'none';

/** What `entry`'s fill and outline are painted in, `'none'` for an outline it does not have. */
const paintsOf = (entry: MarkerEntry): { fill: MarkerPaint; outline: MarkerPaint } => ({
  fill: entry.fill ?? 'line',
  outline: entry.outline ? entry.outline.paint ?? 'line' : 'none',
});

/** Whether `entry` draws a fill or an outline in a paint of its own, so its head is drawn apart, whole. */
const drawnApart = (entry: MarkerEntry): boolean => Object.values(paintsOf(entry)).some(isOwn);

/** `ref`, or where its head is drawn apart, one that draws nothing and stops the line as far short. */
function insetOnly(ref: MarkerRef | undefined): MarkerRef | undefined {
  const entry = markerOf(ref);
  if (ref === undefined || !entry || !drawnApart(entry)) return ref;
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

/** The parts of every head `stroke` draws apart along `path`, bottom to top; none where the stroke has no width to draw. */
export function headParts(path: Path, stroke: Stroke): HeadPart[] {
  const sized = strokeAtScale(stroke, 1);
  if (!widthHasInk(sized.width)) return [];
  const origin = path.kind === 'polygon' ? path.origin : undefined;
  const out: HeadPart[] = [];
  for (const at of markerPlacements(path, sized, sized.width, undefined)) {
    if (!drawnApart(at.entry)) continue;
    const shape = markerShape(at.entry, at.size, sized);
    const [a, b, c, d, tx, ty] = markerPlacementMap(at);
    const map: Matrix = [a, b, c, d, tx + (origin?.x ?? 0), ty + (origin?.y ?? 0)];
    const placed = (): Path => transformPath(shape, map, { expandCorners: true });
    const { fill, outline } = paintsOf(at.entry);
    if (fill === 'line') out.push({ paint: fill, path: placed() });
    else if (fill !== 'none') out.push({ paint: fill, path: shape, map });
    if (!at.entry.outline || outline === 'none') continue;
    const ring = at.entry.outline.width * at.size;
    if (outline === 'line') out.push({ paint: outline, path: strokeToPath(placed(), { width: ring, cap: 'round', join: 'round' }) });
    else out.push({ paint: outline, path: shape, map, ring });
  }
  return out;
}

/**
 * Where a node's ink is, as its painter reports it: whether its interior is
 * painted, how far a stroke reaches to either side of its silhouette, and the
 * region the two cover together.
 */
import {
  boundsOfPath, fillsOpenSubpaths, meanScale, pathToAnchors, poseFrameOf, splitByClosure, type Path, type Rect, type Scale2,
} from '@weasel-js/geom';
import { pathUnion } from '@weasel-js/geom/booleans';
import { offsetPath, strokeToPath } from '@weasel-js/stroke';
import { DEFAULT_MITER_LIMIT, type Stroke } from '@weasel-js/paint';
import { findShapeInk, findShapeSilhouette, nodeOutline, strokeRegion } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { inheritedPaintIn, type SceneNode } from '@weasel-js/core/engine';
import type { ShapeOutlineReads } from './shapeOutline';

/** One node's ink, read for one frame. */
export interface InkReach {
  silhouette: Path;
  /** The derived path the silhouette is of, and the pose whose turn it was put in world by; `null` for a
   *  silhouette the pose gives. */
  derived: { path: Path; framePose: unknown } | null;
  /** The pose the node is drawn at, in whose frame its stroke is built. */
  pose: unknown;
  /** The paint the node inherits from its containers. */
  inherited: unknown;
  /** The stroke drawn along the silhouette, when the painter says which. */
  stroke: Stroke | undefined;
  /** World units outside and inside the silhouette, a screen-pixel part taken at the view's mean scale. */
  outset: number;
  inset: number;
  /** The most world units outside it along each axis, where the view zooms the two apart. */
  farthest: { x: number; y: number };
  /** The view scale, when the ink holds a length in screen pixels. */
  pxScale: Scale2 | null;
  /** Whether any subpath is left unclosed. */
  open: boolean;
  /** Whether the silhouette's interior is painted. */
  filled: boolean;
}

/** Whether `reach` has a stroke's band, on either side of the silhouette. */
export const banded = (reach: Pick<InkReach, 'outset' | 'inset'>): boolean => reach.outset > 0 || reach.inset > 0;

/** `node`'s silhouette and the ink along it, or `null` when it has no
 *  silhouette or is an open run with no ink. */
export function inkReachOf(
  id: string, node: SceneNode<unknown, string, unknown>, reads: ShapeOutlineReads, scale: Scale2,
): InkReach | null {
  const { scene } = reads;
  const pose = reads.poseOf(id);
  const shapes = scene.shapes;
  const derivedPath = scene.derivedPathOf?.(id as NodeId, pose) ?? null;
  const derived = derivedPath && { path: derivedPath, framePose: scene.derivedFrameOf?.(id as NodeId, pose) ?? pose };
  const silhouette = derived
    ? findShapeSilhouette(node, derived.framePose, { derivedPath, shapes })
    : nodeOutline(node, pose, shapes ? { shapes } : undefined);
  if (!silhouette) return null;
  const inherited = inheritedPaintIn(scene, node);
  const mean = meanScale(scale);
  const ink = findShapeInk(node, pose, { scale: mean, shapes, derivedPath, ...(inherited === undefined ? {} : { inherited }) });
  const world = ink?.outset ?? 0, px = ink?.outsetPx ?? 0, insetPx = ink?.insetPx ?? 0;
  const open = isOpen(silhouette);
  const reach: InkReach = {
    silhouette, derived, pose, inherited, stroke: ink?.stroke, open,
    filled: (ink ? ink.filled && !ink.hollow : !open) && (!open || interiorOf(silhouette) !== null),
    outset: world + px / mean,
    inset: (ink?.inset ?? 0) + insetPx / mean,
    farthest: { x: world + px / Math.abs(scale.x), y: world + px / Math.abs(scale.y) },
    pxScale: px > 0 || insetPx > 0 ? scale : null,
  };
  return open && !reach.filled && !banded(reach) ? null : reach;
}

function isOpen(path: Path): boolean {
  return path.kind !== 'rect' && !pathToAnchors(path).closed.every(Boolean);
}

/** What a fill of `path` paints: a path that does not fill its open subpaths
 *  loses them, and is `null` with nothing else. */
function interiorOf(path: Path): Path | null {
  return path.kind === 'rect' || fillsOpenSubpaths(path) ? path : splitByClosure(path).closed;
}

/** A box holding `reach`'s ink, in world units. Generous past a stroked
 *  silhouette, to take in miters and an open run's heads. */
export function inkAreaOf({ silhouette, farthest, open, stroke }: InkReach): Rect {
  const spare = Math.max(open ? 8 : DEFAULT_MITER_LIMIT, stroke?.miterLimit ?? 0);
  return growRectBy(boundsOfPath(silhouette), { x: farthest.x * spare, y: farthest.y * spare });
}

/** `r` grown by `by.x` on its left and right, and by `by.y` above and below. */
export function growRectBy(r: Rect, by: { x: number; y: number }): Rect {
  return { x: r.x - by.x, y: r.y - by.y, width: r.width + 2 * by.x, height: r.height + 2 * by.y };
}

/** The stroke standing in for one whose painter says how far it reaches and
 *  not how: round, and as wide as the reach on each side. */
export function bandStrokeOf({ outset, inset, open }: InkReach): Stroke {
  const round = { join: 'round', cap: 'round' } as const;
  if (!open && inset <= 0) return { ...round, width: outset, align: 'outer' };
  if (!open && outset <= 0) return { ...round, width: inset, align: 'inner' };
  return { ...round, width: Math.max(outset, inset) * 2 };
}

/**
 * The region `reach`'s ink covers: its painted interior, with any open subpath
 * the fill closes closed, and its stroke's band, dashed as `'drawn'` or
 * `'unbroken'`. A shape painting neither is its silhouette. Answers the
 * silhouette itself wherever that is the region.
 */
export function inkRegionOf(reach: InkReach, dashes: 'drawn' | 'unbroken'): Path {
  const { silhouette, open, outset } = reach;
  if (!banded(reach)) {
    if (!open) return silhouette;
    const interior = interiorOf(silhouette) ?? silhouette;
    return offsetPath(interior, 0);
  }
  if (!reach.filled) return bandOf(reach, dashes);
  if (!open && outset <= 0) return silhouette;
  if (!open && ringsWhole(reach, dashes)) return offsetPath(silhouette, outset);
  return pathUnion(offsetPath(interiorOf(silhouette) ?? silhouette, 0), bandOf(reach, dashes));
}

/** Whether `reach`'s stroke runs all round a closed silhouette at one width, so the region
 *  is the silhouette grown by it. */
function ringsWhole({ stroke, pxScale }: InkReach, dashes: 'drawn' | 'unbroken'): boolean {
  if (pxScale && Math.abs(pxScale.x) !== Math.abs(pxScale.y)) return false;
  if (!stroke || (dashes === 'drawn' && stroke.dash?.length)) return !stroke;
  return [stroke.trim, stroke.markerMid, stroke.vertexWidths, stroke.nib].every((part) => part === undefined);
}

const UNIT_SCALE: Scale2 = { x: 1, y: 1 };

function bandOf(reach: InkReach, dashes: 'drawn' | 'unbroken'): Path {
  const { silhouette, stroke, pose, pxScale } = reach;
  if (stroke === undefined) return strokeToPath(silhouette, bandStrokeOf(reach));
  const { dash: _dash, ...unbroken } = stroke;
  return strokeRegion(silhouette, dashes === 'drawn' ? stroke : unbroken, poseFrameOf(pose), { scale: pxScale ?? UNIT_SCALE });
}

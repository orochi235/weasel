/**
 * Shape-following selection outlines the renderer draws from the ink itself.
 *
 * The outline is the ink grown by its width and less the ink: the selected
 * nodes' ink is drawn in the outline's paint, dilated on the GPU by the width
 * in device pixels, and the ink is then cut back out of it. Nothing is
 * traced, so a first selection, a move and an edit cost no geometry, and the
 * outline follows every join, cap and head exactly as the canvas draws them.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { dilate, viewToMat3 } from '@weasel-js/renderer';
import { boundsOfPath, growRect, invert, mat3, poseFrameOf, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import type { CommandPaint, CommandStroke } from '@weasel-js/paint';
import type { View } from '@weasel-js/core';
import { traceableReach, type InkReach, type ShapeOutlineReads } from './shapeOutline';

/** Opaque, for the cut: `destination-out` reads only its alpha. */
const CUT: CommandPaint = { kind: 'solid', color: '#000' };

/** Whether an outline drawn with `stroke` is the ink grown by its width: an
 *  unbroken ribbon on the outer side, which a dilation draws and a dash or
 *  another alignment is not. */
export function growsInk(stroke: CommandStroke): boolean {
  return !stroke.dash?.length && (stroke.align ?? 'outer') === 'outer';
}

/** The ink to grow for each of `ids` that has a shape to follow, the id each
 *  stands for, and the ids that have none. */
export function inkTraces(
  ids: readonly string[], reads: ShapeOutlineReads, scale: number,
): { reaches: InkReach[]; traced: string[]; boxed: string[] } {
  const reaches: InkReach[] = [];
  const traced: string[] = [];
  const boxed: string[] = [];
  for (const id of ids) {
    const reach = traceableReach(id, reads, scale);
    if (reach) {
      reaches.push(reach);
      traced.push(id);
    } else boxed.push(id);
  }
  return { reaches, traced, boxed };
}

/** A box holding `reach`'s ink, in world units. Generous past a stroked
 *  silhouette, to take in miters and an open run's heads. */
export function inkAreaOf(reach: InkReach): Rect {
  return growRect(boundsOfPath(reach.silhouette), reach.distance * (reach.open ? 8 : 4));
}

/**
 * Screen-space commands drawing the outline of `reaches`' ink at `stroke`'s
 * width in screen pixels, painted only inside `clip`, a world-space path,
 * when given. The nodes share one outline: where one's ink covers another's,
 * neither's outline is drawn over it.
 */
export function inkOutlineCommands(
  reaches: readonly InkReach[], stroke: CommandStroke, widthPx: number, view: View, dpr: number, clip?: Path,
): DrawCommand[] {
  if (reaches.length === 0) return [];
  const paint = stroke.paint ?? CUT;
  return [{
    kind: 'group',
    transform: viewToMat3(view),
    ...(clip ? { clip } : {}),
    isolate: true,
    children: [
      { kind: 'group', effects: dilate({ radius: widthPx * dpr }), children: reaches.map((r) => inkCommandOf(r, paint)) },
      { kind: 'group', composite: 'destination-out', children: reaches.map((r) => inkCommandOf(r, CUT)) },
    ],
  }];
}

/** `reach`'s ink as the canvas draws it, unbroken by any dash, in `paint`. */
export function inkCommandOf(reach: InkReach, paint: CommandPaint): DrawCommand {
  const { silhouette, stroke, distance, open, pose } = reach;
  const fill = open ? {} : { fill: { paint } };
  if (stroke === undefined) {
    // The painter says how far its ink reaches and not how: a round band that far.
    const band: CommandStroke | null = distance > 0 ? { paint, width: distance * 2, join: 'round', cap: 'round' } : null;
    return { kind: 'path', path: silhouette, ...fill, ...(band ? { stroke: band } : {}) };
  }
  const { dash: _dash, paint: _paint, ...unbroken } = stroke;
  const drawn: CommandStroke = { ...unbroken, paint };
  // A world-unit stroke is drawn in the node's own frame, which a stretch or skew changes it with.
  const frame = typeof stroke.width === 'number' ? poseFrameOf(pose) : null;
  const back = frame && !isSimilarity(frame) ? invert(frame) : null;
  if (!frame || !back) return { kind: 'path', path: silhouette, ...fill, stroke: drawn };
  return {
    kind: 'group',
    transform: mat3.fromAffine(frame),
    children: [{ kind: 'path', path: transformPath(silhouette, back), ...fill, stroke: drawn }],
  };
}

/** Whether `m` keeps every width as it is up to one scale, so a stroke drawn
 *  outside it is the stroke drawn in it. */
function isSimilarity(m: Affine): boolean {
  const [a, b, c, d] = m;
  const eps = 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const rotates = Math.abs(a - d) <= eps && Math.abs(b + c) <= eps;
  const reflects = Math.abs(a + d) <= eps && Math.abs(b - c) <= eps;
  return (rotates || reflects) && Math.abs(a * a + b * b - 1) <= 1e-9;
}

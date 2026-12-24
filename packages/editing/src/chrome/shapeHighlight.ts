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
import { dilate, DILATE_MAX_RADIUS, viewToMat3 } from '@weasel-js/renderer';
import { invert, mat3, poseFrameOf, transformPath, type Affine, type Path, type Scale2 } from '@weasel-js/geom';
import type { CommandPaint, CommandStroke } from '@weasel-js/paint';
import type { View } from '@weasel-js/core';
import { banded, bandStrokeOf, type InkReach } from './inkReach';
import { maskedOutlineCommands, type OutlineMask } from './outlineMask';
import { traceableReach, type ShapeOutlineReads } from './shapeOutline';

/** Opaque, for the cut: `destination-out` reads only its alpha. */
const CUT: CommandPaint = { kind: 'solid', color: '#000' };

/**
 * Whether a dilation draws an outline in `stroke`, `widthPx` screen pixels
 * wide: one unbroken ribbon of one width and paint on the outer side, turning
 * corners round, no wider than a dilation reaches. Any other is traced. A
 * stroke that names no join takes the round one.
 */
export function growsInk(stroke: CommandStroke, widthPx: number, dpr: number): boolean {
  const { dash, align, trim, join, miterLimit, markerStart, markerMid, markerEnd, vertexColors, vertexWidths, nib } = stroke;
  return widthPx * dpr <= DILATE_MAX_RADIUS
    && !dash?.length
    && (align ?? 'outer') === 'outer'
    && (join === 'round' || (join === undefined && miterLimit === undefined))
    && [trim, markerStart, markerMid, markerEnd, vertexColors, vertexWidths, nib].every((part) => part === undefined);
}

/** The ink to grow for each of `ids` that has a shape to follow, the id each
 *  stands for, and the ids that have none. */
export function inkTraces(
  ids: readonly string[], reads: ShapeOutlineReads, scale: Scale2,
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

/**
 * Screen-space commands drawing the outline of `reaches`' ink at `stroke`'s
 * width in screen pixels, each masked by the clips at its index in `mask`.
 * The nodes share one outline: where one's ink covers another's, neither's
 * outline is drawn over it, faint or not, so the mask clips what is grown and
 * every node's ink is cut from the whole.
 */
export function inkOutlineCommands(
  reaches: readonly InkReach[], stroke: CommandStroke, widthPx: number, view: View, dpr: number, mask?: OutlineMask,
): DrawCommand[] {
  if (reaches.length === 0) return [];
  const paint = stroke.paint ?? CUT;
  const effects = dilate({ radius: widthPx * dpr });
  const grow = (which: readonly number[], clip?: Path): DrawCommand[] => (which.length === 0 ? [] : [{
    kind: 'group', effects, ...(clip ? { clip } : {}), children: which.map((i) => inkCommandOf(reaches[i]!, paint)),
  }]);
  return [{
    kind: 'group',
    transform: viewToMat3(view),
    isolate: true,
    children: [
      ...maskedOutlineCommands(reaches.length, grow, mask),
      { kind: 'group', composite: 'destination-out', children: reaches.map((r) => inkCommandOf(r, CUT)) },
    ],
  }];
}

/** `reach`'s ink as the canvas draws it, unbroken by any dash, in `paint`: its
 *  silhouette for a shape with neither a fill nor a stroke. */
export function inkCommandOf(reach: InkReach, paint: CommandPaint): DrawCommand {
  const { silhouette, stroke, pose } = reach;
  const fill = reach.filled || !banded(reach) ? { fill: { paint } } : {};
  if (!banded(reach)) return { kind: 'path', path: silhouette, ...fill };
  if (stroke === undefined) return { kind: 'path', path: silhouette, ...fill, stroke: { ...bandStrokeOf(reach), paint } };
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

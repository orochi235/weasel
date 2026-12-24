/** Where an outline command's paints land: a `'bounds'` paint is fractions of the box it was drawn on, and the path it
 *  goes to has another. */
import { boundsOfPath, invert, transformPath, type Path, type Rect } from '@weasel-js/geom';
import type { Paint } from '@weasel-js/paint';
import { type NodeId, type PaintedPath, paintToBoundsUnits, paintToLocalUnits } from '@weasel-js/core';
import type { CreateOutlinesAdapter } from './createOutlines';

/** The box of a world-space path in the frame node `id` draws in, which the path made from it is stored in. */
export function boxInFrameOf(adapter: Pick<CreateOutlinesAdapter, 'getStrokeFrame'>, id: NodeId): (path: Path) => Rect {
  const frame = adapter.getStrokeFrame?.(id);
  const back = frame ? invert(frame) : null;
  return (path) => boundsOfPath(back ? transformPath(path, back, { expandCorners: true }) : path);
}

/** `paint`, drawn on box `from`, as a path with box `to` wears it to look the same. Only a `'bounds'` paint changes. */
export function paintOnBox(paint: Paint, from: Rect, to: Rect): Paint {
  const placed = paintToLocalUnits(paint, from);
  return placed === paint ? paint : paintToBoundsUnits(placed, to);
}

/** `part` with its paints, drawn on box `from`, moved to its own box `to`. */
export function partOnBox(part: PaintedPath, from: Rect, to: Rect): PaintedPath {
  const moved = <T extends { paint?: Paint }>(p: T): T => (p.paint ? { ...p, paint: paintOnBox(p.paint, from, to) } : p);
  return { ...part, ...(part.fill ? { fill: moved(part.fill) } : {}), ...(part.stroke ? { stroke: moved(part.stroke) } : {}) };
}

/** Where an outline command's paints land: a `'bounds'` paint is fractions of the box it was drawn on, and the path it
 *  goes to has another. */
import { boundsOfPath, invert, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import type { Paint } from '@weasel-js/paint';
import { type PaintedPath } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { paintToBoundsUnits, paintToLocalUnits, placedPaintThrough } from '@weasel-js/renderer';
import type { CreateOutlinesAdapter } from './createOutlines';

/** A world-space path taken into the frame node `id` draws in, which a path made from the node is stored in. */
export function intoFrameOf(adapter: Pick<CreateOutlinesAdapter, 'getStrokeFrame'>, id: NodeId): (path: Path) => Path {
  const frame = adapter.getStrokeFrame?.(id);
  const back = frame ? invert(frame) : null;
  return (path) => (back ? transformPath(path, back, { expandCorners: true }) : path);
}

/** `paint`, drawn on box `from`, as a path with box `to` wears it to look the same. Only a `'bounds'` paint changes. */
function paintOnBox(paint: Paint, from: Rect, to: Rect): Paint {
  const placed = paintToLocalUnits(paint, from);
  return placed === paint ? paint : paintToBoundsUnits(placed, to);
}

/** `paint`, drawn on box `from` and turned with it by `map`, as a path with box `to` wears it to look the same. */
export function turnedPaintOnBox(paint: Paint, from: Rect, map: Affine, to: Rect): Paint {
  const placed: Paint = paintToLocalUnits(paint, from);
  return 'units' in placed && placed.units === 'local' ? paintToBoundsUnits(placedPaintThrough(placed, map), to) : paint;
}

/** `part` with its paints, drawn on box `from`, moved to its own box, read in the frame `into` takes it to. */
export function partOnItsBox(part: PaintedPath, from: Rect, into: (path: Path) => Path): PaintedPath {
  const to = boundsOfPath(into(part.path));
  const moved = <T extends { paint?: Paint }>(p: T): T => (p.paint ? { ...p, paint: paintOnBox(p.paint, from, to) } : p);
  return { ...part, ...(part.fill ? { fill: moved(part.fill) } : {}), ...(part.stroke ? { stroke: moved(part.stroke) } : {}) };
}

import { boundsOfPath, invert, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { type PathPaint } from '@weasel-js/core';
import { paintToBoundsUnits, paintToLocalUnits, placedPaintThrough } from '@weasel-js/renderer';
import { pathSubtract, pathIntersect } from '@weasel-js/geom/booleans';
import type { Paint } from '@weasel-js/paint';
import type { BooleanEntry, BooleanPreviewPiece, BooleansReads } from './booleans';

/** `paint` restated for a shape bounded by `to`, drawn where it was on one bounded by `from`. A paint that does not
 *  depend on its shape's bounds comes back as it was. */
export function paintOnBox(paint: Paint, from: Rect, to: Rect): Paint {
  const placed = paintToLocalUnits(paint, from);
  return placed === paint ? paint : paintToBoundsUnits(placed, to);
}

const relative = (paint: Paint | undefined): boolean => !!paint && 'units' in paint && paint.units === 'bounds';

function localBounds(path: Path, back: Affine | null): Rect {
  return boundsOfPath(back ? transformPath(path, back, { expandCorners: true }) : path);
}

export function paintForPiece(adapter: BooleansReads, { id, operand }: BooleanEntry, path: Path): PathPaint | undefined {
  const paint = operand.paint ?? adapter.getPaint?.(id);
  if (!paint || (!relative(paint.fill?.paint) && !relative(paint.stroke?.paint))) return operand.paint;
  const frame = adapter.getStrokeFrame?.(id);
  const back = frame ? invert(frame) : null;
  const local = adapter.getLocalPath?.(id);
  const from = operand.paintBox ?? (local ? boundsOfPath(local) : adapter.getOutline?.(id)?.paintBox ?? localBounds(operand.path, back));
  const to = localBounds(path, back);
  const map = operand.paintMap;
  const moved = <T extends { paint?: Paint }>(p: T): T => {
    if (!p.paint || !relative(p.paint)) return p;
    const placed = map
      ? paintToBoundsUnits(placedPaintThrough(paintToLocalUnits(p.paint, from), map), to)
      : paintOnBox(p.paint, from, to);
    return { ...p, paint: placed };
  };
  return { fill: paint.fill ? moved(paint.fill) : null, ...(paint.stroke && { stroke: moved(paint.stroke) }) };
}

export function paintedPiece(adapter: BooleansReads, entry: BooleanEntry, path: Path): BooleanPreviewPiece {
  const paint = paintForPiece(adapter, entry, path);
  return { path, sourceId: entry.id, ...(paint && { paint }) };
}

export function splitPiece(adapter: BooleansReads, entry: BooleanEntry, path: Path, extend = false): BooleanPreviewPiece[] {
  const { id, operand } = entry;
  if (!operand.parts) return [paintedPiece(adapter, entry, path)];
  const pieces = operand.parts.flatMap((part) => {
    const cut = pathIntersect(path, part.path);
    if (cut.commands.length === 0) return [];
    const { fill, stroke, paintBox, paintMap } = part;
    return [paintedPiece(adapter, { id, operand: { path: part.path, paint: { fill, stroke }, paintBox, paintMap } }, cut)];
  });
  if (extend) {
    const outside = pathSubtract(path, operand.path);
    if (outside.commands.length > 0) pieces.unshift(paintedPiece(adapter, entry, outside));
  }
  return pieces;
}

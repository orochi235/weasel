import { boundsOfPath, invert, transformPath, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { paintToBoundsUnits, paintToLocalUnits, type PathPaint } from '@weasel-js/core';
import type { Paint } from '@weasel-js/paint';
import type { BooleanEntry, BooleansReads } from './booleans';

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
  const from = local ? boundsOfPath(local) : adapter.getOutline?.(id)?.paintBox ?? localBounds(operand.path, back);
  const to = localBounds(path, back);
  const moved = <T extends { paint?: Paint }>(p: T): T => p.paint ? { ...p, paint: paintOnBox(p.paint, from, to) } : p;
  return { fill: paint.fill ? moved(paint.fill) : null, ...(paint.stroke && { stroke: moved(paint.stroke) }) };
}

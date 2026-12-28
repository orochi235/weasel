import type { Path } from '@weasel-js/core/math';
import { PATH_M, forEachSegment, pathCommandCoordCount, pathFromD, transformPath } from '@weasel-js/geom';
import type { Bounds, OutlineDef } from './types';

/** Whether some segment of `path` leaves the point it starts at. */
function draws(path: Path): boolean {
  if (path.kind !== 'polygon') return true;
  const { commands, coords } = path;
  let drawn = false;
  forEachSegment(commands, coords, (cmd, at, penX, penY) => {
    if (cmd === PATH_M) return true;
    const count = pathCommandCoordCount(cmd);
    if (count === undefined) return;
    for (let i = at; i < at + count; i += 2) {
      if (coords[i] !== penX || coords[i + 1] !== penY) drawn = true;
    }
    return !drawn;
  }, { x: 0, y: 0 });
  return drawn;
}

/** Parse unit-square path data, reporting each command that does not parse and a path that draws nothing.
 *  Returns whether it reported anything, beside the path. */
export function parseUnitD(d: string, onProblem?: (message: string) => void): { path: Path; ok: boolean } {
  let ok = true;
  const path = pathFromD(d, (message) => {
    ok = false;
    onProblem?.(message);
  });
  if (!draws(path)) {
    ok = false;
    onProblem?.('it draws nothing');
  }
  return { path, ok };
}

/** An ellipse as two closed arcs, in path data. */
export const ringD = (cx: number, cy: number, rx: number, ry = rx): string =>
  `M${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}Z`;

const strictD = (d: string, what: string): Path => parseUnitD(d, (message) => {
  throw new Error(`outlineFromD: ${what} ${JSON.stringify(d)} does not parse or draws nothing: ${message}`);
}).path;

const unitMatrix = (b: Bounds): [number, number, number, number, number, number] =>
  [b.width, 0, 0, b.height, b.x, b.y];

/** An outline from SVG path data in a unit square — `(0, 0)` the box's
 *  top-left, `(1, 1)` its bottom-right — stretched over each node's bounds.
 *  `content` is in the same unit square. Throws on path data that does not parse or draws nothing, and on a
 *  `content` with no area or reaching outside the unit square. */
export function outlineFromD(d: string, opts: { detail?: string; content?: Bounds } = {}): OutlineDef {
  const path = strictD(d, 'path data');
  const detail = opts.detail === undefined ? undefined : strictD(opts.detail, 'detail');
  const { x, y, width, height } = opts.content ?? { x: 0, y: 0, width: 1, height: 1 };
  const unit = { x, y, width, height };
  if (!(unit.width > 0 && unit.height > 0 && Number.isFinite(unit.width) && Number.isFinite(unit.height))) {
    throw new RangeError(`outlineFromD: content must have a finite, positive width and height, not ${unit.width}×${unit.height}`);
  }
  const EPS = 1e-9;
  if (!(unit.x >= -EPS && unit.y >= -EPS && unit.x + unit.width <= 1 + EPS && unit.y + unit.height <= 1 + EPS)) {
    throw new RangeError(
      `outlineFromD: content must lie inside the unit square, not ${unit.width}×${unit.height} at (${unit.x}, ${unit.y})`,
    );
  }
  return {
    path: (b) => transformPath(path, unitMatrix(b)),
    ...(detail ? { detail: (b: Bounds) => transformPath(detail, unitMatrix(b)) } : {}),
    content: (b) => ({
      x: b.x + unit.x * b.width,
      y: b.y + unit.y * b.height,
      width: unit.width * b.width,
      height: unit.height * b.height,
    }),
    boxForContent: (c: Pick<Bounds, 'width' | 'height'>) => ({ width: c.width / unit.width, height: c.height / unit.height }),
  };
}

import type { Path, PolygonPath } from '../path';
import type { Point } from '../paths/cubicMath';
import { coordsFrom, originFor } from '../paths/pathOrigin';
import type { Subpath } from './contours';
import { pathCommands } from './cutRegions';

export interface SnipRun extends Subpath {
  start: Point | undefined;
  end: Point | undefined;
}

export interface PreparedSnip {
  run: SnipRun;
  cmds: number[];
  xs: number[];
  origin: Point | undefined;
}

export function prepareRun(run: SnipRun): PreparedSnip {
  const { cmds, xs } = pathCommands([run]);
  return { run, cmds, xs, origin: originFor(xs) };
}

type Axis = 'x' | 'y';
const axes = ['x', 'y'] as const;
const step32 = (value: number) => 2 ** (Math.floor(Math.log2(Math.max(Math.abs(value), 2 ** -126))) - 23);
const snap = (value: number, step: number) => {
  const units = value / step;
  return Number.isFinite(units) ? Math.round(units) * step : value;
};

/** Pick one representable point per crossing across all of the frames that write it. */
export function alignSnipFrames(pieces: readonly PreparedSnip[]): void {
  interface Endpoint { piece: PreparedSnip; offset: number }
  const crossings = new Map<Point, { grid: Point; endpoints: Endpoint[] }>();
  const add = (pt: Point | undefined, piece: PreparedSnip, offset: number) => {
    if (!pt) return;
    const crossing = crossings.get(pt) ?? { grid: { x: 0, y: 0 }, endpoints: [] };
    crossing.endpoints.push({ piece, offset });
    crossings.set(pt, crossing);
  };
  for (const piece of pieces) {
    add(piece.run.start, piece, 0);
    add(piece.run.end, piece, piece.xs.length - 2);
  }
  for (const axis of axes) alignAxis(axis);
  function alignAxis(axis: Axis): void {
    let shifted: boolean;
    do {
      shifted = false;
      for (const [pt, { grid, endpoints }] of crossings) {
        for (const { piece } of endpoints) {
          setAxis(grid, axis, Math.max(along(grid, axis), step32(along(pt, axis) - along(piece.origin, axis))));
        }
        // Whole-unit origins already align with every finer grid.
        if (along(grid, axis) <= 1) continue;
        for (const { piece } of endpoints) {
          const origin = piece.origin;
          if (!origin) continue;
          const aligned = snap(along(origin, axis), along(grid, axis));
          if (aligned !== along(origin, axis)) { shifted = true; setAxis(origin, axis, aligned); }
        }
      }
    } while (shifted);
    const coordinate = axis === 'x' ? 0 : 1;
    for (const [pt, { grid, endpoints }] of crossings) {
      const rounded = snap(along(pt, axis), along(grid, axis));
      for (const { piece, offset } of endpoints) piece.xs[offset + coordinate] = rounded;
    }
  }
}

const along = (point: Point | undefined, axis: Axis): number => (axis === 'x' ? point?.x : point?.y) ?? 0;

function setAxis(point: Point, axis: Axis, value: number): void {
  if (axis === 'x') point.x = value;
  else point.y = value;
}

export function writeSnip({ cmds, xs, origin }: PreparedSnip, like: Path): PolygonPath {
  return {
    kind: 'polygon', commands: Uint8Array.from(cmds), coords: coordsFrom(origin, xs),
    fillRule: like.kind === 'polygon' ? like.fillRule : 'nonzero',
    ...(like.kind === 'polygon' && like.openFill !== undefined ? { openFill: like.openFill } : {}),
    ...(origin ? { origin } : {}),
  };
}

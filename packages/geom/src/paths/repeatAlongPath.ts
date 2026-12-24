/**
 * Copies of a shape placed along a path, laid as items of a run by
 * `placeAlongRun`: the stations they sit at, and the copies themselves.
 */
import { multiply, rotate, translate } from '../affine';
import type { Path } from '../path';
import { pathShape } from '../track/path';
import { endHair, placeAlongRun } from '../track/place';
import { trackRun } from '../track/run';
import { boundsOfPath } from './bounds';
import type { Point } from './cubicMath';
import { transformPath } from './transformPath';
import { wrapPositive } from '../angle';

/** How copies are laid along a path. Each copy is an item as long, along the
 *  path, as the shape is wide. */
export interface RepeatAlongPathOptions {
  /**
   * How many copies. With no `spacing`, or 0, they spread evenly over the whole
   * path — the first starting at its start and the last ending at its end on
   * an open one, evenly round a closed one — and the default is 5; copies wider
   * than an open path, a lone one included, all sit at its middle. With a `spacing`, it caps the run;
   * unset, as many as fit. A count that is not a finite number counts as
   * unset. At most {@link MAX_COPIES} are placed, with a warning past it.
   */
  count?: number;
  /** Space along the path between one copy's end and the next one's start.
   *  `Infinity` leaves room for one copy on an open path and none round a closed one. */
  spacing?: number;
  /** Where a run shorter than the path sits on it. Default `'start'`. */
  align?: 'start' | 'center' | 'end';
  /** Slide every copy this far along the path. On an open path a copy slid
   *  wholly off either end is dropped; round a closed one it wraps. Default 0. */
  offset?: number;
  /** Turn each copy to the path's heading where it sits. Default `true`. */
  orient?: boolean;
  /** Curve flattening tolerance for measuring the path. Default 0.5. */
  flattenTolerance?: number;
  /** The box each copy is centered and sized by, so several shapes repeated
   *  with one box move as one. Default the shape's own bounds. */
  frame?: { x: number; y: number; width: number; height: number };
}

/** Where one copy sits. */
export interface RepeatStation {
  point: Point;
  /** The path's heading there, radians clockwise from +X in a y-down frame. */
  angle: number;
  /** Arc length from the path's start. */
  distance: number;
}

/** The stations copies `size` long along the path sit at along `path`, in
 *  order. Empty for a path with no points. */
export function stationsAlongPath(path: Path, opts: RepeatAlongPathOptions = {}, size = 0): RepeatStation[] {
  const shape = pathShape(path, opts.flattenTolerance === undefined ? {} : { flattenTolerance: opts.flattenTolerance });
  if (shape === null) return [];
  const { length: L } = shape;
  const closed = shape.closed && L > 0;
  const { n, gap, stacked, lead } = layout(L, closed, Math.max(size, 0), opts);
  if (n === 0) return [];
  const align = stacked ? 'center' : opts.align ?? 'start';
  const at = align === 'start' ? 0 : align === 'end' ? L : L / 2;
  const run = trackRun(shape, 0, 1, { side: 'path' });
  // A capped run keeps its first copies where the whole run would have put them, so it is laid from its start.
  const placing = lead === undefined ? { align, at } : { align: 'start' as const, at: at - lead };
  const places = placeAlongRun(run, new Array<number>(n).fill(size), { gap, ...placing, offset: -(opts.offset ?? 0), wrap: closed });
  return places.filter((p) => p.clipped !== 'past').map(({ point, tangent, center }) => ({
    point,
    angle: Math.atan2(tangent.y, tangent.x),
    distance: closed ? wrapPositive(center, L) : center,
  }));
}

/** The most copies {@link stationsAlongPath} places: a run that would hold
 *  more is cut to this many, with a warning. */
export const MAX_COPIES = 100_000;

/** How many copies `size` long go on a path `L` long, the gap between each
 *  two, and whether an even spread is stacked at the middle, being wider than the path.
 *  A run cut at {@link MAX_COPIES} also says how far its align point sits past its start, uncut. */
function layout(
  L: number, closed: boolean, size: number, opts: RepeatAlongPathOptions,
): { n: number; gap: number; stacked: boolean; lead?: number } {
  const { n, gap, stacked = false } = uncapped(L, closed, size, opts);
  if (n <= MAX_COPIES) return { n, gap, stacked };
  console.warn(`stationsAlongPath: ${n} copies is past the ${MAX_COPIES} it places; placing the first ${MAX_COPIES}`);
  if (stacked) return { n: MAX_COPIES, gap, stacked };
  const align = opts.align ?? 'start';
  const whole = n * size + (n - 1) * gap;
  return { n: MAX_COPIES, gap, stacked, lead: align === 'start' ? 0 : align === 'end' ? whole : whole / 2 };
}

function uncapped(L: number, closed: boolean, size: number, opts: RepeatAlongPathOptions): { n: number; gap: number; stacked?: boolean } {
  const { spacing } = opts;
  const count = Number.isFinite(opts.count) ? opts.count : undefined;
  if (spacing === undefined || !(spacing > 0)) {
    const n = Math.max(Math.floor(count ?? 5), 0);
    if (closed) return { n, gap: n > 0 ? L / n - size : 0 };
    if (n > 0 && size > L) return { n, gap: -size, stacked: true };
    return { n, gap: n > 1 ? (L - n * size) / (n - 1) : 0 };
  }
  const hair = endHair(L);
  const fit = spacing === Infinity
    ? (!closed && size <= L + hair ? 1 : 0)
    : Math.max(Math.floor((closed ? L + hair : L + spacing + hair) / (size + spacing)), 0);
  return { n: Math.max(Math.min(count === undefined ? fit : Math.floor(count), fit), 0), gap: spacing };
}

/**
 * Copies of `shape`, each centered on a station along `path` — its bounding
 * box's middle on the path — and, with `orient`, turned to the heading
 * there. The shape's own +X runs along the path, and its width is its length
 * along it.
 */
export function repeatAlongPath(shape: Path, path: Path, opts: RepeatAlongPathOptions = {}): Path[] {
  const box = opts.frame ?? boundsOfPath(shape);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const orient = opts.orient ?? true;
  return stationsAlongPath(path, opts, box.width).map(({ point, angle }) => {
    const toOrigin = translate(-cx, -cy);
    const place = translate(point.x, point.y);
    const m = orient ? multiply(place, multiply(rotate(angle), toOrigin)) : multiply(place, toOrigin);
    return transformPath(shape, m);
  });
}

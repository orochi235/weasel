/** The most a search window grows to: everything a route may have to go around, with room past it. */
import { growRect, unionRects } from '@weasel-js/geom';
import { finiteBox } from './grid';
import { inflatedBox } from './obstacles';
import type { AvoidInput, AvoidObstacle, Box, ResolvedAvoidOptions } from './types';

/** The options a search limit reads. */
export type LimitOptions = Pick<ResolvedAvoidOptions, 'clearance' | 'labelClearance' | 'margin'>;

/** What each of `obstacles` needs of the limit: its inflated box, which routes go around, with the margin's room past
 *  it. One whose box is not finite, a degenerate pose's, needs none: it would put the limit where no window reaches. */
const rooms = (obstacles: readonly AvoidObstacle[], { clearance, labelClearance, margin }: LimitOptions): Box[] =>
  obstacles.filter((o) => finiteBox(o.box)).map((o) => growRect(inflatedBox(o, clearance, labelClearance), 2 * margin));

/** `limit` with room for `obstacles` that have moved, or joined, since it was made. */
export const limitWith = (limit: Box, obstacles: readonly AvoidObstacle[], options: LimitOptions): Box =>
  unionRects([limit, ...rooms(obstacles, options)])!;

/** The box every search window for `input` may grow to. */
export function limitOf(input: AvoidInput, options: LimitOptions): Box {
  const boxes = rooms(input.obstacles, options);
  const { margin } = options;
  const take = ({ x, y }: { x: number; y: number }) => {
    if (Number.isFinite(x) && Number.isFinite(y)) boxes.push({ x: x - 2 * margin, y: y - 2 * margin, width: 4 * margin, height: 4 * margin });
  };
  for (const e of input.edges) {
    for (const p of [...e.from.ports, ...e.to.ports]) take(p.point);
    for (const w of e.waypoints ?? []) take(w);
  }
  return unionRects(boxes) ?? { x: 0, y: 0, width: 0, height: 0 };
}

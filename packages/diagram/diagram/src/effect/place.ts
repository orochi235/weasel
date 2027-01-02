import type { Vec2 } from '@weasel-js/core/math';
import type { Rect } from '@weasel-js/geom';

/** Space kept between a placed box and its neighbors, and inside the view's edge. */
export const PLACE_GAP = 24;

const clear = (x: number, y: number, size: { width: number; height: number }, boxes: readonly Rect[]) =>
  boxes.every((b) => x >= b.x + b.width + PLACE_GAP || x + size.width + PLACE_GAP <= b.x
    || y >= b.y + b.height + PLACE_GAP || y + size.height + PLACE_GAP <= b.y);

/**
 * The top-left for a box `size` big that nothing has placed: the topmost spot,
 * and the leftmost of those, that keeps `PLACE_GAP` from every box and from the
 * view's edge. Where the view has no such spot, or there is no view, it goes
 * right of the rightmost box, level with that box's top.
 *
 * The topmost free spot lies at the view's top or `PLACE_GAP` below a box, and
 * the leftmost one at a height lies at the view's left or `PLACE_GAP` right of
 * a box, so those are the only spots tried: any free stretch, however narrow,
 * is found, and far from the origin no step falls below the spacing of floats.
 */
export function freeSpot(boxes: readonly Rect[], size: { width: number; height: number }, view: Rect | null): Vec2 {
  if (view !== null) {
    const left = view.x + PLACE_GAP;
    const top = view.y + PLACE_GAP;
    const right = view.x + view.width - PLACE_GAP - size.width;
    const bottom = view.y + view.height - PLACE_GAP - size.height;
    const within = (lo: number, hi: number, at: readonly number[]) =>
      [...new Set(at)].filter((v) => v >= lo && v <= hi).sort((a, b) => a - b);
    const xs = within(left, right, [left, ...boxes.map((b) => b.x + b.width + PLACE_GAP)]);
    for (const y of within(top, bottom, [top, ...boxes.map((b) => b.y + b.height + PLACE_GAP)])) {
      const x = xs.find((at) => clear(at, y, size, boxes));
      if (x !== undefined) return { x, y };
    }
  }
  if (boxes.length === 0) return { x: (view?.x ?? 0) + PLACE_GAP, y: (view?.y ?? 0) + PLACE_GAP };
  const last = boxes.reduce((a, b) => (b.x + b.width > a.x + a.width ? b : a));
  return { x: last.x + last.width + PLACE_GAP, y: last.y };
}

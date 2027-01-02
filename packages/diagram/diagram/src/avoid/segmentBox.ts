import type { Point as Vec2 } from '@weasel-js/geom';
import type { Box } from './types';

const EPS = 1e-6;

/** Whether the segment crosses the box interior. */
export function entersBox(a: Vec2, b: Vec2, box: Box): boolean {
  let start = 0;
  let end = 1;
  for (const [from, to, min, max] of [
    [a.x, b.x, box.x + EPS, box.x + box.width - EPS],
    [a.y, b.y, box.y + EPS, box.y + box.height - EPS],
  ] as const) {
    if (min >= max) return false;
    if (from === to) {
      if (from <= min || from >= max) return false;
      continue;
    }
    const first = (min - from) / (to - from);
    const last = (max - from) / (to - from);
    start = Math.max(start, Math.min(first, last));
    end = Math.min(end, Math.max(first, last));
  }
  return start < end;
}

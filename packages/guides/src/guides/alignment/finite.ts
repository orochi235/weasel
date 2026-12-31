import { axisAlignedBounds } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';

/** Whether every coordinate of `b` is finite: a box that is not offers no line and no gap, since its edges compare
 *  with nothing and would scramble every sort it joins. */
export function isFiniteBox(b: Bounds): boolean {
  return Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.width) && Number.isFinite(b.height);
}

/** The box `b` covers as drawn (`axisAlignedBounds`): a turned or transformed box's axis-aligned extent, a flipped
 *  one made positive. Null for a box that is not finite, before or after: the corner walk can turn a NaN into an
 *  infinity. */
export function coveredBox(b: Bounds): Bounds | null {
  if (!isFiniteBox(b)) return null;
  const out = axisAlignedBounds(b);
  return isFiniteBox(out) ? out : null;
}

/** Each of `boxes` that is finite, as the box it covers ({@link coveredBox}). */
export function coveredBoxes(boxes: readonly Bounds[]): Bounds[] {
  const out: Bounds[] = [];
  for (const b of boxes) {
    const c = coveredBox(b);
    if (c !== null) out.push(c);
  }
  return out;
}

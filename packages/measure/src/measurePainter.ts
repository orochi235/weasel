import { polylineFromPoints, type Scale2, standoff } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { isRectPose, type NodeShapeEntry } from '@weasel-js/core';
import { measureEndsOf, type MeasurePoint } from './measurement';

/** What a measurement is drawn in. A measurement is part of the document, like any node's paint, so it
 *  does not follow the theme, and neither do the draft and handles drawn over it. */
export const MEASURE_COLOR = '#1f8fff';

/** Screen-px half-length of the tick across each end of a measurement. */
export const MEASURE_TICK_PX = 5;

/**
 * A measurement's line and a tick across each end, as the measure painter
 * and the measurements layer draw it. `scale` is the view's zoom on each
 * axis, screen pixels per world unit, so the ticks keep their screen length
 * and stand perpendicular to the line as it lands on screen at any zoom,
 * equal or not; the layer, drawing screen points, gives 1 on both.
 */
export function measureDrawCommands(start: MeasurePoint, end: MeasurePoint, scale: Scale2): DrawCommand[] {
  const stroke = { paint: { color: MEASURE_COLOR }, width: { px: 1 } };
  const len = Math.hypot(end.x - start.x, end.y - start.y);
  // The line's world normal; `standoff` turns it into the on-screen one. With no length yet the ticks stand upright.
  const normal = len > 0 ? { x: -(end.y - start.y) / len, y: (end.x - start.x) / len } : { x: 0, y: 1 };
  const tick = (p: MeasurePoint): DrawCommand => {
    const a = standoff(p, normal, -MEASURE_TICK_PX, scale);
    const b = standoff(p, normal, MEASURE_TICK_PX, scale);
    return { kind: 'path', path: polylineFromPoints([{ x: a.x, y: a.y }, { x: b.x, y: b.y }]), stroke };
  };
  const out: DrawCommand[] = [tick(start), tick(end)];
  if (len > 0) out.unshift({ kind: 'path', path: polylineFromPoints([start, end]), stroke });
  return out;
}

/** Paints a measurement node — `data.measure`, in world units — in the
 *  measure color. It has no silhouette: a measurement is not content
 *  to pick. `createMeasurementsContribution` registers it for its scene; a render
 *  with no canvas registers it itself (`nodeShapesOf(scene).register`). */
export const MEASURE_PAINTER: NodeShapeEntry = {
  id: 'measure:measurement',
  matches: (node) => (node.pose === undefined || isRectPose(node.pose)) && measureEndsOf(node) !== null,
  paint: (node, _pose, ctx) => {
    const ends = measureEndsOf(node);
    if (!ends) return [];
    const k = ctx?.scale ?? 1;
    return measureDrawCommands(ends.start, ends.end, ctx?.viewScale ?? { x: k, y: k });
  },
};

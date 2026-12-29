import type { PathDrawCommand } from '@weasel-js/renderer';
import { circlePath, pathFromD, polylineFromPoints, type Point } from '@weasel-js/geom';

/** The colors a brush overlay paints with: `fill` for the area swept, `stroke`
 *  for the footprint's rim. */
export interface BrushOverlayStyle {
  fill: string;
  stroke: string;
  lineWidth: number;
}

type BrushPoint = Point & { footprint?: { radiusPx: number; scale: Point } };

function capsule(from: Point, to: Point, rx: number, ry: number): string {
  const dx = (to.x - from.x) / rx;
  const dy = (to.y - from.y) / ry;
  const length = Math.hypot(dx, dy);
  const arc = `A ${rx} ${ry} 0 0 0`;
  if (!length) {
    const left = `${to.x - rx} ${to.y}`;
    const right = `${to.x + rx} ${to.y}`;
    return `M ${left} ${arc} ${right} ${arc} ${left} Z`;
  }
  const nx = -dy / length * rx;
  const ny = dx / length * ry;
  return `M ${from.x + nx} ${from.y + ny} L ${to.x + nx} ${to.y + ny}
    ${arc} ${to.x - nx} ${to.y - ny} L ${from.x - nx} ${from.y - ny}
    ${arc} ${from.x + nx} ${from.y + ny} Z`;
}

function sweptPath(points: readonly BrushPoint[], radiusPx: number, scale: Point) {
  return pathFromD(points.map((point, i) => {
    const footprint = point.footprint;
    const rx = footprint ? footprint.radiusPx * Math.abs(scale.x / footprint.scale.x) : radiusPx;
    const ry = footprint ? footprint.radiusPx * Math.abs(scale.y / footprint.scale.y) : radiusPx;
    return capsule(points[i - 1] ?? point, point, rx, ry);
  }).join(' '));
}

/**
 * A `brush` overlay as screen-space commands: the area swept so far, and the
 * brush's rim where it is now. `points` are already on screen.
 */
export function brushOverlayCommands(
  points: readonly BrushPoint[],
  radiusPx: number,
  style: BrushOverlayStyle,
  scale: Point = { x: 1, y: 1 },
): PathDrawCommand[] {
  const head = points[points.length - 1];
  if (!head) return [];
  const swept: PathDrawCommand = points.some((point) => point.footprint)
    ? { kind: 'path', path: sweptPath(points, radiusPx, scale), fill: { paint: { color: style.fill } } }
    : points.length === 1
    ? { kind: 'path', path: circlePath(head.x, head.y, radiusPx), fill: { paint: { color: style.fill } } }
    : {
        kind: 'path',
        path: polylineFromPoints(points),
        stroke: { paint: { color: style.fill }, width: radiusPx * 2, cap: 'round', join: 'round' },
      };
  return [
    swept,
    {
      kind: 'path',
      path: circlePath(head.x, head.y, radiusPx),
      stroke: { paint: { color: style.stroke }, width: style.lineWidth },
    },
  ];
}

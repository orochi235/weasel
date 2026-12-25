import type { DrawCommand } from '@weasel-js/core/renderer';
import { ellipsePath, pathFromD, type Rect } from '@weasel-js/geom';

/** ui's `Spinner`'s ring and arc in `r`, in `color`, held still: the HUD runs no frame loop for it. */
export function spinnerCommands(r: Rect, color: string): DrawCommand[] {
  const k = r.width / 16;
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2, rad = 6 * k;
  const stroke = (opacity: number) => ({ paint: { kind: 'solid' as const, color, opacity }, width: 2 * k });
  return [
    { kind: 'path', path: ellipsePath({ x: cx - rad, y: cy - rad, width: rad * 2, height: rad * 2 }), stroke: stroke(0.25) },
    { kind: 'path', path: pathFromD(`M ${cx} ${cy - rad} A ${rad} ${rad} 0 0 1 ${cx + rad} ${cy}`), stroke: stroke(1) },
  ];
}

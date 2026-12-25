import { mat3, type GlMat3 } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';

/** An axis-aligned box in output pixels. */
export interface PlacedBox { x0: number; y0: number; x1: number; y1: number }

/** Every rect path in `commands`, carried through the group transforms above it into output pixels: the box its four
 *  corners span there. */
export function placedRects(commands: readonly DrawCommand[], at: GlMat3 = mat3.identity()): PlacedBox[] {
  const out: PlacedBox[] = [];
  for (const c of commands) {
    if (c.kind === 'group') {
      const m = c.transform ? mat3.multiply(Float64Array.from(at), c.transform) : at;
      out.push(...placedRects(c.children, m));
    } else if (c.kind === 'path' && c.path.kind === 'rect') {
      const { x, y, width, height } = c.path;
      // Every corner: under a rotation or shear either diagonal alone can miss an extreme.
      const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([px, py]) => mat3.transformPoint(at, px!, py!));
      const xs = corners.map((p) => p[0]);
      const ys = corners.map((p) => p[1]);
      out.push({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
    }
  }
  return out;
}

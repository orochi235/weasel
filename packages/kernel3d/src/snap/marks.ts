import type { SnapMark } from '@weasel-js/core/engine';
import type { Vec3 } from '@weasel-js/geom/3d';
import { projectDrawn, projectSegment, type Viewport3d } from '../projection/project';
import type { Point } from '@weasel-js/geom';

/** A snap mark's segment on screen: a line, a gap, or a distance. */
export interface ScreenLine {
  from: Point;
  to: Point;
  /** A gap's or distance's value, in world units. */
  value?: number;
  color?: string;
}

/** A snap mark's point on screen. */
export interface ScreenPoint {
  at: Point;
  glyph: string;
  label?: string;
  color?: string;
}

/**
 * The marks a 3D snap session draws, in the viewport's screen space, for a
 * host to draw through its own renderer. A line is clipped to the part of it
 * between the near and far planes, as a box's edges are; a point mark, or a
 * line, with nothing there is dropped.
 */
export function projectSnapMarks(
  marks: readonly SnapMark<Vec3>[], viewport: Viewport3d,
): { lines: ScreenLine[]; points: ScreenPoint[] } {
  const lines: ScreenLine[] = [];
  const points: ScreenPoint[] = [];
  for (const m of marks) {
    if (m.kind === 'point') {
      const at = projectDrawn(m.at, viewport);
      if (at) {
        points.push({
          at, glyph: m.glyph,
          ...(m.label !== undefined ? { label: m.label } : {}),
          ...(m.color ? { color: m.color } : {}),
        });
      }
      continue;
    }
    const seg = projectSegment(m.from, m.to, viewport);
    if (!seg) continue;
    lines.push({
      ...seg,
      ...('value' in m ? { value: m.value } : {}),
      ...(m.color ? { color: m.color } : {}),
    });
  }
  return { lines, points };
}

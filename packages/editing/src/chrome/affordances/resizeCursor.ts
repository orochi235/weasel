import type { CursorSpec } from '@weasel-js/cursor';
import type { View } from '@weasel-js/geom';

/** The resize cursor for a drag along `axis`, a direction in world, for an
 *  affordance region's `cursor`: turned to how the view's scale draws that
 *  axis. The glyph is horizontal at angle 0. The keyword is the fallback
 *  rather than the answer: CSS has four of them, so it is the one nearest the
 *  drawn axis. */
export function resizeCursorAlong(axis: { x: number; y: number }): (at: unknown, view: View) => CursorSpec {
  return (_at, view) => {
    const angle = Math.atan2(axis.y * view.scale.y, axis.x * view.scale.x);
    return { glyph: 'resize', angle, fallback: resizeKeywordAt(angle) };
  };
}

/** The CSS resize keywords by eighths of a turn from horizontal, screen y down. */
const RESIZE_KEYWORDS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'] as const;

/** The CSS keyword nearest a drag axis at `angle` on screen, which points both ways. */
function resizeKeywordAt(angle: number): string {
  const eighths = Math.round(angle / (Math.PI / 4));
  return RESIZE_KEYWORDS[((eighths % 4) + 4) % 4]!;
}

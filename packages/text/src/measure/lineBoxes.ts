/**
 * Where a text node's lines actually sit inside its pose box.
 *
 * A text pose is a layout box, not a bounding box, and anything that treats
 * the pose as the node's extent — picking, lasso, clipping, SVG export —
 * claims its empty space. The numbers come from `layoutTextPose`, the layout
 * every painter of a text pose draws, so the boxes cannot drift from what is
 * painted.
 *
 * These are line boxes, not ink boxes: each is as tall as its laid line
 * (`fontSize * lineHeight` in one face; a mixed-size line spans its highest
 * ascent to its lowest descent) from the pen's line top. Ink can escape vertically at a `lineHeight` low
 * enough, which is the right trade for hit-testing, where a box that hugged
 * the ink would make an `x` harder to click than an `X`.
 */

import type { Rect } from '@weasel-js/geom';
import { layoutTextPose } from '../layout/fitting/textPoseLayout';
import type { TextPose } from '../pose';
import type { LaidOutLineBox } from '../layout/measure/layoutRuns';
import { hangs } from '../layout/lineBreak/wrapLines';

/** Options for {@link textLineBoxes}. */
export interface TextLineBoxesOptions {
  /** Grow every box by this much on all four sides (world units). Default 0.
   *  Picking wants a little slack so a single hairline row of text is still
   *  grabbable; clipping and export want none. */
  padding?: number;
  /** Keep boxes for blank lines (zero width). Default `false` — a blank line
   *  covers no area, so for hit-testing and silhouettes it is noise. Pass
   *  `true` when the indices have to line up with the laid-out lines. */
  includeEmpty?: boolean;
  /** The view scale a `{ px }` `fontSize` or `letterSpacing` resolves
   *  against, as `layoutTextPose` takes it. Default 1. */
  scale?: number;
}

/** Per-line rectangles for a text pose, in world units, in layout order. */
export function textLineBoxes(pose: TextPose, opts: TextLineBoxesOptions = {}): Rect[] {
  const padding = opts.padding ?? 0;
  const { laid, x: dx, y: dy } = layoutTextPose(pose, opts.scale);

  const out: Rect[] = [];
  for (const line of laid.lines) {
    const span = spanOf(line);
    if (!opts.includeEmpty && span === null) continue;
    const [x0, x1] = span ?? [line.x0, line.x0];
    out.push({
      x: x0 + dx - padding,
      y: line.y0 + dy - padding,
      width: x1 - x0 + padding * 2,
      height: line.y1 - line.y0 + padding * 2,
    });
  }
  return out;
}

/** Where `line`'s cells and the glyphs it inks reach, leaving out the spaces
 *  and tabs it hangs at its end, which alignment does not place it by; null
 *  when it inks nothing. A glyph counts at its own advance, since tracking
 *  tighter than it can carry the pen back over what it painted. */
function spanOf(line: LaidOutLineBox): [number, number] | null {
  const { cells, glyphs } = line;
  let end = cells.length;
  while (end > 0 && hangs(cells[end - 1].cp)) end--;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < end; i++) {
    const { x, advance } = cells[i];
    lo = Math.min(lo, x);
    hi = Math.max(hi, x + Math.max(advance, 0));
  }
  let inks = false;
  for (const g of glyphs) {
    if (g.cell >= end || !cells[g.cell].drawsInk) continue;
    inks = true;
    lo = Math.min(lo, g.x);
    hi = Math.max(hi, g.x + g.advance);
  }
  return inks ? [lo, hi] : null;
}

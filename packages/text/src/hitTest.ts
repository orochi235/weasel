/**
 * Hit-testing for text nodes. `caretIndexAt` reads the caret stops off
 * `layoutTextPose`, the layout the painters draw and `textLineBoxes` picks
 * against, so the caret cannot land on a different line — or between different
 * glyphs — than the one under the pointer.
 */

import type { LaidOutCell } from './layout/layoutRuns';
import { layoutTextPose } from './layout/textPoseLayout';
import type { TextPose } from './pose';

/**
 * A caret cell by its two stops: where the caret sits before its source characters (`start`, at `startX`) and
 * after them (`end`, at `endX`). A left-to-right cell's start is its pen and its end the pen plus its advance; a
 * right-to-left cell's are the other way round. Tracking tighter than the glyph can put the end on either side.
 */
interface CaretCell {
  start: number;
  end: number;
  startX: number;
  endX: number;
  /** Whether a cell with an advance made it: one with none, a combining mark, sits where the pen was before
   *  kerning pulled the next glyph back, so it places no stop. */
  wide: boolean;
  clusterEnd: boolean;
}

function caretCell(c: LaidOutCell): CaretCell {
  const rtl = c.level % 2 === 1;
  const far = c.x + c.advance;
  return {
    start: c.srcIndex, end: c.srcEnd, startX: rtl ? far : c.x, endX: rtl ? c.x : far,
    wide: c.advance !== 0, clusterEnd: c.clusterEnd,
  };
}

/**
 * Merge neighboring cells a caret cannot stop between into one cell spanning
 * them: the cells of one grapheme cluster (a letter and its combining mark,
 * the parts of a joined emoji), and cells drawn from one source character
 * (the two `S`s an uppercased `ß` becomes). The merged cell starts where its
 * first cell with an advance starts and ends where its last one ends.
 */
function caretCells(cells: readonly LaidOutCell[]): CaretCell[] {
  const out: CaretCell[] = [];
  for (const cell of cells) {
    const prev = out[out.length - 1];
    const c = caretCell(cell);
    if (prev && (!prev.clusterEnd || (prev.start === c.start && prev.end === c.end))) {
      const startX = prev.wide || !c.wide ? prev.startX : c.startX;
      const endX = c.wide || !prev.wide ? c.endX : prev.endX;
      out[out.length - 1] = {
        start: Math.min(prev.start, c.start), end: Math.max(prev.end, c.end),
        startX, endX: prev.wide || c.wide ? endX : startX, wide: prev.wide || c.wide, clusterEnd: c.clusterEnd,
      };
    } else {
      out.push(c);
    }
  }
  return out;
}

/** Options for `textPoseContainsPoint`. */
export interface PointInTextPoseOptions {
  /** Extra padding (world units) added to the rect on all sides. Default 0. */
  padding?: number;
}

/** Coarse pose-rect hit-test for a text node — suitable for click-to-edit dispatch. */
export function textPoseContainsPoint(
  x: number,
  y: number,
  pose: TextPose,
  opts: PointInTextPoseOptions = {},
): boolean {
  const p = opts.padding ?? 0;
  return (
    x >= pose.x - p &&
    x <= pose.x + pose.width + p &&
    y >= pose.y - p &&
    y <= pose.y + pose.height + p
  );
}

/** Options for `caretIndexAt`. */
export interface CaretIndexAtOptions {
  /** The view scale a `{ px }` `fontSize` or `letterSpacing` resolves against, as the painter
   *  lays the pose out. Default 1. */
  scale?: number;
}

/**
 * Map a world-space point inside `pose` to a character offset into the pose's
 * text (0..length). Clicks above the first line clamp to 0; clicks below the
 * last line clamp to the end. Within a line, the caret takes the nearest
 * stop of the cells under `x`: where cells tile, whichever side of the
 * character under `x` its midpoint puts it on.
 *
 * Honors `pose.runs` (a mixed-size line snaps on the cells each run actually
 * produced) and `pose.verticalAlign`. The offset is into the runs'
 * concatenated text, which `TextPose` requires to equal `pose.text`.
 */
export function caretIndexAt(x: number, y: number, pose: TextPose, opts: CaretIndexAtOptions = {}): number {
  const { laid, x: dx, y: dy } = layoutTextPose(pose, opts.scale);
  const lines = laid.lines;
  if (lines.length === 0) return 0;

  const last = lines[lines.length - 1];
  if (y < dy + lines[0].y0) return lines[0].cells[0]?.srcIndex ?? lines[0].srcEnd;
  if (y >= dy + last.y1) return pose.text.length;

  let line = last;
  for (const candidate of lines) {
    if (y < dy + candidate.y1) { line = candidate; break; }
  }

  if (line.cells.length === 0) return line.srcEnd;
  return offsetAt(x - dx, caretCells(line.cells));
}

/**
 * The offset of the caret stop nearest `x` among the cells whose extent holds it: where cells tile, the side of
 * the character under `x` its midpoint puts it on, and where tracking sets cells back over each other, a stop
 * inside another cell stays reachable. On a tie the stop farther along the left-to-right sweep wins, so a point on
 * the edge between two cells answers from the one it opens. Outside every cell: before the first, its left stop;
 * in a gap, the left stop of the cell after it; past the line, the stop of the edge reaching farthest right.
 */
function offsetAt(x: number, cells: readonly CaretCell[]): number {
  // Cells are in logical order and their x values need not ascend, so the sweep is in visual order and each
  // cell is tested against its own extent.
  const sorted = cells.map((c) => {
    const startLeft = c.startX <= c.endX;
    return {
      left: Math.min(c.startX, c.endX), right: Math.max(c.startX, c.endX),
      atLeft: startLeft ? c.start : c.end, atRight: startLeft ? c.end : c.start,
    };
  }).sort((a, b) => a.left - b.left);
  let best: number | undefined;
  let bestDistance = Infinity;
  for (const s of sorted) {
    if (x < s.left || x > s.right) continue;
    for (const [stopX, at] of [[s.left, s.atLeft], [s.right, s.atRight]] as const) {
      const d = Math.abs(x - stopX);
      if (d <= bestDistance) { bestDistance = d; best = at; }
    }
  }
  if (best !== undefined) return best;
  for (const s of sorted) if (x < s.left) return s.atLeft;
  let trailing = sorted[0]!;
  for (const s of sorted) if (s.right >= trailing.right) trailing = s;
  return trailing.atRight;
}

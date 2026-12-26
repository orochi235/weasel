import { sameList } from '@weasel-js/react';
import { clears, dropped, type AlongBox } from './alongBox';

/** The px two boxes that only touch can seem to overlap by, their offset sizes being whole px. */
const ROUNDING = 1.5;

/** How far down its normal each row starts: past every row above it, each as tall as its tallest box, and `gap`. Rows
 *  past the last in `heights` are taken to be `fill` tall. */
function dropAt(heights: readonly number[], row: number, gap: number, fill: number): number {
  let drop = 0;
  for (let r = 0; r < row; r++) drop += (heights[r] ?? fill) + gap;
  return drop;
}

/** What a box must stay off: the same for every box, or each box's own by its index. */
export type FixedBoxes = readonly AlongBox[] | ((box: number) => readonly AlongBox[]);

/** One pass of {@link stackAlong}, with each row at least as tall as `floors` has it: the row each box takes, and how
 *  tall the rows came out. */
function place(boxes: readonly AlongBox[], gap: number, fixedOf: (box: number) => readonly AlongBox[], floors: readonly number[]): { rows: number[]; heights: number[] } {
  const rows: number[] = [];
  const heights = [...floors];
  boxes.forEach((box, i) => {
    const fixed = fixedOf(i);
    const drop = (row: number) => dropAt(heights, row, gap, box.height);
    // A row with nothing in it yet need only keep the box off every other: holding it to `gap` too would skip a row for
    // a box that clears by a hair less, as two across the gap of a nearly closed arc do.
    const fits = (row: number) => {
      const at = dropped(box, drop(row));
      const apart = rows.includes(row) ? gap : 0;
      return fixed.every((f) => clears(at, f, -ROUNDING)) && rows.every((r, j) => clears(at, dropped(boxes[j]!, drop(r)), apart));
    };
    // Each row down carries the box a row further along its own normal, so some row clears every placed and fixed box.
    let row = 0;
    while (!fits(row)) row++;
    rows[i] = row;
    for (let r = heights.length; r < row; r++) heights[r] = box.height;
    heights[row] = Math.max(heights[row] ?? 0, box.height);
  });
  return { rows, heights };
}

/**
 * How far down its normal each box drops from its first row, in px: each takes the first row where it clears by `gap`
 * every box already placed (in a row of its own, by no overlap). Boxes are compared where they render, so two readouts
 * that meet across the seam of a ring, or across the gap of a nearly closed arc, step apart however far apart they lie
 * along the run. A row is as tall as its tallest box, so a readout of several lines pushes the rows below it down. A
 * new row is checked too, since converging normals can carry a box dropped one row straight onto another. No box is left over one of `fixed`, which
 * stay where they are; it may touch one. `fixed` may name each box's own, by its index.
 */
export function stackAlong(boxes: readonly AlongBox[], gap: number, fixed: FixedBoxes = []): number[] {
  const fixedOf = typeof fixed === 'function' ? fixed : () => fixed;
  // A row a later box made taller moves boxes already checked below it, so they are placed again at the heights it left,
  // until a pass grows none and every drop is the one that was checked.
  let floors: readonly number[] = [];
  for (;;) {
    const { rows, heights } = place(boxes, gap, fixedOf, floors);
    if (sameList(heights, floors)) return rows.map((r) => dropAt(heights, r, gap, 0));
    floors = heights;
  }
}

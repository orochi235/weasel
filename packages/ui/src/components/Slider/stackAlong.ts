/**
 * A readout's box where its first row puts it, in the px of the layer that holds the readouts: its center, the unit
 * normal its rows step down, and its size across and along that normal.
 */
export interface AlongBox {
  x: number;
  y: number;
  nx: number;
  ny: number;
  width: number;
  height: number;
}

/** Half of `box`'s extent along the unit axis `(ax, ay)`. */
function reach(box: AlongBox, ax: number, ay: number): number {
  const across = Math.abs(-box.ny * ax + box.nx * ay);
  const down = Math.abs(box.nx * ax + box.ny * ay);
  return (box.width * across + box.height * down) / 2;
}

/** Whether `a` and `b`, each dropped down its normal, are at least `gap` apart on some axis of either box. */
function clear(a: AlongBox, dropA: number, b: AlongBox, dropB: number, gap: number): boolean {
  const dx = b.x + b.nx * dropB - (a.x + a.nx * dropA);
  const dy = b.y + b.ny * dropB - (a.y + a.ny * dropA);
  for (const [ax, ay] of [[a.nx, a.ny], [-a.ny, a.nx], [b.nx, b.ny], [-b.ny, b.nx]] as const) {
    if (Math.abs(dx * ax + dy * ay) - reach(a, ax, ay) - reach(b, ax, ay) >= gap - 1e-9) return true;
  }
  return false;
}

/** How far down its normal each row starts: past every row above it, each as tall as its tallest box, and `gap`. Rows
 *  past the last in `heights` are taken to be `fill` tall. */
function dropAt(heights: readonly number[], row: number, gap: number, fill: number): number {
  let drop = 0;
  for (let r = 0; r < row; r++) drop += (heights[r] ?? fill) + gap;
  return drop;
}

/**
 * How far down its normal each box drops from its first row, in px: each takes the first row where it clears by `gap`
 * every box already placed (a row it opens, by no overlap). Boxes are compared where they render, so two readouts that meet across the seam of a ring,
 * or across the gap of a nearly closed arc, step apart however far apart they lie along the run. A row is as tall as
 * its tallest box, so a readout of several lines pushes the rows below it down. A new row is checked too, since
 * converging normals can carry a box dropped one row straight onto another.
 */
export function stackAlong(boxes: readonly AlongBox[], gap: number): number[] {
  const rows: number[] = [];
  const heights: number[] = [];
  boxes.forEach((box, i) => {
    const drop = (row: number) => dropAt(heights, row, gap, box.height);
    // A row not yet opened need only keep the box off every other: holding it to `gap` too would skip a row for a
    // box that clears by a hair less, as two across the gap of a nearly closed arc do.
    const fits = (row: number) => rows.every((r, j) => clear(box, drop(row), boxes[j]!, drop(r), row < heights.length ? gap : 0));
    // Each row down carries the box a row further along its own normal, so some row clears every placed box.
    let row = 0;
    while (!fits(row)) row++;
    rows[i] = row;
    for (let r = heights.length; r < row; r++) heights[r] = box.height;
    heights[row] = Math.max(heights[row] ?? 0, box.height);
  });
  return rows.map((r) => dropAt(heights, r, gap, 0));
}

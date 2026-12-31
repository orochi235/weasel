import type { PlaneUnits } from '@weasel-js/quantity';
import { transformPoint, invert, type Affine, type Point, type Rect } from '@weasel-js/geom';
import { cellOf, type GridLines, type GridSpacing } from './axes';
import { rectOutline } from './clip';
import { intersect, outlineBox } from './lattice';
import { containerLines, gridLines, type GridScopes } from './reading';
import { holesOver, paintOrder, topAt, type GridRegion } from './regions';

/** A cell of a grid: the gap between two adjacent lines on each axis,
 *  numbered from the line through each axis's offset (or its first explicit
 *  line). `box` is the cell in the grid's space: world, or `frame`'s, the
 *  frame of the region whose lattice it is on, cut to the region's box. An
 *  axis with no lines is one cell, `0`, spanning the region, or without end
 *  at the root. The cell shows only inside `outline` and outside every one
 *  of `holes`, as its lattice does (`regionAt`). */
export interface GridCell {
  col: number;
  row: number;
  box: Rect;
  frame?: Affine;
  /** The outline, in world units, of the region whose lattice it is on.
   *  Absent on the root's. */
  outline?: readonly Point[];
  /** The world outlines of the regions painting over part of the cell.
   *  Absent where none does. */
  holes?: readonly (readonly Point[])[];
}

/** Where a grid's containers run lattices of their own: the unit `scopes`
 *  it reads, and the `regions` (`sceneGridRegions`) running them. */
export interface GridScoping {
  scopes?: GridScopes;
  regions?: readonly GridRegion[];
}

/**
 * The cell holding `point`, on the lattice of the innermost region holding
 * it, else the root's, which runs through `origin`. Pair with
 * `createCellHighlightLayer` (its `getCell` callback) to draw a snap-target
 * preview on the lattice `gridSnapSource` snaps to. `null` where `point` is
 * outside the lines: past a range a pitch is limited to, or the explicit
 * lines, or in a region with no grid.
 */
export function pointToGridCell(
  point: { x: number; y: number },
  spacing: GridSpacing,
  unitSystem?: PlaneUnits,
  origin: { x: number; y: number } = { x: 0, y: 0 },
  scoped?: GridScoping,
): GridCell | null {
  const order = paintOrder(scoped?.regions);
  const top = topAt(order, point);
  const region = order[top]?.region;
  const shown = (cell: GridCell): GridCell => {
    const holes = holesOver(order, top, cell.frame ? outlineBox(rectOutline(cell.box, cell.frame)) : cell.box);
    return { ...cell, ...(region ? { outline: region.outline } : {}), ...(holes.length ? { holes } : {}) };
  };
  const shifted = (cell: GridCell | null) =>
    cell && shown({ ...cell, box: { ...cell.box, x: cell.box.x + origin.x, y: cell.box.y + origin.y } });
  if (!region) return shifted(cellIn(gridLines(spacing, unitSystem, scoped?.scopes), point.x - origin.x, point.y - origin.y));
  const lines = containerLines(region.spacing, spacing, unitSystem, scoped?.scopes, region.chain);
  if (!lines) return null;
  const back = region.frame && invert(region.frame);
  if (region.frame && !back) return null;
  // Without a frame the region's lattice is world-aligned through `origin`, as the root's is.
  const local = (p: { x: number; y: number }) => {
    if (!back) return { x: p.x - origin.x, y: p.y - origin.y };
    const [x, y] = transformPoint(back, p.x, p.y);
    return { x, y };
  };
  const at = local(point);
  const cell = cellIn(lines, at.x, at.y, outlineBox(region.outline.map(local)));
  return region.frame ? cell && shown({ ...cell, frame: region.frame }) : shifted(cell);
}

function cellIn(lines: GridLines, x: number, y: number, within?: Rect): GridCell | null {
  const cx = cellOf(lines.x, x);
  const cy = cellOf(lines.y, y);
  if (!cx || !cy) return null;
  const box = { x: cx.lo, y: cy.lo, width: cx.hi - cx.lo, height: cy.hi - cy.lo };
  return { col: cx.index, row: cy.index, box: within ? intersect(box, within) : box };
}

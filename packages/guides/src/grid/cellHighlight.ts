/**
 * Cell highlight overlay — a thin render layer that fills a single grid cell
 * (e.g. a snap-target preview). Stack it under or over `createGridLayer` in
 * a layer sequence.
 */

import { type RenderLayer, chromeColorFrom, viewportWorldRect } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import type { CommandFill } from '@weasel-js/paint';
import { mat3 } from '@weasel-js/geom';
import { rectOutline, withHoles } from './clip';
import { GRID_COLORS } from './gridColors';
import { hasArea, intersect } from './lattice';
import type { GridCell } from './pointToGridCell';

/** Options for `createCellHighlightLayer`. */
export interface CellHighlightLayerOptions {
  /** Cell to highlight, or `null` to skip drawing: its `box`, in its
   *  `frame` where it has one, cut to its `outline` and around its `holes`
   *  (`pointToGridCell`, `useGridCellHover`). */
  getCell: () => GridCell | null;
  /** Fill for the highlighted cell. Default the theme's `canvas-grid-cell`, a soft green. */
  fill?: CommandFill;
}

/** Build a `RenderLayer` that fills a single grid cell — typically a snap-target preview. */
export function createCellHighlightLayer(opts: CellHighlightLayerOptions): RenderLayer<unknown> {
  return {
    id: 'cell-highlight',
    label: 'Cell highlight',
    draw: (data, view, dims) => {
      const cell = opts.getCell();
      if (!cell) return [];
      // A root cell on an axis with no lines runs without end: fill what the canvas shows of it.
      const box = cell.frame ? cell.box : intersect(cell.box, viewportWorldRect(view, dims));
      if (!hasArea(box)) return [];
      const fill = opts.fill ?? { paint: { kind: 'solid' as const, color: chromeColorFrom(data, GRID_COLORS.cell) } };
      const children: DrawCommand[] = [{ kind: 'path', path: { kind: 'rect', ...box }, fill }];
      // World-space commands; drawLayers wraps in viewToMat3 automatically.
      const framed: DrawCommand[] = cell.frame ? [{ kind: 'group', transform: mat3.fromAffine(cell.frame), children }] : children;
      const { outline, holes = [] } = cell;
      return outline || holes.length ? [withHoles(outline ?? rectOutline(box, cell.frame), holes, framed)] : framed;
    },
  };
}

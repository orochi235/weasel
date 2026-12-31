import type { Point, TrackRun } from '@weasel-js/geom';
import type { MenuSide } from '@weasel-js/menu';

/** The side of its button a bar's popover or menu opens on. */
export type BarSide = MenuSide;

/** The compass side nearest `outward`; a tie between axes goes to top/bottom. */
export function sideOf(outward: Point): BarSide {
  if (Math.abs(outward.y) >= Math.abs(outward.x)) return outward.y < 0 ? 'top' : 'bottom';
  return outward.x < 0 ? 'left' : 'right';
}

/** The way out from the item at fraction `g` of `run`: the shape's outward normal, which on a flipped run is the item's up reversed. */
export function outwardAt(run: TrackRun, g: number): Point {
  const { normal } = run.at(g);
  return run.flipped ? { x: -normal.x, y: -normal.y } : normal;
}

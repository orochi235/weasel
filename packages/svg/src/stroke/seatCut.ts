/**
 * Where a stroke's seated start and end heads cut its shaft: the kit stops the line short of a head
 * with an inset, and SVG, which draws a marker on the path's end, is handed the line cut back.
 */
import { markerInset, type Path } from '@weasel-js/core';
import { splitByClosure, splitSubpaths } from '@weasel-js/geom';
import { trimPathEnds } from '@weasel-js/stroke';
import { seats } from '../references/markerDefs';
import { writesOutlineOn } from './outlinedStroke';
import type { SvgStroke } from '../types';

/** A shaft cut back for its seated heads: `path` is `null` where they eat the whole line. */
export interface SeatCut {
  path: Path | null;
  start: boolean;
  end: boolean;
}

/** How far the line stops short of a start or end head that seats. */
function insetOf(ref: SvgStroke['markerStart'], width: number): number {
  return ref === undefined || !seats(ref) ? 0 : markerInset(ref, width);
}

/** `path` cut back for `stroke`'s seated heads, or `null` when it seats none: no head that seats, an
 *  outlined stroke, or a path that is not one open subpath. */
export function seatCutOf(path: Path, stroke: SvgStroke): SeatCut | null {
  if (path.kind !== 'polygon' || writesOutlineOn(path, stroke)) return null;
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width.px;
  const start = insetOf(stroke.markerStart, width);
  const end = insetOf(stroke.markerEnd, width);
  if (!(start > 0) && !(end > 0)) return null;
  if (splitSubpaths(path).length !== 1 || splitByClosure(path).closed !== null) return null;
  return { path: trimPathEnds(path, start, end), start: start > 0, end: end > 0 };
}

/** Whether `stroke`'s seated heads eat all of `path`, so the kit draws them with no line: SVG strokes a
 *  path under its markers, so only the stroke's outline holds them alone. */
export function headsEatShaft(path: Path, stroke: SvgStroke | undefined): boolean {
  return stroke !== undefined && seatCutOf(path, stroke)?.path === null;
}

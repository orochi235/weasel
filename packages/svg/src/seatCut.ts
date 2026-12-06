/**
 * Where a stroke's seated start and end heads cut its shaft: the kit stops the line short of a head
 * with an inset, and SVG, which draws a marker on the path's end, is handed the line cut back.
 */
import { markerInset, type Path } from '@weasel-js/core';
import { splitByClosure, splitSubpaths } from '@weasel-js/geom';
import { extractPolylines } from '@weasel-js/geom/tessellate';
import { trimPathEnds } from '@weasel-js/stroke';
import { seats } from './markerDefs';
import { writesOutline } from './strokeOutlineSvg';
import type { SvgStroke } from './types';

/** A shaft cut back for its seated heads: `path` is `null` where they eat the whole line. `startShaft` and
 *  `endShaft` are the directions, in radians, the cut shaft leaves along at each end, pointing outward. */
export interface SeatCut {
  path: Path | null;
  start: boolean;
  end: boolean;
  startShaft?: number;
  endShaft?: number;
}

/** The outward directions `path`'s one run leaves along at its ends, as the kit's flattening reads them. */
function shaftEnds(path: Path): { startShaft: number; endShaft: number } | null {
  const pts = extractPolylines(path)[0]?.points;
  if (!pts || pts.length < 4) return null;
  const n = pts.length / 2;
  const away = (i: number, step: 1 | -1): number | null => {
    for (let j = i + step; j >= 0 && j < n; j += step) {
      const dx = pts[i * 2]! - pts[j * 2]!, dy = pts[i * 2 + 1]! - pts[j * 2 + 1]!;
      if (Math.hypot(dx, dy) > 1e-9) return Math.atan2(dy, dx);
    }
    return null;
  };
  const startShaft = away(0, 1), endShaft = away(n - 1, -1);
  return startShaft === null || endShaft === null ? null : { startShaft, endShaft };
}

/** How far the line stops short of a start or end head that seats. */
function insetOf(ref: SvgStroke['markerStart'], width: number): number {
  return ref === undefined || !seats(ref) ? 0 : markerInset(ref, width);
}

/** `path` cut back for `stroke`'s seated heads, or `null` when it seats none: no head that seats, an
 *  outlined stroke, or a path that is not one open subpath. */
export function seatCutOf(path: Path, stroke: SvgStroke): SeatCut | null {
  if (path.kind !== 'polygon' || writesOutline(stroke)) return null;
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width?.px ?? 1;
  const start = insetOf(stroke.markerStart, width);
  const end = insetOf(stroke.markerEnd, width);
  if (!(start > 0) && !(end > 0)) return null;
  if (splitSubpaths(path).length !== 1 || splitByClosure(path).closed !== null) return null;
  const cut = trimPathEnds(path, start, end);
  const ends = cut && shaftEnds(cut);
  return { path: cut, start: start > 0, end: end > 0, ...ends };
}

/** Whether `stroke`'s seated heads eat all of `path`, so the kit draws them with no line: SVG strokes a
 *  path under its markers, so only the stroke's outline holds them alone. */
export function headsEatShaft(path: Path, stroke: SvgStroke | undefined): boolean {
  return stroke !== undefined && seatCutOf(path, stroke)?.path === null;
}

/**
 * Which strokes are written as their outline (see `strokeOutlineSvg.ts`): one SVG cannot draw, and a
 * see-through one SVG would draw as more than one stroked element. The renderer blends a translucent
 * stroke once wherever it covers, where separate SVG elements darken where they overlap, so such a stroke
 * is outlined rather than split, as heads that eat the whole line are (`headsEatShaft`).
 */
import { splitByClosure, splitSubpaths, type Path, type PolygonPath } from '@weasel-js/geom';
import { isGradientPaint, tryParseColor, type Paint } from '@weasel-js/paint';
import { trimmedPath, trimmedRuns, type TrimmedPath, type TrimmedRun } from '@weasel-js/stroke';
import { midsNeedOwnPath } from './midMarks';
import { seatInsets } from './seatCut';
import { writesOutline } from './strokeOutlineSvg';
import type { SvgNode, SvgStroke } from '../types';

/** Whether `stroke` has a start, mid, or end marker: SVG places them by `<path>`, not by subpath. */
export const marked = (stroke: SvgStroke | undefined): boolean =>
  stroke?.markerStart !== undefined || stroke?.markerEnd !== undefined || stroke?.markerMid !== undefined;

/** Whether open and closed runs take different end markers. */
export const capsEnds = (stroke: SvgStroke | undefined): boolean =>
  stroke?.markerStart !== undefined || stroke?.markerEnd !== undefined;

/** The elements a trimmed stroke's `cut` is stroked in: one, unless its runs differ in dash phase or in taking
 *  end markers, which SVG states per element. */
export const strokeRunsOf = (cut: TrimmedPath, stroke: SvgStroke): TrimmedRun[] =>
  trimmedRuns(cut, { dashed: (stroke.dash?.length ?? 0) > 0, byClosed: capsEnds(stroke) });

const opaqueColor = (color: string): boolean => (tryParseColor(color)?.[3] ?? 0) >= 1;

/** Whether `paint` shows what lies under it anywhere: an opacity or a color alpha below 1, or a pattern,
 *  whose tiles may leave gaps. */
export function paintSeeThrough(paint: Paint): boolean {
  if ((paint.opacity ?? 1) < 1) return true;
  if (isGradientPaint(paint)) return paint.stops.some((s) => !opaqueColor(s.color));
  return (paint.kind ?? 'solid') !== 'solid' || !opaqueColor((paint as { color: string }).color);
}

/** Whether `stroke` shows what lies under it: its opacity, or its paint's. */
export function seeThrough(stroke: SvgStroke): boolean {
  if ((stroke.opacity ?? 1) < 1) return true;
  const { paint } = stroke;
  if (paint.kind === 'none') return false;
  if (paint.kind === 'solid') return (paint.opacity ?? 1) < 1 || !opaqueColor(paint.color);
  return paintSeeThrough(paint.paint);
}

/** Whether SVG would draw `stroke` on `path` as more than one stroked element: a trim cut into runs SVG
 *  strokes apart, or markers over more than one subpath. */
function strokedInParts(path: Path, stroke: SvgStroke): boolean {
  if (path.kind !== 'polygon') return false;
  const cut = trimmedPath(path, stroke.trim);
  if (!cut) return false;
  if (stroke.trim !== undefined && strokeRunsOf(cut, stroke).length > 1) return true;
  if (marked(stroke) && splitSubpaths(cut.path as PolygonPath).length > 1) return true;
  if (midsNeedOwnPath(path, stroke)) return true;
  if (stroke.markerMid === undefined || cut.path.kind !== 'polygon' || cut.fromClosed[0]
    || splitByClosure(cut.path).open === null) return false;
  const { start, end } = seatInsets(stroke);
  return start > 0 || end > 0;
}

/** Whether `stroke` on `path` is written as its outline: one SVG cannot draw, or a see-through one it would
 *  draw in parts. Everything that asks whether a path's stroke is outlined asks this. */
export function writesOutlineOn(path: Path, stroke: SvgStroke | undefined): boolean {
  return writesOutline(stroke) || (stroke !== undefined && seeThrough(stroke) && strokedInParts(path, stroke));
}

/** Whether any path under `nodes` writes an outline, and so needs the private namespace declared. */
export function writesOutlines(nodes: readonly SvgNode[]): boolean {
  return nodes.some((n) => (n.kind === 'group' ? writesOutlines(n.children) : n.kind === 'path' && writesOutlineOn(n.path, n.stroke)));
}

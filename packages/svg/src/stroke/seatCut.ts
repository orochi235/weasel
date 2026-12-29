/**
 * Where a stroke's seated start and end heads cut its shaft: the kit stops the line short of a head
 * with an inset, and SVG, which draws a marker on the path's end, is handed the line cut back.
 */
import { markerInset, type Path } from '@weasel-js/core';
import { invert, multiply, rotateAboutPoint, splitByClosure, splitSubpaths, transformPath } from '@weasel-js/geom';
import { strokeMetricOf, strokeSpacesOf, trimPathEnds, type StrokeToPathOptions } from '@weasel-js/stroke';
import { seats } from '../references/markerDefs';
import { writesOutlineOn } from './outlinedStroke';
import { isIdentity } from '../geometry/transform';
import { IDENTITY_MATRIX, type Matrix, type SvgNode, type SvgPathNode, type SvgStroke } from '../types';

const SEAT_FRAME = Symbol('seat frame');
type SeatLeaf = SvgPathNode & { [SEAT_FRAME]?: Matrix };

/** The parent transform needed to seat screen-sized heads. */
export const seatFrameOf = (node: SeatLeaf): Matrix => node[SEAT_FRAME] ?? IDENTITY_MATRIX;

export const inSeatFrame = (node: SvgPathNode, parent: Matrix): SeatLeaf =>
  typeof node.stroke?.width === 'object' ? { ...node, [SEAT_FRAME]: parent } : node;

export function withSeatFrames(nodes: readonly SvgNode[], parent: Matrix): SvgNode[] {
  return nodes.map((n) => n.kind === 'group'
    ? { ...n, children: withSeatFrames(n.children, n.transform ? multiply(parent, n.transform) : parent) }
    : n.kind === 'path' ? inSeatFrame(n, parent) : n);
}

/** The linear map from the path as written to root user space. */
function seatMap(node: SeatLeaf): Matrix {
  const [a, b, c, d] = seatFrameOf(node);
  const map: Matrix = [a, b, c, d, 0, 0];
  return node.rotation ? multiply(map, rotateAboutPoint(0, 0, node.rotation)) : map;
}

/** Use the same root-space lengths when a pixel shaft has to be drawn as an outline. */
export function seatOutlineOptions(node: SeatLeaf, stroke: SvgStroke): StrokeToPathOptions {
  if (typeof stroke.width !== 'object') return {};
  const [a, b, c, d] = seatMap(node);
  const { scale, metric } = strokeMetricOf(a, b, c, d);
  return scale > 0 ? { scale, spaces: strokeSpacesOf(stroke, metric, () => scale) } : {};
}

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

/** Insets SVG can seat, independent of whether the stroke needs an outline. */
export function seatInsets(stroke: SvgStroke): { start: number; end: number } {
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width.px;
  return { start: insetOf(stroke.markerStart, width), end: insetOf(stroke.markerEnd, width) };
}

/** `path` cut back for the seated heads of a single open shaft drawn natively. */
export function seatCutOf(node: SeatLeaf, stroke: SvgStroke): SeatCut | null {
  const { path } = node;
  if (path.kind !== 'polygon' || writesOutlineOn(path, stroke)) return null;
  const { start, end } = seatInsets(stroke);
  if (!(start > 0) && !(end > 0)) return null;
  if (splitSubpaths(path).length !== 1 || splitByClosure(path).closed !== null) return null;
  return { path: cutInSeatSpace(node, stroke, start, end), start: start > 0, end: end > 0 };
}

/** Pixel insets are exact at the document's viewBox size. SVG cannot retime a path cut at other zooms. */
function cutInSeatSpace(node: SeatLeaf, stroke: SvgStroke, start: number, end: number): Path | null {
  const { path } = node;
  if (typeof stroke.width !== 'object') return trimPathEnds(path, start, end);
  const map = seatMap(node);
  const back = isIdentity(map) ? null : invert(map);
  if (!back) return trimPathEnds(path, start, end);
  const localSize = (ref: SvgStroke['markerStart']): boolean => typeof ref === 'object' && typeof ref.size === 'number';
  const localStart = localSize(stroke.markerStart) ? start : 0;
  const localEnd = localSize(stroke.markerEnd) ? end : 0;
  const local = trimPathEnds(path, localStart, localEnd);
  if (!local || (localStart === start && localEnd === end)) return local;
  const root = transformPath(local, map, { expandCorners: true });
  const cut = trimPathEnds(root, start - localStart, end - localEnd);
  return cut && transformPath(cut, back);
}

/** Whether `stroke`'s seated heads eat all of `path`, so the kit draws them with no line: SVG strokes a
 *  path under its markers, so only the stroke's outline holds them alone. */
export function headsEatShaft(node: SeatLeaf): boolean {
  return node.stroke !== undefined && seatCutOf(node, node.stroke)?.path === null;
}

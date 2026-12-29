/** How the writer draws a path node: the passes its stroke goes through, and what elements it is then written as. */
import { resolveScreenLength } from '@weasel-js/paint';
import { headsEatShaft, seatFrameOf, withSeatFrames } from '../stroke/seatCut';
import { midsNeedOwnPath } from '../stroke/midMarks';
import { isFrameGroup, withFramesWrapped } from '../geometry/framedWrite';
import { withDashesResolved } from '../stroke/resolvedDashes';
import { pathAsSvgDraws } from '../stroke/openSubpathFill';
import { writesOutlineOn } from '../stroke/outlinedStroke';
import { withSeatedHeads, type SeatedPathNode } from '../stroke/seatedHeads';
import { trimmedMidSourceOf, withTrimsDrawn } from '../stroke/trimmedStroke';
import { IDENTITY_MATRIX, type Matrix, type SvgGroupNode, type SvgNode, type SvgPathNode } from '../types';

/** `nodes` with their strokes as the writer draws them: each in its frame, each dash resolved, dropping a stroke
 *  one leaves drawing nothing, and each trim drawn. */
export function strokesAsWritten(nodes: readonly SvgNode[], warn?: (message: string) => void, parent: Matrix = IDENTITY_MATRIX): SvgNode[] {
  return withSeatFrames(withTrimsDrawn(withDashesResolved(withFramesWrapped(nodes)), parent, warn), parent);
}

/** A path as SVG has to be told to draw it: see `pathAsSvgDraws` and `withSeatedHeads`. */
export function pathDrawn(node: SvgPathNode): SeatedPathNode | SvgGroupNode {
  const asDrawn = pathAsSvgDraws(node);
  return asDrawn.kind === 'path' ? withSeatedHeads(asDrawn) : withSeatFrames([asDrawn], seatFrameOf(node))[0] as SvgGroupNode;
}

/** Whether `node`'s stroke is written as its outline: one SVG cannot draw or would draw in parts, or heads that eat the whole line. */
export const drawsOutline = (node: SeatedPathNode): boolean =>
  writesOutlineOn(node.path, node.stroke) || (!node.seat && headsEatShaft(node));

export function hasZeroWidth(node: SeatedPathNode): boolean {
  return node.stroke !== undefined && resolveScreenLength(node.stroke.width, 1) === 0;
}

/** Whether `node`'s mid markers are drawn by a path of their own after it (`midSitesPath`): a cut shaft's
 *  (`withSeatedHeads`), and a line whose cut corners would put two on one vertex. */
export const drawsMidApart = (node: SeatedPathNode): boolean =>
  !drawsOutline(node) && !hasZeroWidth(node) && node.stroke !== undefined
  && (node.seat?.midApart === true || trimmedMidSourceOf(node) !== undefined || midsNeedOwnPath(node.path, node.stroke));

/** Whether elements after `node`'s own `<path>` draw its stroke, or part of it. */
export const drawsStrokeApart = (node: SeatedPathNode): boolean => drawsOutline(node) || drawsMidApart(node);

/**
 * What a path node is written as: one `<path>`; a `stroke-group`, the path and then the elements that draw its
 * stroke; a `<g>` of the `parts` SVG draws it in; or nothing.
 */
export type PathForm = 'path' | 'stroke-group' | 'parts' | 'nothing';

export function pathFormOf(node: SvgPathNode, parent = seatFrameOf(node)): PathForm {
  let [n] = strokesAsWritten([node], undefined, parent);
  if (n && isFrameGroup(n)) [n] = n.children;
  if (!n) return 'nothing';
  const drawn = n.kind === 'path' ? pathDrawn(n) : n;
  if (drawn.kind !== 'path') return 'parts';
  return drawsStrokeApart(drawn) ? 'stroke-group' : 'path';
}

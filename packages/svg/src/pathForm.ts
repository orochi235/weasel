/** How the writer draws a path node: the passes its stroke goes through, and what elements it is then written as. */
import { headsEatShaft } from './seatCut';
import { isFrameGroup, withFramesWrapped } from './framedWrite';
import { withDashesResolved } from './resolvedDashes';
import { pathAsSvgDraws } from './openSubpathFill';
import { writesOutlineOn } from './outlinedStroke';
import { withSeatedHeads, type SeatedPathNode } from './seatedHeads';
import { withTrimsDrawn } from './trimmedStroke';
import type { SvgGroupNode, SvgNode, SvgPathNode } from './types';

/** `nodes` with their strokes as the writer draws them: each in its frame, each dash resolved, dropping a stroke
 *  one leaves drawing nothing, and each trim drawn. */
export function strokesAsWritten(nodes: readonly SvgNode[]): SvgNode[] {
  return withTrimsDrawn(withDashesResolved(withFramesWrapped(nodes)));
}

/** A path as SVG has to be told to draw it: see `pathAsSvgDraws` and `withSeatedHeads`. */
export function pathDrawn(node: SvgPathNode): SeatedPathNode | SvgGroupNode {
  const asDrawn = pathAsSvgDraws(node);
  return asDrawn.kind === 'path' ? withSeatedHeads(asDrawn) : asDrawn;
}

/** Whether `node`'s stroke is written as its outline: one SVG cannot draw or would draw in parts, or heads that eat the whole line. */
export const drawsOutline = (node: SeatedPathNode): boolean =>
  writesOutlineOn(node.path, node.stroke) || (!node.seat && headsEatShaft(node.path, node.stroke));

/** Whether a cut shaft's mid markers are drawn by a path of the line as authored after it (`withSeatedHeads`). */
export const drawsMidApart = (node: SeatedPathNode): boolean =>
  !drawsOutline(node) && node.seat?.midApart === true && node.stroke !== undefined;

/** Whether elements after `node`'s own `<path>` draw its stroke, or part of it. */
export const drawsStrokeApart = (node: SeatedPathNode): boolean => drawsOutline(node) || drawsMidApart(node);

/**
 * What a path node is written as: one `<path>`; a `stroke-group`, the path and then the elements that draw its
 * stroke; a `<g>` of the `parts` SVG draws it in; or nothing.
 */
export type PathForm = 'path' | 'stroke-group' | 'parts' | 'nothing';

export function pathFormOf(node: SvgPathNode): PathForm {
  let [n] = strokesAsWritten([node]);
  if (n && isFrameGroup(n)) [n] = n.children;
  if (!n) return 'nothing';
  const drawn = n.kind === 'path' ? pathDrawn(n) : n;
  if (drawn.kind !== 'path') return 'parts';
  return drawsStrokeApart(drawn) ? 'stroke-group' : 'path';
}

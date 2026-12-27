/**
 * Which paints a drafted node takes from its container as `'inherit'` rather
 * than as a copy — see `svgNodesToKitDrafts`.
 */
import { deepEqual } from '@weasel-js/registry';
import type { SvgGroupNode, SvgNode, SvgPaint } from '../types';

/** For each paint, the opacity its container's was faded by, where a child
 *  can take it whole: a solid one, which no child's box changes. */
export type Takes = { fill?: number; stroke?: number };
export const NO_TAKES: Takes = {};

/** Whether `n` leaves `paint` to its container: one it sets none of, or a group that states nothing of it. */
const leaves = (n: SvgNode, paint: 'fill' | 'stroke'): boolean =>
  n.kind !== 'image' && (n.inherits?.[paint] === true || (n.kind === 'group' && n[paint] === undefined));

/** Which paints `n` takes from its container as `'inherit'`: those it leaves
 *  to it, when it is faded no further than the source was, and not a framed path's stroke. */
export function takesOf(n: SvgNode, from: Takes, k: number): { fill: boolean; stroke: boolean } {
  // A framed path's stroke is drawn in its frame, where its container's is not.
  const framed = n.kind === 'path' && n.frame !== undefined;
  return { fill: leaves(n, 'fill') && from.fill === k, stroke: !framed && leaves(n, 'stroke') && from.stroke === k };
}

const solidOrNone = (p: SvgPaint | undefined): boolean => p?.kind === 'solid' || p?.kind === 'none';

/** What `group`'s children can take from its container. */
export function groupTakes(group: SvgGroupNode, takes: { fill: boolean; stroke: boolean }, k: number): Takes {
  const fill = leaves(group, 'fill') ? takes.fill : solidOrNone(group.fill);
  const stroke = leaves(group, 'stroke') ? takes.stroke : solidOrNone(group.stroke?.paint);
  return { ...(fill ? { fill: k } : {}), ...(stroke ? { stroke: k } : {}) };
}

/** What the children of `group`, which is drafted as nothing, can take from the container around it: what `group` could
 *  itself. A paint `group` sets is held by no draft. */
export function takesThrough(group: SvgGroupNode, from: Takes, k: number): Takes {
  if (group.animatedFrom) return NO_TAKES;
  const passes = (paint: 'fill' | 'stroke'): boolean => leaves(group, paint) && from[paint] === k;
  return { ...(passes('fill') ? { fill: k } : {}), ...(passes('stroke') ? { stroke: k } : {}) };
}

/**
 * What the children of a mark can take from it. Their paint is that of the mark's `<g>`, `group`, which is no draft, so
 * they take one only where the mark's own element `own` holds the same. `k` is the opacity `own` is faded by.
 */
export function markTakes(group: SvgGroupNode, own: SvgNode, takes: { fill: boolean; stroke: boolean }, k: number): Takes {
  if ((own.kind !== 'path' && own.kind !== 'text') || own.animatedFrom) return NO_TAKES;
  const from = groupTakes(group, takes, k);
  const holds = (paint: 'fill' | 'stroke'): boolean =>
    own.inherits?.[paint] === true || (group[paint] !== undefined && deepEqual(own[paint], group[paint]));
  return { ...(from.fill !== undefined && holds('fill') ? { fill: k } : {}), ...(from.stroke !== undefined && holds('stroke') ? { stroke: k } : {}) };
}

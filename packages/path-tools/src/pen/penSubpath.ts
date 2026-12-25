/** Finding a subpath the pen marked at one moment in a node's path as it is later. */
import { pathToAnchors, type PenAnchor, type PolygonPath } from '@weasel-js/geom';

type Pt = { x: number; y: number } | undefined;
const samePt = (a: Pt, b: Pt): boolean => a === b || (!!a && !!b && a.x === b.x && a.y === b.y);

function sameAnchor(a: PenAnchor, b: PenAnchor): boolean {
  if (a.x !== b.x || a.y !== b.y || !samePt(a.inHandle, b.inHandle) || !samePt(a.outHandle, b.outHandle)) return false;
  const ca = a.corner, cb = b.corner;
  return ca === cb || (!!ca && !!cb && ca.shape === cb.shape && ca.radius === cb.radius);
}

const sameSub = (a: readonly PenAnchor[], b: readonly PenAnchor[]): boolean =>
  a.length === b.length && a.every((anchor, i) => sameAnchor(anchor, b[i]));

/**
 * Where subpath `sub` of `captured`, a node's path as the pen found it, is in
 * `now`, the same node's path later, both in the node's stored coordinates;
 * null when it cannot be told. A subpath of `now` exactly equal to one of
 * `captured`'s is that subpath, wherever its index moved, paired one to one in
 * order, so none can be claimed as another. Without an exact match, the
 * subpath at the same index stands in only while the count is unchanged, it
 * pairs with no other, it is open, and its `end` anchor has not moved.
 */
export function subpathNow(captured: PolygonPath, sub: number, end: 'first' | 'last', now: PolygonPath): number | null {
  const was = pathToAnchors(captured), is = pathToAnchors(now);
  const pairedTo = new Map<number, number>();
  const taken = new Set<number>();
  was.anchors.forEach((anchors, i) => {
    const j = is.anchors.findIndex((other, k) => !taken.has(k) && was.closed[i] === is.closed[k] && sameSub(anchors, other));
    if (j < 0) return;
    pairedTo.set(i, j);
    taken.add(j);
  });
  const exact = pairedTo.get(sub);
  if (exact !== undefined) return exact;
  const wanted = was.anchors[sub], here = is.anchors[sub];
  if (!wanted || !here || was.anchors.length !== is.anchors.length || taken.has(sub) || is.closed[sub]) return null;
  const a = end === 'first' ? wanted[0] : wanted.at(-1), b = end === 'first' ? here[0] : here.at(-1);
  return a && b && a.x === b.x && a.y === b.y ? sub : null;
}

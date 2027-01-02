/** Whether a pick lands on what a container paints over its children, and where that was painted. */
import type { Affine, Path } from '@weasel-js/geom';
import type { NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { paintedLater } from './paintPlace';
import { AS_AUTHORED, reaches, type ReachLookups } from './pickReach';
import type { PickCandidate, PickQuery } from './pickWalk';

/** Where `q` lands on any of `regions`, which `node` paints over its children, as {@link reaches} answers it: the
 *  place painted last. Null where it misses them all. */
export function paintedOverAt<TPose>(
  node: PickCandidate<TPose>, regions: readonly Path[] | null, q: PickQuery<TPose>,
  parentsOf: (node: PickCandidate<TPose>) => readonly PickCandidate<TPose>[],
  copying: boolean, lookups: ReachLookups<TPose>, shapes: NodeShapes | undefined, standIn: boolean,
): readonly number[] | null {
  if (regions === null) return null;
  let last: readonly number[] | null = null;
  const pose = undefined as TPose;
  for (const region of regions) {
    const at = reaches(node, pose, undefined, undefined, askingOf(region, node, q), parentsOf, copying, lookups, shapes, standIn);
    if (at !== null && (last === null || paintedLater(at, last))) last = at;
    if (last === AS_AUTHORED) break;
  }
  return last;
}

/** `q` asked of `region`, world paint of `node`'s, in place of the node. */
function askingOf<TPose>(region: Path, node: PickCandidate<TPose>, q: PickQuery<TPose>): PickQuery<TPose> {
  const asked = q.ofPaint?.() ?? (q as PickQuery<unknown>);
  // Tested as a group is: all of the region it covers.
  const painted: PickCandidate<unknown> = { id: node.id, kind: 'group', layer: node.layer, pose: region, data: null };
  return {
    intersectClips: q.intersectClips,
    hits: (_node, _pose, _derived, _inherited, shapes) => asked.hits(painted, region, region, undefined, shapes),
    clipAdmits: (clip, _node, _pose, _derived, shapes) => asked.clipAdmits(clip, painted, region, region, shapes),
    ...(q.inCopy ? {
      inCopy: (m: Affine) => {
        const inCopy = q.inCopy!(m);
        return inCopy && askingOf(region, node, inCopy);
      },
    } : {}),
  };
}

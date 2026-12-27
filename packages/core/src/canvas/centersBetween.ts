import { boundsOfPaths, pathIntersectsRect, type Path } from '@weasel-js/geom';
import { pickWalk, type AdapterPickGates, type PickCandidate, type PickQuery, type PickSource } from 'canvas/pickWalk';
import { adapterPickSource, type PickAdapter } from 'canvas/adapterPickSource';
import { poseDescriptorForNode, visualBoundsViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { regionBoundsOf } from 'core/geometry/regionHit';
import { rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import type { Bounds } from 'core/viewport/fitViewToBounds';

/**
 * A range for the select tool over a bare adapter: every node a pick can reach, and its ancestors' clips leave
 * showing, whose center lies in the box `from` and `to` span, as each is drawn in world (turned and framed), in paint
 * order. Empty when either end is not reachable.
 */
export function centersBetween<TPose>(
  adapter: PickAdapter<TPose>,
  descriptor: PoseDescriptor<TPose>,
  gates: AdapterPickGates = {},
): (from: string, to: string) => string[] {
  return centersAmong(() => adapterPickSource(adapter, gates), descriptor);
}

/** {@link centersBetween} over any pick source, so a range passes over what that source's walk
 *  does: a scene's locked and hidden layers among them. A node on a parallax plane is boxed
 *  where it is painted, in the asking camera's world. */
export function centersAmong<TPose>(
  source: () => PickSource<TPose>,
  descriptor: PoseDescriptor<TPose>,
): (from: string, to: string) => string[] {
  return (from, to) => {
    const boxes = new Map<string, Bounds>();
    const ids = pickWalk<TPose>(source(), boxQuery(boxes, descriptor, null));
    const a = boxes.get(from);
    const b = boxes.get(to);
    if (!a || !b) return [];
    const x0 = Math.min(a.x, b.x), y0 = Math.min(a.y, b.y);
    const x1 = Math.max(a.x + a.width, b.x + b.width), y1 = Math.max(a.y + a.height, b.y + b.height);
    return ids.filter((id) => {
      const r = boxes.get(id)!;
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
    });
  };
}

/** A query every node that draws and that its clips leave showing passes, recording each one's box into `boxes`, carried out of `plane`
 *  when it has one. */
function boxQuery<TPose>(boxes: Map<string, Bounds>, descriptor: PoseDescriptor<TPose>, plane: PlaneMap | null): PickQuery<TPose> {
  const boxOf = (node: PickCandidate<TPose>, pose: TPose, derived?: Path | null): Bounds | null => {
    if (derived) return boundsOfPaths([derived]);
    const own = poseDescriptorForNode(descriptor, node);
    // A path that draws nothing has no box, where `visualBoundsViaDescriptor` answers a point at the origin.
    return regionBoundsOf(node, pose, own as PoseDescriptor<unknown>) === null ? null : visualBoundsViaDescriptor(pose, own);
  };
  return {
    intersectClips: true,
    hits: (node, pose, derived) => {
      const box = boxOf(node, pose, derived);
      if (box === null) return false;
      boxes.set(node.id, plane === null ? box : rectFromPlane(plane, box));
      return true;
    },
    // A node its clips hide whole is one no press can reach, so no range takes it either.
    clipAdmits: (clip, node, pose, derived) => {
      const box = boxOf(node, pose, derived);
      return box !== null && pathIntersectsRect(clip, box);
    },
    inPlane: (map) => boxQuery(boxes, descriptor, map),
  };
}

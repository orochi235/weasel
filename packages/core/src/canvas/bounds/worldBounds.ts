import { axisAlignedBounds, unionAabb } from 'core/geometry/unionBounds';
import type { Node, NodeId } from 'core/scene/types';
import { planeToPlane, rectToPlane, type PlaneMap } from 'core/viewport/parallax';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { DrawnBoundsScene, ReaderOptions } from './drawnBounds';

/** Measure each branch in world coordinates, including when its parent has no inverse frame. */
export function worldBoxReader(
  scene: DrawnBoundsScene,
  opts: ReaderOptions,
  paintedMembers: (scene: DrawnBoundsScene, node: Node<unknown, string, unknown>) => readonly NodeId[],
  ownBox: (id: NodeId, pose: unknown) => Bounds | null,
): (id: NodeId, pose: unknown) => Bounds | null {
  const { childrenBoxes, planeOf } = opts;
  const poseOf = opts.worldPoseOf ?? ((id: NodeId) => scene.get(id)?.pose);
  const read = (id: NodeId, pose: unknown): Bounds | null => {
    const own = ownBox(id, pose);
    const node = scene.get(id);
    const members = node && !opts.alone ? paintedMembers(scene, node) : undefined;
    if (!members?.length) return own === null ? null : axisAlignedBounds(own);
    const parentPlane = planeOf?.(node!.layer) ?? null;
    const children = unionAabb(memberBoxes(members, parentPlane));
    childrenBoxes?.set(id, children);
    return children === null ? (own === null ? null : axisAlignedBounds(own)) : unionAabb([own, children]);
  };
  function* memberBoxes(members: readonly NodeId[], parentPlane: PlaneMap | null): Iterable<Bounds> {
    for (const id of members) {
      const pose = poseOf(id);
      if (pose == null) continue;
      const box = read(id, pose);
      if (box === null) continue;
      const layer = planeOf ? scene.get(id)?.layer : undefined;
      const map = layer === undefined ? null : planeToPlane(planeOf?.(layer) ?? null, parentPlane);
      yield map === null ? box : rectToPlane(map, box);
    }
  }
  return read;
}

import type { Path } from '@weasel-js/geom';
import type { AnyScene } from 'core/scene/anyScene';
import type { NodeId } from '@weasel-js/routing';
import { worldPoses } from 'interactions/actions/transforms/poseFrame';
import { mayClip } from '../bounds/contentLevels';
import { sceneDerivedPathOf } from '../nodeDraw/derivedPath';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import { ownClipOf, type ClipBearing } from '../nodeDraw/ownClip';

/** Read the clips imposed by a node's ancestors on its authored instance, in shown scene coordinates.
 *  Build once per pass to share ancestor paths across nodes. */
export function shownClipsAbove(scene: AnyScene, world = worldPoses(scene), scale?: number): (id: NodeId) => readonly Path[] {
  const byAncestor = new Map<NodeId, readonly Path[]>();
  let derived: ReturnType<typeof sceneDerivedPathOf<unknown, string, unknown>> | undefined;
  const including = (id: NodeId | null): readonly Path[] => {
    if (id === null) return [];
    const known = byAncestor.get(id);
    if (known !== undefined) return known;
    const node = scene.get(id);
    if (node === undefined) return [];
    const above = including(node.parent);
    let clips = above;
    if (mayClip(node)) {
      const pose = world(id);
      const path = ownClipOf(node as ClipBearing<unknown>, pose, () => {
        derived ??= sceneDerivedPathOf(scene, (n) => world(n.id));
        return derived(node, pose);
      }, nodeShapesOf(scene), scale);
      if (path !== null) clips = [...above, path];
    }
    byAncestor.set(id, clips);
    return clips;
  };
  return (id) => including(scene.get(id)?.parent ?? null);
}

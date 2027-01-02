import { invert, multiply, transformPath, type Affine, type Path } from '@weasel-js/geom';
import { ownClipOf } from 'canvas/nodeDraw/ownClip';
import { ownCopiesOf } from 'canvas/bounds/copiesAbove';
import type { NodeShapes } from 'canvas/shapeTrait/NodeShape';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';

type SnapNode = Node<unknown, string, unknown>;

export interface SnapPlacement {
  readonly map: Affine | null;
  readonly clips: readonly Path[];
}

const ROOT: readonly SnapPlacement[] = [{ map: null, clips: [] }];

/** A parent's copies enclose its own clip, while clips from above stay in their existing frames. */
export function snapPlacementsOf(
  scene: Scene<unknown, string, unknown>,
  poseOf: (node: SnapNode) => unknown,
  pathOf: (node: SnapNode, pose: unknown) => Path | null | undefined,
  shapes: NodeShapes,
): (parent: NodeId) => readonly SnapPlacement[] {
  const beneath = new Map<NodeId, readonly SnapPlacement[]>();
  const placements = (id: NodeId): readonly SnapPlacement[] => {
    const cached = beneath.get(id);
    if (cached) return cached;
    const stored = scene.nodes.get(id);
    if (!stored) return ROOT;
    beneath.set(id, ROOT);
    const above = stored.parent == null ? ROOT : placements(stored.parent);
    if (!stored.clipFromPose && !stored.clip && !stored.copiesFromPose) {
      beneath.set(id, above);
      return above;
    }

    const node = nodeAsShown(scene.overrides, stored);
    const pose = poseOf(node);
    const clip = ownClipOf(node, pose, () => pathOf(node, pose), shapes);
    const copies = ownCopiesOf(node, pose).filter((map) => invert(map) !== null);
    if (clip === null && copies.length === 0) {
      beneath.set(id, above);
      return above;
    }
    const made: SnapPlacement[] = [];
    for (const outer of above) {
      made.push(withClip(outer, outer.map, clip));
      for (const copy of copies) made.push(withClip(outer, outer.map ? multiply(outer.map, copy) : copy, clip));
    }
    beneath.set(id, made);
    return made;
  };
  return placements;
}

function withClip(outer: SnapPlacement, map: Affine | null, clip: Path | null): SnapPlacement {
  const clips = clip === null ? outer.clips
    : [...outer.clips, map ? transformPath(clip, map, { expandCorners: true }) : clip];
  return { map, clips };
}

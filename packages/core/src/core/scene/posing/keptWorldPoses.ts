import { composesFrames } from './composeFrame';
import { definesFrame, documentPose } from './effectivePose';
import type { Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

/**
 * The world pose of each node as the document stores it, for one read of many: the frame each container gives its
 * children is kept, so a container is folded once however many of them are asked for. `undefined` for an id the scene
 * does not hold. Make one a read, and a new one after an edit.
 */
export function keptWorldPoses<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): (id: NodeId) => TPose | undefined {
  const { compose } = scene.composition;
  const composes = composesFrames(scene.composition);
  /** The world frame a container's children are stored in; null where none is above them. */
  const frames = new Map<NodeId, TPose | null>();
  const frameIn = (id: NodeId | null): TPose | null => {
    if (id === null) return null;
    let frame = frames.get(id);
    if (frame === undefined) {
      const node = scene.get(id);
      const above = frameIn(node?.parent ?? null);
      // An envelope's children share the frame above it.
      frame = node === undefined || !definesFrame(node) ? above
        : above === null ? documentPose(scene, node) : compose(above, documentPose(scene, node));
      frames.set(id, frame);
    }
    return frame;
  };
  return (id) => {
    const node = scene.get(id);
    if (node === undefined) return undefined;
    if (!composes) return documentPose(scene, node);
    // A container already folded is drawn at the frame it gives.
    const own = frames.get(id);
    if (own !== undefined && own !== null && definesFrame(node)) return own;
    const frame = frameIn(node.parent);
    return frame === null ? documentPose(scene, node) : compose(frame, documentPose(scene, node));
  };
}

import { definesFrame, documentPose, type PoseSource } from 'core/scene/posing/effectivePose';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { PoseAdapter } from '../posing/composePose';
import { viewPoseAdapter } from '../layout/scrollOffsets';
import { SceneMembershipError } from '../undo/staleReplay';

/** The document pose of `id`, throwing `SceneMembershipError` when `scene` no longer holds it. */
export function requireDocumentPose<TPose>(scene: PoseSource<TPose>, id: string): TPose {
  const node = scene.get(id as NodeId);
  if (node === undefined) throw new SceneMembershipError(`Scene: no pose for unknown node id "${id}"`);
  return documentPose(scene, node);
}

/** Build a `PoseAdapter` over a `Scene` for `composePose` helpers.
 *  `getParent` returns the live parent at call time so mid-batch
 *  parent updates compose correctly. */
export function scenePoseAdapter(
  scene: PoseSource<unknown>,
): PoseAdapter<unknown> {
  return {
    getPose: (id) => requireDocumentPose(scene, id),
    getParent: (id) => scene.get(id as NodeId)?.parent ?? null,
    definesFrame: (id) => {
      const node = scene.get(id as NodeId);
      return node === undefined || definesFrame(node);
    },
  };
}

/** `scenePoseAdapter` read as the view shows it: each scrolled container's
 *  children moved by its offset. For a gesture, which reads the world it
 *  writes back through the same fold, so what it stores is the content
 *  position; the layout pass and other document writers use
 *  `scenePoseAdapter`. */
export function sceneViewPoseAdapter(
  scene: Scene<unknown, string, unknown>,
): PoseAdapter<unknown> {
  return viewPoseAdapter(scene, scenePoseAdapter(scene));
}

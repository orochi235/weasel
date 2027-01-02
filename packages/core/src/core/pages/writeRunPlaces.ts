import { pageIdOfNode } from '../scene/layers/pageMembership';
import type { AnyScene } from 'core/scene/anyScene';
import { AUTO_POSE_DESCRIPTOR } from '../geometry/autoPoseDescriptor';
import { poseDescriptorForNode, translatePoseViaDescriptor } from '../geometry/poseDescriptor';
import { authoredWorldPose, settleDerivedPoses, type PlacementPose } from '../scene/posing/authoredWorldPose';
import { carriedDescendants, heldInFrame, sceneCarrySource } from '../scene/posing/carryDescendants';
import { composesFrames, composeWorldPose, rebaseLocalPose } from '../scene/posing/composePose';
import { sameValue } from '../scene/posing/sameValue';
import { scenePoseAdapter } from '../scene/store/scenePoseAdapter';
import type { NodeId, RectPose } from '../scene/types';
import { pageIdsOf, pagePoses, runPose } from './pageNodes';
import type { Page, PageLayoutOptions } from './pages';

/** Bring `run`'s page nodes and the run itself to where `layout` places `pages` (`pagePoses`, `runPose`), so the
 *  pages are in place while the edit is still open. A page with no node under `run` is skipped; writes only what
 *  differs. */
export function writeRunPlaces(scene: AnyScene, run: NodeId, pages: readonly Page[], layout: PageLayoutOptions = {}): void {
  const poses = pagePoses(scene, pages, layout);
  const pose = runPose(pages, layout);
  const previous = scene.get(run)!.pose as RectPose;
  const kept = composesFrames(scene.composition) && (pose.x !== previous.x || pose.y !== previous.y)
    ? captureRunArtwork(scene, run) : null;
  const byPage = new Map(pageIdsOf(scene, run).map((id) => [pageIdOfNode(id, scene.get(id)!.page), id]));
  for (const page of pages) {
    const id = byPage.get(page.id);
    if (id === undefined) continue;
    const pose = scene.get(id)!.pose as RectPose;
    const to = { ...pose, ...poses.get(page.id)! };
    if (!sameValue(pose, to)) writePagePose(scene, id, pose, to);
  }
  if (!sameValue(previous, pose)) scene.setPose(run, pose);
  if (kept !== null) restoreRunArtwork(scene, kept);
}

function captureRunArtwork(scene: AnyScene, run: NodeId): Map<NodeId, PlacementPose> {
  const poses = scenePoseAdapter(scene);
  const kept = new Map<NodeId, PlacementPose>();
  for (const id of heldInFrame(scene, run, (child) => scene.get(child)?.page !== undefined)) {
    const node = scene.get(id)!;
    const authored = authoredWorldPose(poses, scene.composition, id, node.pose);
    const shown = node.derivePose === undefined ? authored : composeWorldPose(poses, id, scene.composition.compose);
    kept.set(id, { authored, shown });
  }
  return kept;
}

function restoreRunArtwork(scene: AnyScene, kept: Map<NodeId, PlacementPose>): void {
  if (kept.size === 0) return;
  const poses = scenePoseAdapter(scene);
  const { compose, decompose } = scene.composition;
  scene.unlocked(() => {
    for (const [id, { authored }] of kept) {
      const node = scene.get(id)!;
      if (node.derivePose !== undefined) continue;
      kept.delete(id);
      const local = rebaseLocalPose(poses, authored, node.parent, compose, decompose);
      if (local !== null && !sameValue(node.pose, local)) scene.setPose(id, local);
    }
    settleDerivedPoses(scene, poses, kept);
  });
}

function writePagePose(scene: AnyScene, id: NodeId, from: RectPose, to: RectPose): void {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (composesFrames(scene.composition) || (dx === 0 && dy === 0)) {
    scene.setPose(id, to);
    return;
  }
  const carried = carriedDescendants(
    sceneCarrySource(scene), id,
    (pose, child) => translatePoseViaDescriptor(pose, dx, dy, poseDescriptorForNode(AUTO_POSE_DESCRIPTOR, scene.get(child)!)),
    undefined, to,
  );
  scene.setPose(id, to);
  if (carried.size === 0) return;
  scene.unlocked(() => {
    for (const [child, pose] of carried) scene.setPose(child, pose);
  });
}

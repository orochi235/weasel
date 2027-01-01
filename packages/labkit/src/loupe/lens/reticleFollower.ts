import {
  effectivePose,
  type RectPose,
  type TransformFollower,
  type TransformPreviewNode,
  writtenBy,
} from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { patchAt } from '@weasel-js/loupe';
import { lensesOf, lensIdsOf, settingsOf, shownSettingsOf } from './lensScene';
import type { LensScene } from './lensTypes';

const centerOf = (p: RectPose) => ({ x: p.x + p.width / 2, y: p.y + p.height / 2 });
const sameSize = (a: RectPose, b: RectPose) => a.width === b.width && a.height === b.height;

/** Each pinned or Follow reticle whose body `poses` resizes, at the patch the body would then show. `poses` is the
 *  transform's stored pose for every node it writes, a reticle moved alongside its body included. A reticle it does
 *  not write keeps its center: where it is `drawn`, for a preview, so a pose another writer holds it at (a Follow
 *  hold taken mid-drag) is not covered by its stored one, and its stored one for a commit. */
function resized<C>(
  scene: LensScene<C>,
  poses: ReadonlyMap<string, unknown>,
  drawn: boolean,
  heldAtStart?: Set<string>,
): TransformPreviewNode[] {
  const out: TransformPreviewNode[] = [];
  for (const [id, pose] of poses) {
    const body = scene.get(id as never);
    if (body?.data.role !== 'lens-body' || body.data.aim === 'glass') continue;
    const ids = lensIdsOf(scene, id);
    const reticle = ids ? scene.get(ids.reticle) : undefined;
    if (!ids || !reticle) continue;
    if (heldAtStart?.has(ids.reticle)) {
      if (body.data.aim === 'follow' && scene.overrides.read(ids.reticle)?.pose) continue;
      heldAtStart.delete(ids.reticle);
    }
    const written = poses.get(ids.reticle) as RectPose | undefined;
    const at = written ?? (drawn ? effectivePose(scene, reticle) : reticle.pose);
    const factor = drawn ? shownSettingsOf(scene, ids.lensId)?.factor : body.data.factor;
    const next = patchAt(pose as RectPose, factor ?? body.data.factor, centerOf(at));
    if (!sameSize(next, at) || (drawn && !written && !sameSize(next, reticle.pose)))
      out.push({ id: ids.reticle, pose: next });
  }
  return out;
}

/**
 * The transform follower that keeps a reticle the size of its lens's patch while a resize changes its body, for the
 * lens canvas's `transformFollowers` dep (`useTransformFollower`). A Glass reticle derives its pose and needs none, and
 * a held Follow reticle is previewed by its hold. What a resize commits is the same either way.
 */
export function reticleFollower<C>(scene: LensScene<C>): TransformFollower {
  // Follow reticles a writer holds as the drag begins, such as the lens API's pointer hold, which sizes them from
  // the body's previewed pose itself; a preview here would cover it at the stored center.
  let held = new Set<string>();
  return {
    begin() {
      held = new Set(
        lensesOf(scene)
          .filter((l) => settingsOf(scene, l.lensId)?.aim === 'follow')
          .map((l) => l.reticle as string)
          .filter((id) => scene.overrides.read(id as never)?.pose),
      );
    },
    preview: (frame) => resized(scene, frame, true, held),
    finish(ops, label) {
      const written = writtenBy(scene as never, ops);
      if (written === null) return [...ops];
      const poses = new Map([...written].map(([id, w]) => [id, w.pose]));
      const follow = resized(scene, poses, false).map((r) =>
        coreOps.setPose({
          id: r.id,
          from: poses.get(r.id) ?? scene.get(r.id as never)?.pose,
          to: r.pose,
          label,
        }),
      );
      return [...ops, ...follow];
    },
  };
}

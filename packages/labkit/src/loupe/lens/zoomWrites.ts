import { effectivePose, type PoseHold, type RectPose } from '@weasel-js/core';
import { centerOf, patchAt } from '@weasel-js/loupe';
import type { NodeId } from '@weasel-js/routing';
import { applyLensOps, lensIdsOf, setLensOps, settingsOf, shownSettingsOf } from './lensScene';
import type { LensNodeData, LensScene } from './lensTypes';

/** Previews a lens's zoom in the scene, then records the final factor when the edit ends. */
export function createZoomWrites<C>(scene: LensScene<C>, lensId: string) {
  let edit: { hold: PoseHold<RectPose>; factor: number } | null = null;
  return {
    get open() {
      return edit !== null;
    },
    write(factor: number) {
      const ids = lensIdsOf(scene, `${lensId}:body`);
      const body = ids && scene.get(ids.body);
      if (!ids || !body || shownSettingsOf(scene, lensId)?.factor === factor) return;
      edit ??= { hold: scene.overrides.hold(), factor };
      edit.factor = factor;
      const data = (stored: unknown) => {
        const node = stored as LensNodeData<C>;
        return node.role === 'lens-body' ? { ...node, factor } : stored;
      };
      const frame: [NodeId, { data?: typeof data; pose?: RectPose }][] = [[ids.body, { data }]];
      const reticle = scene.get(ids.reticle);
      if (
        body.data.role === 'lens-body' &&
        body.data.aim !== 'glass' &&
        reticle &&
        !edit.hold.others().has(ids.reticle)
      ) {
        const at = centerOf(reticle.pose);
        frame.push([ids.reticle, { pose: patchAt(effectivePose(scene, body), factor, at) }]);
      }
      edit.hold.show(frame);
    },
    settle() {
      const was = edit;
      edit = null;
      if (!was) return;
      const { factor, hold } = was;
      try {
        if (settingsOf(scene, lensId)?.factor !== factor) {
          applyLensOps(scene, setLensOps(scene, lensId, { factor }));
        }
      } finally {
        hold.drop();
      }
    },
    cancel() {
      const was = edit;
      edit = null;
      was?.hold.drop();
    },
  };
}

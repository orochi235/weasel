/**
 * Whether an element is drawn, as a clip target: `<id>.display`, 1 where the element shows and 0
 * where it is `display="none"`. A timeline track's `shown` is one, hiding a Lottie layer outside its
 * in and out points. Shown values hide each leaf under the element through a ply's alpha; a
 * committed one hides or shows the element's node itself.
 */
import { createTarget, type Target } from '@weasel-js/animator';
import type { NodeId, PoseOverride } from '@weasel-js/core';
import type { SvgClipScene } from './smilGeometry';

/** The display target of the element drafted as `node`, hiding the leaf nodes `leaves` while it shows 0. */
export function createDisplayTarget(scene: SvgClipScene, node: string, leaves: readonly string[]): Target<number> {
  const nid = node as NodeId;
  const plies = new Map(leaves.map((id) => [id as NodeId, { alpha: 0 } as PoseOverride<unknown, Record<string, unknown>>]));
  const target: Target<number> = createTarget<number>({
    get: () => (scene.isHidden(nid) ? 0 : 1),
    set(value) {
      if (!scene.get(nid)) return;
      scene.untracked(() => scene.setHidden(nid, value < 0.5));
    },
    show(value) {
      const hide = target.active && value < 0.5;
      for (const [id, ply] of plies) {
        if (!hide) scene.overrides.clear(id, ply);
        else if (scene.get(id) && !scene.overrides.has(id, ply)) scene.overrides.set(id, ply);
      }
    },
    publish: () => scene.overrides.commit(),
  });
  return target;
}

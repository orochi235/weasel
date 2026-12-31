/**
 * Whether an element is drawn, as a clip target: `<id>.display`, 1 where the element shows and 0
 * where it is `display="none"`. A timeline track's `shown` is one, hiding a Lottie layer outside its
 * in and out points. Shown values hide each leaf under the element through a ply's alpha, and show a
 * node hidden for the element's `display` through a ply's `hidden`; a committed one hides or shows
 * the element's nodes themselves.
 */
import { createTarget, type Target } from '@weasel-js/animator';
import type { PoseOverride } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { SvgClipScene } from './smilGeometry';

type Ply = PoseOverride<unknown, Record<string, unknown>>;

/** The display target of the element drafted as `nodes`, hiding the leaf nodes `leaves` while it shows 0 and showing those
 *  of `hiddenForIt` that are hidden while it shows 1: any other hidden node is hidden for a reason of its own. */
export function createDisplayTarget(
  scene: SvgClipScene, nodes: readonly string[], hiddenForIt: readonly string[], leaves: readonly string[],
): Target<number> {
  const plies = (ids: readonly string[], ply: () => Ply) => new Map(ids.map((id) => [id as NodeId, ply()]));
  const faded = plies(leaves, () => ({ alpha: 0 }));
  const revealed = plies(hiddenForIt, () => ({ hidden: false }));
  const lay = (over: ReadonlyMap<NodeId, Ply>, wanted: (id: NodeId) => boolean): void => {
    for (const [id, ply] of over) {
      if (!wanted(id)) scene.overrides.clear(id, ply);
      else if (scene.get(id) && !scene.overrides.has(id, ply)) scene.overrides.set(id, ply);
    }
  };
  const target: Target<number> = createTarget<number>({
    get: () => (nodes.some((id) => scene.get(id as NodeId)?.hidden !== true) ? 1 : 0),
    set(value) {
      scene.untracked(() => {
        for (const id of nodes) if (scene.get(id as NodeId)) scene.setHidden(id as NodeId, value < 0.5);
      });
    },
    show(value) {
      const shows = target.active && value >= 0.5;
      lay(faded, () => target.active && !shows);
      lay(revealed, (id) => shows && scene.get(id)?.hidden === true);
    },
    publish: () => scene.overrides.commit(),
  });
  return target;
}

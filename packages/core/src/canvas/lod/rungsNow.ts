/**
 * The rungs a view of a scene draws now, for a pick on a canvas a render worker paints. The worker keeps the view's
 * record and tells the page the rung it drew each node at; before its first frame, each is worked out here by size.
 */
import type { DrawCommand } from '@weasel-js/renderer';
import { deriveParallaxView } from 'core/viewport/parallax';
import type { View } from 'core/viewport/view';
import { DRAWS_SELF } from 'core/scene/nodeFields/drawnParts';
import { hiddenLayerIds, nodeGates } from 'core/scene/nodeState/nodeGates';
import { drawnPoseOf } from 'core/scene/poseWrites/outputGrid';
import { nodeAsShown, shownGateSource } from 'core/scene/nodeState/nodeAsShown';
import { asNodeId, type Scene } from 'core/scene/types';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import { scenePaintedPoseOf } from '../nodeDraw/derivedPath';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import { overlaidLabelOf } from '../shapeTrait/overlaidLabel';
import { splitMarkedChildren } from '../sceneSlot/overChildren';
import { pixelScaleCtx } from '../headless/pixelScale';
import { wrapNodeOutput } from '../sceneSlot/wrapNodeOutput';
import type { LodDrawn, LodPick } from './lodState';
import { createLodWalk, type LodOptions } from './lodWalk';
import type { LodSkips } from './lodSkips';

/** A node drawn in full, for one the worker did not name. */
const FULL: LodPick = { rung: 'full', skip: false };

/**
 * What `view` draws each node of `scene` as, at `dpr` device pixels per CSS pixel. `drew` is what the view's painter
 * said of its last frame, which settles every node's rung, one it did not name being drawn in full; with none yet,
 * each node takes the rung its size reaches. A node the scene's gates now keep from drawing itself has no rung,
 * whatever the painter last drew. `layerIsPainted` is the view's gate over the scene's own layer flags. It reads the
 * scene as it stands, so build one per pick. What a container paints over its children is taken to be the kit's own label: a worker module's
 * `drawOne` is out of the page's reach.
 */
export function rungsNow<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  at: { view: View; dpr: number; options?: LodOptions; layerIsPainted?: (layer: string) => boolean; drew?: LodSkips | null },
): LodDrawn {
  const { view, dpr, options, layerIsPainted, drew } = at;
  const shapes = nodeShapesOf(scene);
  const walk = createLodWalk({ shapes, dpr, ...(options ? { options } : {}) });
  const hidden = hiddenLayerIds(scene);
  const gates = nodeGates(shownGateSource(scene), (layer) => hidden?.has(layer) !== true && layerIsPainted?.(layer) !== false);
  const poseOf = scenePaintedPoseOf(scene);
  const drawnAt = drawnPoseOf<TData, TPose>(scene);
  const planes = new Map<string, View>();
  for (const l of scene.layers) if (l.parallax) planes.set(l.id, deriveParallaxView(view, l.parallax));

  /** `id` as the view draws it, or null for a node that draws nothing of its own. */
  const drawn = (id: string) => {
    const node = scene.get(asNodeId(id));
    if (node === undefined) return null;
    const shown = nodeAsShown(scene.overrides, node);
    if ((gates.parts(shown) & DRAWS_SELF) === 0) return null;
    const pose = poseOf(node);
    return { node, shown, pose: drawnAt ? drawnAt(shown, pose) : pose, view: planes.get(node.layer) ?? view };
  };
  const picks = new Map<string, LodPick | null>();
  const pickOf = (id: string): LodPick | null => {
    let pick = picks.get(id);
    if (pick === undefined) {
      const d = drawn(id);
      if (d === null) pick = null;
      else if (drew) {
        const rung = drew.rungOf(id);
        pick = rung === undefined ? FULL : { rung, skip: drew.skips(id) };
      } else pick = walk.pick(d.shown, d.pose, d.view);
      picks.set(id, pick);
    }
    return pick;
  };
  return {
    rungOf: (id) => pickOf(id)?.rung,
    skips: (id) => pickOf(id)?.skip === true,
    ...(drew ? { generation: () => drew.generation() } : {}),
    collapsedAbove(ancestors) {
      for (let i = ancestors.length - 1; i >= 0; i--) if (pickOf(ancestors[i]!.id)?.skip === true) return ancestors[i]!.id;
      return null;
    },
    paintedOver(id): readonly DrawCommand[] | undefined {
      const d = drawn(id);
      if (d === null || !d.node.children?.length) return undefined;
      // A group's own painting puts nothing else over its children, and a pick asks this of every node it visits.
      if (d.node.kind === 'group' && overlaidLabelOf(d.shown as never) === undefined) return undefined;
      const rung = pickOf(id)?.rung;
      const own = defaultDrawOne(d.shown, d.pose, d.view, { ...pixelScaleCtx(d.view, dpr), shapes, ...(rung === undefined ? {} : { rung }) });
      const over = splitMarkedChildren(wrapNodeOutput(own, d.pose, 1))?.over ?? [];
      return over.length > 0 ? over : undefined;
    },
  };
}

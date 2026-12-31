import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { hiddenLayerIds } from 'core/scene/nodeState/nodeGates';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import { rectFromPlane } from 'core/viewport/parallax';
import { sceneContentBounds, type ContentBoundsOptions } from './contentBounds';
import { defaultLabelBounds } from '../nodeDraw/defaultDrawOne';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import { overlaidLabelOf } from '../shapeTrait/overlaidLabel';

export function contentLabelBounds<TPose>(
  scene: Scene<unknown, string, TPose>,
  poseOf: (node: Node<unknown, string, TPose>) => TPose,
  opts: Pick<ContentBoundsOptions, 'planeOf' | 'scale' | 'layerDraws'>,
): Bounds | null {
  const labels = new Map<NodeId, Bounds>();
  const shapes = nodeShapesOf(scene);
  for (const node of scene.nodes.values()) {
    const shown = nodeAsShown(scene.overrides, node);
    if (overlaidLabelOf(shown) === undefined) continue;
    const label = defaultLabelBounds(shown, poseOf(node), shapes);
    if (label !== null) {
      const plane = opts.planeOf?.(node.layer);
      labels.set(node.id, plane ? rectFromPlane(plane, label) : label);
    }
  }
  if (labels.size === 0) return null;
  const hidden = hiddenLayerIds(scene);
  const labelOf = (id: NodeId) => labels.get(id) ?? null;
  return sceneContentBounds(scene, labelOf, poseOf, {
    ...opts, ownBoxOf: labelOf, layerDraws: opts.layerDraws ?? ((layer) => hidden?.has(layer) !== true),
  });
}

/** Where edge labels land once their routes place them. */
import { IDENTITY_POSE_COMPOSITION, createScene, effectivePose, type RectPose } from '@weasel-js/core';
import { edgeIdOf, edgeLabelIdOf, endLabelIdOf, withDiagramRegistry, type DataEdge, type DiagramSpec } from '@weasel-js/diagram';
import type { Rect } from '@weasel-js/geom';

/** The ids of every label `e` may have: along its route and at either end. */
const labelIdsOf = (e: DataEdge): string[] => {
  const id = edgeIdOf(e);
  return [edgeLabelIdOf(id), endLabelIdOf(id, 'from'), endLabelIdOf(id, 'to')];
};

/**
 * The world boxes of `edges`' labels among `specs`, which are in world. A label's spec holds only its size; its
 * place derives from its edge's path, so the specs go into a scratch scene to read it.
 */
export function labelBoxesFor(specs: readonly DiagramSpec[], edges: readonly DataEdge[]): Rect[] {
  const ids = new Set(edges.flatMap(labelIdsOf));
  if (!specs.some((s) => ids.has(s.id as string))) return [];
  const scene = createScene<unknown, string, RectPose>({
    systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), composition: IDENTITY_POSE_COMPOSITION as never,
  });
  scene.untracked(() => scene.batch('Measure', () => { for (const s of specs) scene.add(s as never); }));
  return [...ids].flatMap((id) => {
    const node = scene.get(id as never);
    if (node === undefined) return [];
    const { x, y, width, height } = effectivePose(scene as never, node as never) as RectPose;
    return [{ x, y, width, height }];
  });
}

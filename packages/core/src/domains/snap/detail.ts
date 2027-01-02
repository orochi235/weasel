/** What of a scene a gesture's view shows at its zoom, as a snap source asks it. */
import type { NodeId } from '@weasel-js/routing';
import type { AnyScene } from 'core/scene/anyScene';
import { drawnAsIn } from 'core/scene/nodeFields/drawnAs';
import type { DrawnRungs } from 'core/scene/nodeState/nodeLod';
import type { SnapDetail } from './types';

/** {@link SnapDetail} over what the view last drew, or nothing in a host that says nothing of it. Flags and ids alone, so
 *  it serves a 3D host's session as it does a 2D one's. */
export function snapDetail({
  scene, lod, layerIsPainted,
}: { scene?: AnyScene; lod?: () => DrawnRungs | undefined; layerIsPainted?: (layer: string) => boolean }): SnapDetail {
  const drawn = lod?.();
  if (!scene || (!drawn && !layerIsPainted)) return {};
  const rung = drawnAsIn(scene, drawn);
  return {
    drawnAs: layerIsPainted ? (id) => {
      const layer = scene.get(id as NodeId)?.layer;
      return layer !== undefined && !layerIsPainted(layer) ? null : rung(id);
    } : rung,
    // A view's layer gate can change independently of the LOD record.
    drawnGeneration: layerIsPainted ? NaN : drawn?.generation?.() ?? NaN,
  };
}

let nextLayerGeneration = 0;

/** A gesture's view gate, sampled once per query so sources can reuse results while its answers hold. */
export function createSnapDetail(
  inputs: Parameters<typeof snapDetail>[0],
): () => SnapDetail {
  const { scene, layerIsPainted, lod } = inputs;
  if (!scene || !layerIsPainted) return () => snapDetail(inputs);
  const painted = new Map<string, boolean>();
  let previous: { drawn: DrawnRungs | undefined; generation: number | undefined; detail: SnapDetail } | undefined;
  return () => {
    const layers = scene.layers;
    let changed = painted.size !== layers.length;
    for (const { id } of layers) {
      const shows = layerIsPainted(id);
      if (painted.get(id) !== shows) {
        painted.set(id, shows);
        changed = true;
      }
    }
    if (painted.size !== layers.length) {
      const ids = new Set(layers.map(({ id }) => id));
      for (const id of painted.keys()) if (!ids.has(id)) painted.delete(id);
    }
    const drawn = lod?.();
    const generation = drawn?.generation?.();
    if (!changed && previous && previous.drawn === drawn && previous.generation === generation && (!drawn || generation !== undefined)) return previous.detail;
    const detail = snapDetail({ scene, lod: () => drawn, layerIsPainted: (layer) => painted.get(layer) ?? true });
    detail.drawnGeneration = drawn && generation === undefined ? NaN : --nextLayerGeneration;
    previous = { drawn, generation, detail };
    return detail;
  };
}

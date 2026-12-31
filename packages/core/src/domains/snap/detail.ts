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

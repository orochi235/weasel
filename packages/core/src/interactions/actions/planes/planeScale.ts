import { planeMap, planeToPlane, type ParallaxOptions, type PlaneMap } from 'core/viewport/parallax';
import type { ViewApi } from '../depTypes/depSchema';

/** How far a step measured in the plane `from`'s nodes are stored in reaches in `to`'s, per axis, read now: null when
 *  it is the same step. Read through `view`'s `planeOf` where `inPlane` set one, else from the camera and the scene's
 *  layers. A step of a selection that spans planes is measured in its leading node's plane and carried to each other
 *  node's through this, so it keeps their spacing on screen as a drag does. */
export function planeScaleBetween(
  view: unknown,
  scene: { readonly layers: readonly { readonly id: string; readonly parallax?: ParallaxOptions | undefined }[] },
  from: string | undefined,
  to: string | undefined,
): { x: number; y: number } | null {
  const v = view as ViewApi | undefined;
  if (!v || from === undefined || to === undefined || from === to) return null;
  let m: PlaneMap | null;
  if (v.planeOf) m = planeToPlane(v.planeOf(from), v.planeOf(to));
  else {
    const camera = v.get();
    const own = (layer: string): PlaneMap | null => {
      const p = scene.layers.find((l) => l.id === layer)?.parallax;
      return p ? planeMap(camera, p) : null;
    };
    m = planeToPlane(own(from), own(to));
  }
  return m === null || (m.scale.x === 1 && m.scale.y === 1) ? null : m.scale;
}

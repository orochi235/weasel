import { RIGID_POSE_COMPOSITION } from './composePose';
import { frameSpecOf, specsById, type PlacedSpec } from '../saving/worldSave';

const isNumber = (v: unknown): boolean => typeof v === 'number' && !Number.isNaN(v);

// A version 1–2 save is checked before it is localized too (`specsFromSerialized`), and a localized pose the rigid
// fold could not read would hold NaN.
const isRect = (p: unknown): boolean => {
  const r = p as Record<string, unknown> | null;
  return !!r && typeof r === 'object' && isNumber(r.x) && isNumber(r.y) && isNumber(r.width) && isNumber(r.height);
};

/**
 * `specs`, loaded under `composition`. Without one the scene folds poses with `RIGID_POSE_COMPOSITION`, which reads
 * only rects: a nested node whose pose, or whose frame's, is not one would read back with `NaN` in it, so it
 * throws instead, saying to pass the composition.
 */
export function foldable<T extends PlacedSpec<unknown>>(specs: T[], composition: unknown): T[] {
  if (composition !== undefined && composition !== RIGID_POSE_COMPOSITION) return specs;
  const byId = specsById(specs);
  for (const s of specs) {
    const frame = frameSpecOf(s, byId);
    if (frame === null) continue;
    const bad = !isRect(s.pose) ? s.id : !isRect(frame.pose) ? frame.id : undefined;
    if (bad === undefined) continue;
    throw new Error(
      `loadScene: node "${String(bad)}" is in a container, and its pose is not a rect, which the default `
      + 'composition (RIGID_POSE_COMPOSITION) cannot fold. Pass the composition the scene was made with: '
      + 'loadScene(json, { composition }), or <SceneCanvas composition> beside a serialized `scene`.',
    );
  }
  return specs;
}

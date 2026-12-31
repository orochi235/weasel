import type { NodeId } from '@weasel-js/routing';
import { INHERIT } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';

interface PaintScene {
  get(id: NodeId): { data?: unknown; parent?: string | null } | undefined;
}

const own = (scene: PaintScene, id: NodeId, key: string): unknown => {
  const data = scene.get(id)?.data;
  return data ? getOwn(data as Record<string, unknown>, key) : undefined;
};

const parentOf = (scene: PaintScene, id: NodeId): NodeId | null => (scene.get(id)?.parent ?? null) as NodeId | null;

/** Whether `id`'s `key` is a fill or stroke set to `'inherit'`. */
export const inherits = (scene: PaintScene, id: NodeId, key: string): boolean =>
  (key === 'fill' || key === 'stroke') && own(scene, id, key) === INHERIT;

/** The `key` an `'inherit'` child of `parent` takes, as its source stores it: a record with no paint keeps its
 *  width and dash here, where core's `inheritedPaintIn` answers what is drawn. */
export function authoredPaintAbove(scene: PaintScene, parent: NodeId | null, key: string): unknown {
  let at = parent;
  while (at !== null && inherits(scene, at, key)) at = parentOf(scene, at);
  return at === null ? undefined : own(scene, at, key);
}

/** `id`'s `key` as stored, an `'inherit'` fill or stroke being its source's. */
export function paintBaseOf(scene: PaintScene, id: NodeId, key: string): unknown {
  return inherits(scene, id, key) ? authoredPaintAbove(scene, parentOf(scene, id), key) : own(scene, id, key);
}

/** Whether `id` inherits its `key` from or through one of `ids`. */
export function inheritsFromAny(scene: PaintScene, id: NodeId, ids: ReadonlySet<NodeId>, key: string): boolean {
  for (let at: NodeId | null = id; at !== null && inherits(scene, at, key);) {
    at = parentOf(scene, at);
    if (at !== null && ids.has(at)) return true;
  }
  return false;
}

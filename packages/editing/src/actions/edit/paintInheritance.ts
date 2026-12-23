import type { NodeId } from '@weasel-js/core';
import { INHERIT } from '@weasel-js/paint';
import { getOwn } from '@weasel-js/registry';

interface PaintScene {
  get(id: NodeId): { data?: unknown; parent?: string | null } | undefined;
}

const own = (scene: PaintScene, id: NodeId, key: string): unknown => {
  const data = scene.get(id)?.data;
  return data ? getOwn(data as Record<string, unknown>, key) : undefined;
};

/** `id`'s `key` as stored, an `'inherit'` fill or stroke being its source's. */
export function paintBaseOf(scene: PaintScene, id: NodeId, key: string): unknown {
  let at: NodeId | null = id;
  while (at !== null && (key === 'fill' || key === 'stroke') && own(scene, at, key) === INHERIT) {
    at = (scene.get(at)?.parent ?? null) as NodeId | null;
  }
  return at === null ? undefined : own(scene, at, key);
}

/** For each `'inherit'` node of `ids`, the nearest ancestor among `ids` it inherits `key` from, through
 *  `'inherit'` nodes only. */
export function paintHeirsIn(scene: PaintScene, ids: ReadonlySet<NodeId>, key: string): Map<NodeId, NodeId> {
  const heirs = new Map<NodeId, NodeId>();
  if (key !== 'fill' && key !== 'stroke') return heirs;
  for (const id of ids) {
    if (own(scene, id, key) !== INHERIT) continue;
    const seen = new Set<string>();
    for (let at = scene.get(id)?.parent ?? null; at !== null && !seen.has(at); at = scene.get(at as NodeId)?.parent ?? null) {
      seen.add(at);
      if (ids.has(at as NodeId)) {
        heirs.set(id, at as NodeId);
        break;
      }
      if (own(scene, at as NodeId, key) !== INHERIT) break;
    }
  }
  return heirs;
}

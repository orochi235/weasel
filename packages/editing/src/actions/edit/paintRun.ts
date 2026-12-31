import type { Scene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import { paintInheritors } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';
import { deepEqual } from '@weasel-js/registry';
import { anyLocked } from '../lockedWrites';
import { inheritsFromAny, paintBaseOf } from './paintInheritance';

type PaintScene = Scene<object, string, unknown>;

/** A node a paint gesture edits: the one `id` named at press, and no later node of that id. */
export interface PaintTarget {
  readonly id: NodeId;
  readonly incarnation: number | undefined;
}

export const paintTargets = (scene: PaintScene, ids: readonly NodeId[]): PaintTarget[] =>
  ids.map((id) => ({ id, incarnation: scene.incarnation(id) }));

/** The `data` key an action owns, and the value it makes of the one a node holds. */
export interface PaintEdit {
  readonly key: string;
  readonly merge: (prev: unknown) => unknown;
}

const unchanged = (prev: unknown, next: unknown): boolean =>
  (next === null && prev === undefined) || deepEqual(prev, next, { undefinedAsAbsent: true });

/**
 * The data `edit` leaves each of `targets` it changes with, read off the scene as it stands. Empty while a target
 * still there is locked. A target inheriting from another is left inheriting: both start from the same stored
 * paint, so they end on the same one. So is one whose own result is what it already inherits.
 */
export function paintWrites(scene: PaintScene, targets: readonly PaintTarget[], edit: PaintEdit): Map<NodeId, object> {
  const { key, merge } = edit;
  const live = targets
    .filter(({ id, incarnation }) => incarnation !== undefined && scene.incarnation(id) === incarnation)
    .map(({ id }) => id);
  const writes = new Map<NodeId, object>();
  if (anyLocked(scene as never, live)) return writes;
  const among = new Set(live);
  for (const id of live) {
    if (inheritsFromAny(scene, id, among, key)) continue;
    const base = paintBaseOf(scene, id, key);
    const next = merge(base);
    if (!unchanged(base, next)) writes.set(id, { ...scene.get(id)!.data, [key]: next });
  }
  return writes;
}

export const paintOps = (scene: PaintScene, writes: ReadonlyMap<NodeId, object>): Op[] =>
  [...writes].map(([id, to]) => coreOps.setData<object>({ id: id as string, from: scene.get(id)!.data, to }));

/** What a paint gesture previews. */
export interface PaintPreview {
  /** The nodes to redraw: those it writes, then those that inherit the paint written. */
  ids(): readonly string[];
  /** The data `id` is shown with, or undefined for one this paint only redraws. */
  data(id: string): object | undefined;
}

/** The preview of `edit()` over `targets`, worked out again when the scene or the edit has changed since the last
 *  read, so the data handed back is one object until then. */
export function paintPreview(scene: PaintScene, targets: readonly PaintTarget[], edit: () => PaintEdit): PaintPreview {
  let last: { version: number; edit: PaintEdit; writes: Map<NodeId, object>; ids: string[] } | null = null;
  const read = () => {
    const version = scene.getVersion();
    const now = edit();
    if (last && last.version === version && last.edit === now) return last;
    const writes = paintWrites(scene, targets, now);
    const ids = new Set<string>(writes.keys());
    if (now.key === 'fill' || now.key === 'stroke') {
      for (const id of writes.keys()) for (const heir of paintInheritors(scene, id, now.key)) ids.add(heir);
    }
    return (last = { version, edit: now, writes, ids: [...ids] });
  };
  return { ids: () => read().ids, data: (id) => read().writes.get(id as NodeId) };
}

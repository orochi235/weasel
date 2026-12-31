import type { NodeId } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { AnyScene } from '@weasel-js/core/engine';
import * as coreOps from '@weasel-js/core/ops';
import { INHERIT } from '@weasel-js/paint';
import { deepEqual, getOwn, isPlainObject } from '@weasel-js/registry';
import { authoredPaintAbove, inherits } from './paintInheritance';

const PAINT_KEYS = ['fill', 'stroke'] as const;
type PaintKey = (typeof PAINT_KEYS)[number];

/** The op that keeps the paint `id` shows as its containers change: each `'inherit'` fill or stroke that would take
 *  another value from them, `inheritedAfter`, holds the value it takes now instead. None when neither would. */
export function keepInheritedPaintOps(
  scene: AnyScene, id: NodeId, inheritedAfter: (key: PaintKey) => unknown, label: string,
): Op[] {
  const node = scene.get(id)!;
  const to = dataKeepingPaint(scene, node.data, node.parent ?? null, inheritedAfter);
  return to === node.data ? [] : [coreOps.setData<unknown>({ id: id as string, from: node.data, to, label })];
}

function dataKeepingPaint(
  scene: AnyScene, data: unknown, from: NodeId | null, inheritedAfter: (key: PaintKey) => unknown,
): unknown {
  if (!isPlainObject(data)) return data;
  const kept: Partial<Record<PaintKey, unknown>> = {};
  for (const key of PAINT_KEYS) {
    if (getOwn(data, key) !== INHERIT) continue;
    const now = authoredPaintAbove(scene, from, key) ?? null;
    if (!deepEqual(now, inheritedAfter(key) ?? null, { undefinedAsAbsent: true })) kept[key] = now;
  }
  return Object.keys(kept).length === 0 ? data : { ...data, ...kept };
}

/** `data` of a node moving from parent `from` to parent `to`, showing the paint it shows now: each `'inherit'` fill or
 *  stroke that would take another value there holds the value it takes now. The same object when neither would. */
export function dataMovedUnder(scene: AnyScene, data: unknown, from: NodeId | null, to: NodeId | null): unknown {
  return dataKeepingPaint(scene, data, from, (key) => authoredPaintAbove(scene, to, key));
}

/** `data` for a container going under `parent` around `members`, passing on each fill or stroke a member inherits
 *  from outside and `data` does not state, and what a member then inherits through it. */
export function containerPaint(scene: AnyScene, parent: NodeId | null, members: readonly NodeId[], data: unknown) {
  const passed = parent === null || !isPlainObject(data) ? [] : PAINT_KEYS.filter((key) =>
    getOwn(data, key) === undefined && members.some((id) => inherits(scene, id, key)));
  const passing: unknown = passed.length === 0
    ? data
    : { ...(data as object), ...Object.fromEntries(passed.map((key) => [key, INHERIT])) };
  const inheritedAfter = (key: PaintKey): unknown => {
    const own = passing ? getOwn(passing as Record<string, unknown>, key) : undefined;
    return own === INHERIT ? authoredPaintAbove(scene, parent, key) : own;
  };
  return { data: passing, inheritedAfter };
}

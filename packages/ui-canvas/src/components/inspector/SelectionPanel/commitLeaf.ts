import type { NodeId } from '@weasel-js/routing';
import type { NodePropertiesEntry, Scene } from '@weasel-js/core';
import { prefHoldsValue, prefObjectField } from '@weasel-js/prefs';
import { createWarnOnce, isDev } from '@weasel-js/registry';
import { boundAt } from '@weasel-js/ui/components/PanelCells';
import { declaredField, nodeRoot } from './declaredFields';
import { nodeLeafValue, setAtPath, type PanelLeaf, type PanelPaintAbove, type PanelRecord } from '@weasel-js/ui/components/PanelCells';
import { nodeValueAt, type AnyNode } from './nodeModel';
import type { LeafNext } from '@weasel-js/ui/components/PanelCells';

type Next = LeafNext;

/** The `settle` of the properties entry a node is edited under, if it has one. */
export type SettleOf = (node: AnyNode) => NodePropertiesEntry['settle'];

export const NO_SETTLE: SettleOf = () => undefined;

/** `node` as a panel reads it, with what an `'inherit'` paint on it takes when `paintAbove` is given and it has a
 *  parent. */
export function nodeRecord(node: AnyNode, paintAbove?: (node: AnyNode) => PanelPaintAbove): PanelRecord {
  const valueAt = (path: string): unknown => nodeValueAt(node, path);
  return paintAbove && node.parent != null ? { valueAt, paintAbove: () => paintAbove(node) } : { valueAt };
}

/** `node` as a bound read reads it once `value` is written at `path`: a field bounded by its neighbor in the same
 *  write is held to what that write stores there. */
function recordAfter(node: AnyNode, path: string, value: unknown): PanelRecord {
  const before = nodeRecord(node);
  return {
    valueAt: (at) => {
      if (at === path) return value;
      return at.startsWith(`${path}.`) ? prefObjectField(value as Record<string, unknown>, at.slice(path.length + 1)) : before.valueAt(at);
    },
  };
}

/** Writes, into every node of `ids`, what `next` derives from the value that node holds at the leaf's path, passing
 *  over a locked node. A node whose properties entry has a `settle` stores what that returns, after a write to a
 *  declared field too. */
export function writeLeaf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  ids: readonly NodeId[],
  leaf: PanelLeaf,
  next: Next,
  settleOf: SettleOf,
): void {
  const [head, ...rest] = leaf.path.split('.');
  const declared = declaredField(head);
  for (const id of ids) {
    const node = scene.get(id);
    if (!node || scene.isLocked(id)) continue;
    const held = nodeValueAt(node as AnyNode, leaf.path);
    const given = next(nodeLeafValue(leaf.leaf, held), siblingsOf(node as AnyNode, leaf.path));
    const value = boundAt(leaf.leaf, recordAfter(node as AnyNode, leaf.path, given), given, held);
    const prev = { pose: node.pose as unknown, data: node.data as unknown };
    let written: Roots | null;
    if (declared) {
      const field = nodeRoot(node as AnyNode, head);
      if (rest.length > 0 && field == null) {
        warnPartial(leaf.path, head!);
        continue;
      }
      const to = rest.length === 0 ? value : setAtPath(field as object, rest, value);
      if (to !== field) declared.write(scene, id, to);
      written = prev;
    } else written = rootsWritten(prev, head, rest, value);
    if (written === null) continue;
    const settle = settleOf((scene.get(id) ?? node) as AnyNode);
    if (settle) written = settle(written, prev);
    if (written.pose !== prev.pose) scene.setPose(id, written.pose as TPose);
    if (written.data !== prev.data) scene.update(id, { data: written.data as TData });
  }
}

interface Roots { pose: unknown; data: unknown }

/** `prev` with `value` at `rest` under its `head` root, or `null` for a head naming neither `pose` nor `data`. */
function rootsWritten(prev: Roots, head: string | undefined, rest: readonly string[], value: unknown): Roots | null {
  // `setAtPath` spreads plain objects/arrays down the schema path; consumer `pose`/`data` are assumed
  // plain-object-shaped along it (a class instance's prototype would be dropped by the spread), which the
  // `as TPose`/`as TData` casts in `writeLeaf` rely on. A node holding no data gets the containers the path names.
  if (head === 'pose') return { pose: setAtPath((prev.pose ?? {}) as object, rest, value), data: prev.data };
  if (head === 'data') return { pose: prev.pose, data: setAtPath((prev.data ?? {}) as object, rest, value) };
  return null;
}

/** The object the value at `path` is a field of in `node`: none for a field a path's first segment names. */
function siblingsOf(node: AnyNode, path: string): Record<string, unknown> | undefined {
  const dot = path.lastIndexOf('.');
  if (dot === -1) return undefined;
  const at = path.slice(0, dot);
  const parent = at.includes('.') ? nodeValueAt(node, at) : nodeRoot(node, at);
  return typeof parent === 'object' && parent !== null ? (parent as Record<string, unknown>) : undefined;
}

// It keeps only the latest paths it warned of, so a session of generated schemas cannot grow it without end.
const warnOnce = createWarnOnce();

/** Warn once per path, in dev, of an edit to one field of a declared field a node does not hold, which would
 *  store a partial record of a type with required fields. */
function warnPartial(path: string, head: string): void {
  warnOnce(`weasel: SelectionPanel left "${path}" unsaved on a node with no "${head}" of its own, since one field of it is no whole "${head}". Key the whole "${head}" field, or give the node one first.`, `partial\0${path}`);
}

/** Whether an edit of `leaf` can land: its path is under `pose` or `data`, or names a declared field. */
export const writable = (leaf: PanelLeaf): boolean =>
  /^(pose|data)\../.test(leaf.path) || declaredField(leaf.path.split('.')[0]) !== undefined;

/** Warn once per kind and path, in dev, of a value leaf that `kinds`' schemas key where no edit can land. */
export function warnUnwritable(kinds: readonly string[], leaves: readonly PanelLeaf[]): void {
  if (!isDev()) return;
  for (const leaf of leaves) {
    if (writable(leaf) || !prefHoldsValue(leaf.leaf)) continue;
    for (const kind of new Set(kinds)) {
      warnOnce(`weasel: the properties schema of kind "${kind}" keys a field at "${leaf.path}", which SelectionPanel draws but cannot save. Key it under "pose." or "data." (such as "data.${leaf.path}"), or as a field a node declares ("clip", "units").`, `unwritable\0${kind}\0${leaf.path}`);
    }
  }
}

/**
 * Writes, into every node of `ids`, what `next` derives from the value that
 * node holds at the leaf's path, as one labeled batch. A node whose properties
 * entry has a `settle` stores what that returns.
 */
export function commitLeaf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  ids: readonly NodeId[],
  leaf: PanelLeaf,
  next: Next,
  settleOf: SettleOf = NO_SETTLE,
): void {
  if (!writable(leaf)) return;
  scene.batch(`Edit ${leaf.leaf.name}`, () => writeLeaf(scene, ids, leaf, next, settleOf));
}

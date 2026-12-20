import { sceneMutators } from '../scene/sceneMutators';
import type { NodeId, Scene } from '../scene/types';
import type { OpRegistry } from './registry';
import type { Op } from './types';

/** A node's pose, data, and parent, as a batch of ops leaves them. `pose` is stored in `parent`'s frame. */
export interface WrittenNode {
  pose: unknown;
  data: unknown;
  parent: string | null;
}

/**
 * The pose, data, and parent `ops` leave each node whose pose or data they write, by id, read by applying
 * them to a recorder rather than the scene; null when one cannot be read that
 * way. A node only re-parented, re-layered, inserted, or removed is not in it.
 * A registered op is read through a copy rebuilt from its args by the scene's
 * own `opRegistry`, since several record their undo on first apply and that
 * apply belongs to the real one.
 */
export function writtenBy(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): Map<string, WrittenNode> | null {
  const after = new Map<string, WrittenNode>();
  const inserted = new Map<string, WrittenNode>();
  const parents = new Map<string, string | null>();
  const current = (id: string): WrittenNode | null => {
    const node = after.get(id) ?? inserted.get(id) ?? sc.get(id as NodeId);
    return node ? { pose: node.pose, data: node.data, parent: node.parent ?? null } : null;
  };
  const write = (id: string, field: 'pose' | 'data', value: unknown) => {
    const node = current(id);
    if (node) after.set(id, { ...node, [field]: value });
  };
  const reads = sceneMutators(sc);
  const noop = () => {};
  const recorder = {
    ...reads,
    setPose: (id: string, pose: unknown) => write(id, 'pose', pose),
    setData: (id: string, data: unknown) => write(id, 'data', data),
    setParent: (id: string, parent: string | null) => { parents.set(id, parent); },
    setChildOrder: noop, setLayer: noop, setDependsOn: noop, setLayout: noop,
    setHidden: noop, setLocked: noop, removeNode: noop,
    insertNode: (node: Omit<WrittenNode, 'parent'> & { id: string; parent?: string | null }) => {
      inserted.set(node.id, { pose: node.pose, data: node.data, parent: node.parent ?? null });
    },
    getSelection: (): string[] => [...sc.getSelection()],
    setSelection: noop,
  };
  try {
    for (const op of ops) (copyOf(sc.opRegistry, op) ?? op).apply(recorder);
  } catch {
    return null;
  }
  for (const [id, parent] of parents) {
    const node = after.get(id);
    if (node) node.parent = parent;
  }
  return after;
}

function copyOf(registry: OpRegistry, op: Op): Op | null {
  return op.name ? registry.rebuild(op.name, op.args) : null;
}

import { getOwn } from '@weasel-js/registry';
import type { SceneMutators } from '../scene/sceneMutators';
import { slotIndex } from '../scene/treeOrder';
import { asNodeId, type Node, type Scene } from '../scene/types';
import type { ArrangeArgs } from './arrange';
import type { Op } from './types';

/** A node's pose, data, and parent, as a batch of ops leaves them. `pose` is stored in `parent`'s frame. */
export interface WrittenNode {
  pose: unknown;
  data: unknown;
  parent: string | null;
  /** Whether the ops write its pose, even the one it has; false where they write only its data. */
  posed: boolean;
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
  const { adapter, writes, posed, getNode } = createRecorder(sc);
  try {
    for (const op of ops) {
      if (op.name === 'arrange' && !(op.args as ArrangeArgs | undefined)?.placed) return null;
      const copy = op.name ? sc.opRegistry.rebuild(op.name, op.args) : op;
      if (!copy) return null;
      copy.apply(adapter);
    }
  } catch {
    return null;
  }
  const after = new Map<string, WrittenNode>();
  for (const id of writes) {
    const node = getNode(id);
    if (node) after.set(id, { pose: node.pose, data: node.data, parent: node.parent, posed: posed.has(id) });
  }
  return after;
}

type RecordedNode = Node<unknown, string, unknown>;

function createRecorder(sc: Scene<unknown, string, unknown>) {
  const staged = new Map<string, RecordedNode | null>();
  const orders = new Map<string | null, string[]>();
  const writes = new Set<string>();
  const posed = new Set<string>();
  let selection = [...sc.getSelection()] as string[];
  const getNode = (id: string): RecordedNode | undefined =>
    staged.has(id) ? staged.get(id) ?? undefined : sc.get(asNodeId(id));
  const getChildren = (parent: string | null): string[] =>
    (orders.get(parent) ?? (parent === null ? sc.roots : sc.childrenOf(asNodeId(parent)))).slice();
  const update = (id: string, fields: Partial<RecordedNode>) => {
    const node = getNode(id);
    if (node) staged.set(id, { ...node, ...fields });
  };
  const setPose = (id: string, pose: unknown) => {
    update(id, { pose });
    writes.add(id);
    posed.add(id);
  };
  const resolveLayout: SceneMutators<unknown, string, unknown>['resolveLayout'] =
    (key) => sc.registry.layout ? getOwn(sc.registry.layout, key) : undefined;
  const unlink = (id: string, parent: string | null) => {
    orders.set(parent, getChildren(parent).filter((child) => child !== id));
  };
  const getRemovalClosure = (ids: readonly string[]): string[] => {
    const dependents = new Map<string, string[]>();
    for (const id of new Set([...sc.nodes.keys(), ...staged.keys()])) {
      const sources = getNode(id)?.dependsOn;
      if (!sources || sources === 'children') continue;
      for (const source of sources) {
        const list = dependents.get(source) ?? [];
        list.push(id);
        dependents.set(source, list);
      }
    }
    const removed = new Set(ids);
    for (const id of removed) {
      for (const child of getChildren(id)) removed.add(child);
      for (const dependent of dependents.get(id) ?? []) removed.add(dependent);
    }
    return [...removed];
  };
  const adapter: SceneMutators<unknown, string, unknown> & {
    getSelection(): string[];
    setSelection(ids: string[]): void;
  } = {
    getNode,
    getParent: (id) => getNode(id)?.parent ?? null,
    getChildren,
    getRemovalClosure,
    getSelection: () => selection.slice(),
    resolveLayout,
    setPose,
    setLayoutPose: setPose,
    setData(id, data) {
      update(id, { data });
      writes.add(id);
    },
    setParent(id, parent) {
      const node = getNode(id);
      if (!node) throw new Error('Cannot move a missing node');
      unlink(id, node.parent);
      orders.set(parent, [...getChildren(parent), id]);
      update(id, { parent: parent === null ? null : asNodeId(parent) });
    },
    setChildOrder(parent, ids) {
      const held = getChildren(parent);
      const front = new Set(ids);
      if (front.size !== ids.length || ids.some((id) => !held.includes(id))) throw new Error('Invalid child order');
      orders.set(parent, [...ids, ...held.filter((id) => !front.has(id))]);
    },
    setLayer: (id, layer) => update(id, { layer }),
    setDependsOn: (id, dependsOn) => update(id, {
      dependsOn: typeof dependsOn === 'string' ? dependsOn : dependsOn?.map(asNodeId),
    }),
    setLayout(id, layout) {
      const resolved = typeof layout === 'string' ? resolveLayout(layout) : layout;
      if (resolved === undefined) throw new Error('Unknown layout');
      update(id, { layout: resolved ?? undefined });
    },
    setHidden: (id, hidden) => update(id, { hidden }),
    setLocked: (id, locked) => update(id, { locked }),
    setSelection: (ids) => { selection = [...new Set(ids)]; },
    removeNode(id) {
      for (const removed of getRemovalClosure([id])) {
        const node = getNode(removed);
        if (node) unlink(removed, node.parent);
        staged.set(removed, null);
        writes.delete(removed);
        posed.delete(removed);
      }
    },
    insertNode(node, index) {
      const parent = node.parent ?? null;
      if (getNode(node.id)) throw new Error('Cannot insert a duplicate node');
      const order = getChildren(parent);
      order.splice(slotIndex(index ?? Infinity, order.length), 0, node.id);
      orders.set(parent, order);
      staged.set(node.id, { ...node, parent });
    },
  };
  return { adapter, writes, posed, getNode };
}

import { writeWithRollback } from './writeWithRollback';
import type { Op } from '@weasel-js/history';
import { createDeleteOp } from './delete';
import type { NodeFnKeys } from '../scene/nodeFields/nodeFnFields';
import { placeOf, removalIds, removeKeeping, type CascadeAdapter, type PlacedNode } from './cascade';
import { parentOf, resolveSlot, serialSlot, slotFromIndex, type CapturedSiblingSlot, type SiblingSlot } from './slot';

/** Insert captured nodes in order, resolving each index against the preceding writes. */
export type InsertBatch<TNode> = (
  entries: readonly PlacedNode<TNode>[],
  siblingIndex: (id: string) => number | undefined,
  fnKeys: (id: string) => NodeFnKeys | undefined,
) => void;

interface InsertAdapter<TNode> extends CascadeAdapter<TNode> {
  insertNodes?: InsertBatch<TNode>;
  /** When `index` is supplied, insert at that position; an adapter that
   *  ignores the second arg falls back to its default placement (typically
   *  append-to-end). `fnKeys` names the functions of a node that went
   *  through JSON. */
  insertNode(node: TNode, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void;
}

/** Type alias for ops produced by `createInsertOp`. Carries no extra type info today;
 *  exists so consumers can name the op type when needed. */
export type InsertOp = Op;

/** Arguments to {@link createInsertOp}: the node to insert and where among its siblings. */
export interface InsertArgs<TNode extends { id: string }> {
  node: TNode;
  label?: string;
  /** Sibling ordinal to insert at. Sugar for `slot: { index }` — the weaker
   *  of the two forms, and all a fresh-insert callsite can know. */
  index?: number;
  /** Full slot, anchor included. Produced only by `captureSlot` (via a
   *  delete op's `invert`), and supersedes `index` when present. */
  slot?: SiblingSlot;
  /** Every node to insert, `node` itself included, each at its ordinal among
   *  its own parent's children and ordered so a parent precedes its children.
   *  What a delete's `cascaded` captures, and how its inverse brings the whole
   *  set back. `node` goes in by its own entry's anchor, or at `slot` where that has none. One already present is
   *  skipped. */
  cascaded?: PlacedNode<TNode>[];
  /** The ids the first apply inserted, leaving out entries it skipped as present. Written by `apply`. */
  inserted?: string[];
  /** The ids inserted by the latest replay, when it differs from the first apply. */
  lastInserted?: string[];
  /** The nodes already there that removing the inserted ones would now take, such as a dependent that named one ahead
   *  of it: what undo leaves. Written by `apply`. */
  kept?: string[];
  /** The registry keys of the inserted nodes' functions, which JSON drops from the nodes themselves. Written by
   *  `apply`, and by a delete's `invert`. */
  fnKeys?: NodeFnKeys[];
}

/** `known` with each key it lacks, or holds as null, from `observed`. */
function mergedFnKeys(known: readonly NodeFnKeys[] = [], observed: readonly NodeFnKeys[]): NodeFnKeys[] {
  const byId = new Map(known.map((keys) => [keys.id, keys]));
  for (const seen of observed) {
    const named = Object.entries(byId.get(seen.id) ?? {}).filter(([, key]) => key != null);
    byId.set(seen.id, { ...seen, ...Object.fromEntries(named) });
  }
  return [...byId.values()];
}

/** The nodes removing `inserted` would take besides them: those already there. */
function takenBesides(a: CascadeAdapter<unknown>, inserted: readonly string[]): string[] {
  const ours = new Set(inserted);
  return removalIds(a, inserted).filter((id) => !ours.has(id));
}

function insertOne<TNode>(
  adapter: InsertAdapter<TNode>, node: TNode, index: number | undefined, fnKeys?: NodeFnKeys, parentId?: string | null,
): void {
  if (parentId !== undefined) adapter.insertNode(node, index, fnKeys, parentId);
  else if (fnKeys) adapter.insertNode(node, index, fnKeys);
  else adapter.insertNode(node, index);
}

function insertCascade<TNode extends { id: string }>(
  adapter: InsertAdapter<TNode>, root: TNode, slot: CapturedSiblingSlot, cascaded: readonly PlacedNode<TNode>[],
  replay: ReadonlySet<string> | undefined, fnKeys: (id: string) => NodeFnKeys | undefined,
): string[] {
  const pending = cascaded.filter((entry) => !replay || replay.has(entry.node.id));
  if (pending.length === 0) return [];
  const entries = new Map(cascaded.map((entry) => [entry.node.id, entry]));
  const seedSlot = (entry: PlacedNode<TNode>) => entry.node.id === root.id && entry.before === undefined
    && entry.next === undefined && entry.parentId === undefined;
  const destination = (entry: PlacedNode<TNode>) => seedSlot(entry) ? slot.parentId : entry.parentId;
  const indexOf = (entry: PlacedNode<TNode>) => seedSlot(entry)
    ? resolveSlot(adapter.getChildren(slot.parentId === undefined ? parentOf(root) : slot.parentId), slot)
    : placeOf(adapter, entry, entries);
  if (adapter.insertNodes) {
    const planned = [];
    for (const entry of pending) {
      if (adapter.getNode(entry.node.id)) continue;
      const parentId = destination(entry);
      planned.push(parentId === entry.parentId ? entry : { ...entry, parentId });
    }
    if (planned.length > 0) adapter.insertNodes(planned, (id) => indexOf(entries.get(id)!), fnKeys);
    return planned.map((entry) => entry.node.id);
  }
  const inserted: string[] = [];
  return writeWithRollback((onRollback) => {
    onRollback(() => {
      if (inserted.length > 0) removeKeeping(adapter, inserted, new Set(takenBesides(adapter, inserted)), true);
    });
    for (const entry of pending) {
      if (adapter.getNode(entry.node.id)) continue;
      insertOne(adapter, entry.node, indexOf(entry), fnKeys(entry.node.id), destination(entry));
      inserted.push(entry.node.id);
    }
    return inserted;
  });
}

/** Op: insert `node`, and the rest of `cascaded` with it; inverts to a delete
 *  of the nodes it inserted, leaving any that were there. */
export function createInsertOp<TNode extends { id: string }>(args: InsertArgs<TNode>): InsertOp {
  const { node, label, cascaded } = args;
  const slot: CapturedSiblingSlot = args.slot ? serialSlot(args.slot) : slotFromIndex(args.index);
  const self: InsertArgs<TNode> = {
    node, label, slot,
    ...(cascaded ? { cascaded } : {}),
    ...(args.inserted ? { inserted: args.inserted } : {}),
    ...(args.lastInserted ? { lastInserted: args.lastInserted } : {}),
    ...(args.kept ? { kept: args.kept } : {}),
    ...(args.fnKeys ? { fnKeys: args.fnKeys } : {}),
  };
  const op: InsertOp = {
    name: 'insert',
    elideNoop: true,
    args: self,
    label,
    apply(adapter) {
      const a = adapter as InsertAdapter<TNode>;
      const fnOf = (id: string) => self.fnKeys?.find((keys) => keys.id === id);
      const replay = self.inserted && new Set(self.inserted);
      let inserted: string[];
      if (cascaded && cascaded.length > 0) {
        inserted = insertCascade(a, node, slot, cascaded, replay, fnOf);
      } else if (!replay || (replay.has(node.id) && !a.getNode(node.id))) {
        const parent = slot.parentId === undefined ? parentOf(node) : slot.parentId;
        insertOne(a, node, resolveSlot(a.getChildren(parent), slot), fnOf(node.id), slot.parentId);
        inserted = [node.id];
      } else {
        inserted = [];
      }
      const fnKeys = inserted.length === 0 ? self.fnKeys : mergedFnKeys(self.fnKeys, a.getFnKeys?.(inserted) ?? []);
      const kept = inserted.length === 0 ? [] : takenBesides(a, inserted);
      if (self.inserted === undefined) self.inserted = inserted;
      else self.lastInserted = inserted;
      if (fnKeys?.length) self.fnKeys = fnKeys;
      if (kept.length > 0) self.kept = kept;
      else delete self.kept;
      return inserted.length === 0 ? 'noop' : undefined;
    },
    invert() {
      const inserted = self.lastInserted ?? self.inserted;
      if (inserted?.length === 0) return { label, apply: () => 'noop', invert: () => op };
      const ours = inserted && new Set(inserted);
      return createDeleteOp({
        node, label, slot, undoInsert: true,
        ...(cascaded ? { cascaded: ours ? cascaded.filter((e) => ours.has(e.node.id)) : cascaded } : {}),
        ...(inserted && (inserted.length > 1 || inserted[0] !== node.id) ? { roots: inserted } : {}),
        ...(self.kept ? { keep: self.kept } : {}),
        ...(self.fnKeys ? { fnKeys: self.fnKeys } : {}),
      });
    },
  };
  return op;
}

import { writeWithRollback } from './writeWithRollback';
import type { Op } from './types';
import { createDeleteOp } from './delete';
import type { NodeFnKeys } from '../scene/nodeFields/nodeFnFields';
import { placeOf, removalIds, removeKeeping, type CascadeAdapter, type PlacedNode } from './cascade';
import { parentOf, resolveSlot, serialSlot, slotFromIndex, type CapturedSiblingSlot, type SiblingSlot } from './slot';

export type InsertBatch<TNode> = (
  entries: readonly PlacedNode<TNode>[], insert: () => void,
) => void;

interface InsertAdapter<TNode> extends CascadeAdapter<TNode> {
  withInsertBatch?: InsertBatch<TNode>;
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
      const insert = (n: TNode, index: number | undefined, parentId?: string | null): void => {
        const fnKeys = self.fnKeys?.find((keys) => keys.id === n.id);
        if (parentId !== undefined) a.insertNode(n, index, fnKeys, parentId);
        else if (fnKeys) a.insertNode(n, index, fnKeys);
        else a.insertNode(n, index);
      };
      const insertRoot = (): void => {
        insert(node, resolveSlot(a.getChildren(slot.parentId === undefined ? parentOf(node) : slot.parentId), slot), slot.parentId);
      };
      const replay = self.inserted && new Set(self.inserted);
      const inserted: string[] = [];
      if (!cascaded || cascaded.length === 0) {
        if (!replay || (replay.has(node.id) && !a.getNode(node.id))) {
          insertRoot();
          inserted.push(node.id);
        }
      } else {
        const pending = cascaded.filter((entry) => (!replay || replay.has(entry.node.id)) && !a.getNode(entry.node.id));
        const write = () => {
          const entries = new Map(cascaded.map((entry) => [entry.node.id, entry]));
          for (const entry of pending) {
            if (entry.node.id === node.id && entry.before === undefined && entry.next === undefined && entry.parentId === undefined) insertRoot();
            else insert(entry.node, placeOf(a, entry, entries), entry.parentId);
            inserted.push(entry.node.id);
          }
        };
        if (pending.length > 0 && a.withInsertBatch) {
          const destinations = pending.map((entry) =>
            entry.node.id === node.id && entry.before === undefined && entry.next === undefined
              && entry.parentId === undefined && slot.parentId !== undefined
              ? { ...entry, parentId: slot.parentId } : entry);
          a.withInsertBatch(destinations, write);
        } else if (pending.length > 0) {
          writeWithRollback((onRollback) => {
            onRollback(() => {
              if (inserted.length > 0) removeKeeping(a, inserted, new Set(takenBesides(a, inserted)), true);
            });
            write();
          });
        }
      }
      if (self.inserted === undefined) self.inserted = inserted;
      else self.lastInserted = inserted;
      if (inserted.length === 0) {
        delete self.kept;
        return 'noop';
      }
      const fnKeys = mergedFnKeys(self.fnKeys, a.getFnKeys?.(inserted) ?? []);
      if (fnKeys.length > 0) self.fnKeys = fnKeys;
      const kept = takenBesides(a, inserted);
      if (kept.length > 0) self.kept = kept;
      else delete self.kept;
      return undefined;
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

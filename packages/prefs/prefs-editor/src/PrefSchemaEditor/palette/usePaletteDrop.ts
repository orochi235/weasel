/** A drag from the structure pane's palette, its shelf or its unplaced list, and where it lands. */
import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { isPrefLeaf } from '@weasel-js/prefs';
import type { TreeDropHandle } from '@weasel-js/ui';
import {
  addNode, joinPath, keysOf, keysTakenAt, landingKey, nodeAt, pathOf, type SchemaNode, type SchemaRoot, schemaTarget,
  type SchemaTarget, takesDottedKey, uniqueKey, uniqueLeafKey,
} from '@weasel-js/prefs/edit';
import { branchesOf } from '../structure/branchesOf';
import { heldNodes } from '../structure/heldNodes';
import type { PaletteDrag } from './Palette';
import type { DropOutside } from '../structure/StructurePane';

/** Every path above `path`, nearest last. */
export const ancestorsOf = (path: string): string[] =>
  keysOf(path).slice(0, -1).map((_, i, keys) => pathOf(keys.slice(0, i + 1))!);

/** What a drop does to the schema and the tree: write the schema, move what it holds, open rows and select one. */
export interface PaletteLanding {
  /** Answers whether the schema took `next`: an asset refuses one that breaks its shape. */
  onChange(next: SchemaRoot): boolean;
  move(paths: readonly string[], target: SchemaTarget): void;
  onExpandedChange: Dispatch<SetStateAction<Set<string>>>;
  onSelect(paths: readonly string[]): void;
}

/**
 * Over the tree a palette drag lands where the tree marks, and elsewhere wherever `outside` takes it. A node the
 * schema holds is moved; a new one is added under a key of its own, with it selected and the rows above it and in it opened.
 */
export function usePaletteDrop(schema: SchemaRoot, pageless: boolean, outside: DropOutside | undefined, landing: PaletteLanding) {
  const [drag, setDrag] = useState<PaletteDrag | null>(null);
  // The same, as of the event in hand: the tree asks `canDrop` at a drop no render has caught up with.
  const carrying = useRef<PaletteDrag | null>(null);
  const treeDrop = useRef<TreeDropHandle>(null);
  /** The nodes a palette drag would set down: the ones the schema holds at its paths, else the one it makes.
   *  `null` where the schema has let go of one of them. */
  const carried = (d: PaletteDrag): SchemaNode[] | null => (d.from ? heldNodes(schema, d.from) : [d.node]);
  const onDrag = (d: PaletteDrag | null) => {
    carrying.current = d;
    setDrag(d);
    // A drag of nodes the schema holds is a move, which the place asks about with their paths, as the tree's drag does.
    const nodes = d && carried(d);
    if (d && nodes) outside?.over(nodes, d.from ?? [], d);
    else outside?.end();
  };
  const onDrop = (d: PaletteDrag) => {
    carrying.current = d;
    const nodes = carried(d);
    if (nodes === null) return;
    const at = treeDrop.current?.targetAt(d) ?? null;
    const target = at ? schemaTarget(schema, at.parentId, at.index, pageless) : outside?.target(nodes, d.from ?? [], d) ?? null;
    if (!target) return;
    if (d.from !== undefined) {
      landing.move(d.from, target);
      return;
    }
    const taken = keysTakenAt(schema, target.parentPath, isPrefLeaf(d.node));
    // A dotted key is a value path, which may not lie inside another leaf's value, nor around it.
    const parent = nodeAt(schema, target.parentPath) ?? schema;
    const base = landingKey(parent, d.node, d.item.key);
    const key = takesDottedKey(parent, d.node) ? uniqueLeafKey(taken, base) : uniqueKey(taken, base);
    const next = addNode(schema, target.parentPath, key, d.node, target.index);
    if (!landing.onChange(next)) return;
    const path = joinPath(target.parentPath, key);
    landing.onExpandedChange((e) => new Set([...e, ...ancestorsOf(path), ...branchesOf(next, [path])]));
    landing.onSelect([path]);
  };
  return { drag, carrying, treeDrop, onDrag, onDrop };
}

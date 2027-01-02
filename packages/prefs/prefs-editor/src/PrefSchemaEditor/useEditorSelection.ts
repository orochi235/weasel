import { useMemo, useState } from 'react';
import { nodeAt, parentPath, rebasePaths, type SchemaRoot } from '@weasel-js/prefs/edit';

const NONE: readonly string[] = [];

/**
 * The selection after the tree reports `ids`, in the tree's order: what stayed keeps its order, and what is new
 * goes last, ending on the row farthest from what stayed. A range taken upward is reported top to bottom, and the
 * row it was taken to is its first.
 */
export function nextSelection(prev: readonly string[], ids: Iterable<string>): string[] {
  const order = [...new Set(ids)];
  const kept = prev.filter((p) => order.includes(p));
  const fresh = order.filter((p) => !kept.includes(p));
  const above = kept.length > 0 && fresh.length > 0 && kept.every((p) => order.indexOf(p) > order.indexOf(fresh.at(-1)!));
  return [...kept, ...(above ? fresh.reverse() : fresh)];
}

export function toggled(prev: readonly string[], path: string): string[] {
  return prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
}

/** `paths` that still name a node; `paths` itself when all do. */
export function livePaths(schema: SchemaRoot, paths: readonly string[]): readonly string[] {
  const live = paths.filter((p) => nodeAt(schema, p) !== undefined);
  return live.length === paths.length ? paths : live;
}

/** Every row above each of `paths`, which must be open for the tree to show it. */
export const rowsAbove = (paths: readonly string[]): string[] => {
  const out: string[] = [];
  for (const path of paths) for (let p = parentPath(path); p !== null; p = parentPath(p)) out.push(p);
  return out;
};

export interface EditorSelection {
  /** The selected paths, the newest last. Empty is the root. */
  paths: readonly string[];
  /** The path that stands for the selection where one node must: the newest. `null` is the root. */
  lead: string | null;
  set(paths: readonly string[]): void;
  /** Take what the tree reports. */
  pick(ids: Iterable<string>): void;
  /** Add `path` or take it out, opening the branches above it. */
  toggle(path: string): void;
  rebase(moves: ReadonlyArray<readonly [from: string, to: string]>): void;
  /** Select `paths`, opening the branches above each so the tree shows them. */
  reveal(paths: readonly string[]): void;
}

/** The rows selected in `schema`'s tree; `openRows` opens the rows it is given there. */
export function useEditorSelection(schema: SchemaRoot, openRows: (rows: readonly string[]) => void): EditorSelection {
  const [stored, setStored] = useState<readonly string[]>(NONE);
  const paths = useMemo(() => livePaths(schema, stored), [schema, stored]);
  // A path the schema let go of stays forgotten: another node later there was never picked.
  if (paths !== stored) setStored(paths);
  const open = (next: readonly string[]) => openRows(rowsAbove(next));
  return {
    paths,
    lead: paths.at(-1) ?? null,
    set: setStored,
    pick: (ids) => setStored((prev) => nextSelection(prev, ids)),
    toggle: (path) => {
      open([path]);
      setStored((prev) => toggled(prev, path));
    },
    rebase: (moves) => setStored((prev) => [...rebasePaths(prev, moves)]),
    reveal: (next) => {
      open(next);
      setStored(next);
    },
  };
}

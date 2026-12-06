import { type RefObject, useEffect, useMemo, useRef } from 'react';
import type { TreeNode as StoryNode } from './buildTree';
import type { StoryFolder } from './treeRows';

/** The path of every folder down to `path`'s, its own last: `a/b` gives `a` and `a/b`. */
export function folderPathsOf(path: string): string[] {
  const segments = path.split('/');
  return segments.map((_, i) => segments.slice(0, i + 1).join('/'));
}

/**
 * The row standing for the folder at `path` in `list` or below it, after the folders it sits in, outermost first: the
 * folder, the gallery folded into it, or the story a component holding only that story was hoisted into.
 */
function rowAt(list: readonly StoryNode[], path: string): [...StoryFolder[], StoryNode] | undefined {
  for (const node of list) {
    if (node.kind !== 'folder') {
      if (node.entry.title === path) return [node];
      continue;
    }
    if (node.path === path || node.folded === path) return [node];
    const inner = rowAt(node.children, path);
    if (inner) return [node, ...inner];
  }
  return undefined;
}

/**
 * The row a reveal of `path` shows (its folder, or the story hoisted in its place), the folders it sits in (outermost
 * first), and the view it is in: the first of `order` holding the path, failing all of them the nearest folder above it.
 */
export function revealedRowIn<V>(
  path: string,
  order: readonly V[],
  nodesOf: (view: V) => readonly StoryNode[],
): { node: StoryNode; ancestors: StoryFolder[]; view: V } | undefined {
  for (let at = path; at; at = at.includes('/') ? at.slice(0, at.lastIndexOf('/')) : '') {
    for (const view of order) {
      const chain = rowAt(nodesOf(view), at);
      if (chain) return { node: chain.at(-1)!, ancestors: chain.slice(0, -1) as StoryFolder[], view };
    }
  }
  return undefined;
}

/** Asks for a row of a tree by id, scrolled into view once it has rendered, or drops the request. */
export interface RowScroll {
  scrollTo(id: string): void;
  /** Drops a request whose row has not rendered, so it never scrolls the tree on a later, unrelated commit. */
  cancel(): void;
}

/**
 * Scrolls a row of `tree` into view once it has rendered. Checked after every commit, since the row may take more than
 * one to appear; the user acting on the tree first cancels it.
 */
export function useRowScroll(tree: RefObject<HTMLElement | null>): RowScroll {
  const scrollTo = useRef<string | null>(null);
  useEffect(() => {
    const id = scrollTo.current;
    if (id == null) return;
    const row = [...(tree.current?.querySelectorAll<HTMLElement>('[data-tree-id]') ?? [])].find((el) => el.dataset.treeId === id);
    if (!row) return;
    scrollTo.current = null;
    (row.firstElementChild as HTMLElement | null)?.scrollIntoView({ block: 'nearest' });
  });
  return useMemo(
    () => ({
      scrollTo: (id: string) => {
        scrollTo.current = id;
      },
      cancel: () => {
        scrollTo.current = null;
      },
    }),
    [],
  );
}

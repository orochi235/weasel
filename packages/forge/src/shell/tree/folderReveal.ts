import { type RefObject, useEffect, useMemo, useRef } from 'react';
import type { TreeNode as StoryNode } from './buildTree';
import type { StoryFolder } from './treeRows';

/** The path of every folder down to `path`'s, its own last: `a/b` gives `a` and `a/b`. */
export function folderPathsOf(path: string): string[] {
  const segments = path.split('/');
  return segments.map((_, i) => segments.slice(0, i + 1).join('/'));
}

/** Whether `node` is the row standing for the folder at `path`: the folder, the gallery folded into it, or the story a
 *  component holding only that story was hoisted into, with the folder that component was folded into. */
const standsFor = (node: StoryNode, path: string): boolean =>
  (node.kind === 'folder' ? node.path === path : node.entry.title === path) || node.folded === path;

/** Whether `node` is the row of the story `id`: the story, or the component whose index page it is. */
const showsStory = (node: StoryNode, id: string): boolean =>
  node.kind === 'folder' ? node.index?.id === id : node.entry.id === id;

/** The first node in `list` or below it that `match` takes, after the folders it sits in, outermost first. */
function chainTo(list: readonly StoryNode[], match: (node: StoryNode) => boolean): [...StoryFolder[], StoryNode] | undefined {
  for (const node of list) {
    if (match(node)) return [node];
    if (node.kind !== 'folder') continue;
    const inner = chainTo(node.children, match);
    if (inner) return [node, ...inner];
  }
  return undefined;
}

/** The row for `path` in `list`: the one on the way to the story `from` when that way passes one, else the first. */
function rowAt(list: readonly StoryNode[], path: string, from: string | undefined): [...StoryFolder[], StoryNode] | undefined {
  const toStory = from === undefined ? undefined : chainTo(list, (node) => showsStory(node, from));
  const at = toStory?.findIndex((node) => standsFor(node, path)) ?? -1;
  if (toStory && at >= 0) return toStory.slice(0, at + 1) as [...StoryFolder[], StoryNode];
  return chainTo(list, (node) => standsFor(node, path));
}

/**
 * The row a reveal of `path` shows (its folder, or the story hoisted in its place), the folders it sits in (outermost
 * first), and the view it is in: the first of `order` holding the path, failing all of them the nearest folder above it.
 * Where several rows stand for one path, the one the story `from` sits in wins.
 */
export function revealedRowIn<V>(
  path: string,
  order: readonly V[],
  nodesOf: (view: V) => readonly StoryNode[],
  from?: string,
): { node: StoryNode; ancestors: StoryFolder[]; view: V } | undefined {
  for (const at of folderPathsOf(path).reverse()) {
    for (const view of order) {
      const chain = rowAt(nodesOf(view), at, from);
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

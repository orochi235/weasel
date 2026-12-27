import { type RefObject, useEffect, useMemo, useRef } from 'react';
import type { TreeNode as StoryNode } from './buildTree';
import { foldKeyOf, type StoryFolder } from './treeRows';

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

type Chain = [...StoryFolder[], StoryNode];

/** Each node in `list` or below it that `match` takes, after the folders it sits in, outermost first. */
function* chainsTo(list: readonly StoryNode[], match: (node: StoryNode) => boolean): Generator<Chain> {
  for (const node of list) {
    if (match(node)) yield [node];
    if (node.kind !== 'folder') continue;
    for (const inner of chainsTo(node.children, match)) yield [node, ...inner];
  }
}

/** The first row standing for `path` in `list`. */
const rowAt = (list: readonly StoryNode[], path: string): Chain | undefined => chainsTo(list, (node) => standsFor(node, path)).next().value ?? undefined;

/** The row standing for `path` in `list` that the story `from` is, or sits in. */
function rowToward(list: readonly StoryNode[], path: string, from: string): Chain | undefined {
  for (const chain of chainsTo(list, (node) => showsStory(node, from))) {
    const at = chain.findIndex((node) => standsFor(node, path));
    if (at >= 0) return chain.slice(0, at + 1) as Chain;
  }
  return undefined;
}

/**
 * The row a reveal of `path` shows (its folder, or the story hoisted in its place), the folders it sits in (outermost
 * first), and the view it is in: the one the story `from` sits in, in whichever view of `order` has it, else the first
 * of `order` holding the path; failing all of them the nearest folder above it.
 */
export function revealedRowIn<V>(
  path: string,
  order: readonly V[],
  nodesOf: (view: V) => readonly StoryNode[],
  from?: string,
): { node: StoryNode; ancestors: StoryFolder[]; view: V } | undefined {
  const lists = order.map((view) => [view, nodesOf(view)] as const);
  for (const at of folderPathsOf(path).reverse()) {
    for (const row of [...(from === undefined ? [] : [(list: readonly StoryNode[]) => rowToward(list, at, from)]), (list: readonly StoryNode[]) => rowAt(list, at)]) {
      for (const [view, list] of lists) {
        const chain = row(list);
        if (chain) return { node: chain.at(-1)!, ancestors: chain.slice(0, -1) as StoryFolder[], view };
      }
    }
  }
  return undefined;
}

/**
 * The fold keys of the folders in `nodes` open for the story or index page `id`: those it sits in, on every row
 * showing it, and each component whose index page it is. Undefined when no row shows it.
 */
export function foldKeysToward(id: string, nodes: readonly StoryNode[]): ReadonlySet<string> | undefined {
  const keys = new Set<string>();
  let shown = false;
  for (const chain of chainsTo(nodes, (node) => showsStory(node, id))) {
    shown = true;
    for (const node of chain) if (node.kind === 'folder') keys.add(foldKeyOf(node));
  }
  return shown ? keys : undefined;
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

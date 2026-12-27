import type { SegmentedBarItem } from '@weasel-js/ui/components/Segmented';
import { getOwn } from '@weasel-js/registry';
import { useMemo } from 'react';
import type { Libraries } from '../../story/library';
import { isGallery } from '../../story/tags';
import type { IndexEntry } from '../../story/types';
import { buildTree, titleFacts, type TreeNode as StoryNode } from './buildTree';
import { buildComponents, componentNodes, type ComponentRow } from './buildComponents';

/** Which shape the sidebar lists the index in. */
export type View = 'tree' | 'components' | 'gallery';

export const VIEWS: readonly SegmentedBarItem<View>[] = [
  { value: 'tree', label: 'Tree' },
  { value: 'components', label: 'Components' },
  { value: 'gallery', label: 'Gallery' },
];

/** The index as each of the sidebar's views lists it, and which views have anything to list. */
export interface SidebarViews {
  /** The view switch's items, a view with nothing in the project disabled. */
  readonly views: readonly (SegmentedBarItem<View> & { disabled: boolean })[];
  /** The view shown: the chosen one while it has anything, otherwise the first that does. */
  readonly view: View;
  enabled(view: View): boolean;
  readonly tree: StoryNode[];
  readonly components: ComponentRow[];
  readonly galleries: ComponentRow[];
  /** A view's nodes, unfiltered. */
  nodesOf(view: View): readonly StoryNode[];
}

/** The galleries and the other entries of `index` less the packages `hidden` turns off. */
function keptOf(index: readonly IndexEntry[], table: Libraries, hidden: Readonly<Record<string, boolean>>): [IndexEntry[], IndexEntry[]] {
  // The package filter runs on the index, so it means the same thing in both
  // views rather than once per view's own grouping.
  // Galleries list only in their own view, grouped the way Components groups.
  const galleries: IndexEntry[] = [];
  const rest: IndexEntry[] = [];
  for (const entry of index) if (!getOwn(hidden, table.of(entry))) (isGallery(entry) ? galleries : rest).push(entry);
  return [galleries, rest];
}

/** Each view's unfiltered nodes for `index` less the packages `hidden` turns off, built when asked for. */
export function viewNodesFor(index: readonly IndexEntry[], table: Libraries, hidden: Readonly<Record<string, boolean>>): (view: View) => readonly StoryNode[] {
  const [galleries, rest] = keptOf(index, table, hidden);
  const facts = titleFacts(index);
  return (v) => (v === 'tree' ? buildTree(rest, facts) : componentNodes(buildComponents(v === 'gallery' ? galleries : rest, table, facts)));
}

/** The stories under `path` that the story or index page `from` is, or lists. */
function storiesOf(from: string, path: string, index: readonly IndexEntry[]): IndexEntry[] {
  const facts = titleFacts(index);
  return index.filter(({ id, title }) => (title === path || title.startsWith(`${path}/`)) && (id === from || facts.get(title)?.page.id === from));
}

/**
 * The packages to turn back on to show the folder at `path`, each mapped to `false` for `hidden`: when the component
 * titled `path` has stories and every one is hidden, theirs, though another package's stories below it are shown;
 * else, when every story under `path` is hidden, theirs. When the story or index page `from`, whose row a reveal
 * prefers, is hidden, its own too, whatever else is shown. Undefined when there are none.
 */
export function unhiddenFor(
  path: string,
  index: readonly IndexEntry[],
  table: Libraries,
  hidden: Readonly<Record<string, boolean>>,
  from?: string,
): Record<string, false> | undefined {
  const own = index.filter((entry) => entry.title === path);
  const under = own.length > 0 ? own : index.filter((entry) => entry.title.startsWith(`${path}/`));
  const allHidden = (entries: readonly IndexEntry[]) => entries.every((entry) => getOwn(hidden, table.of(entry)));
  const back = [under, from === undefined ? [] : storiesOf(from, path, index)].filter(allHidden).flat();
  return back.length === 0 ? undefined : Object.fromEntries(back.map((entry) => [table.of(entry), false]));
}

/** The sidebar's views of `index`, less the packages `hidden` turns off, with `chosen` shown when it can be. */
export function useSidebarViews(
  index: readonly IndexEntry[],
  table: Libraries,
  hidden: Readonly<Record<string, boolean>>,
  chosen: View,
): SidebarViews {
  // A view is grayed out by what the project has, not by the package filter,
  // which would otherwise disable a view as a side effect of turning a package off.
  const views = useMemo(() => {
    const hasGallery = index.some(isGallery);
    const hasOther = index.some((entry) => !isGallery(entry));
    return VIEWS.map((item) => ({ ...item, disabled: item.value === 'gallery' ? !hasGallery : !hasOther }));
  }, [index]);
  // The stored choice is kept, so a view comes back once it has something in it.
  const enabled = (value: View): boolean => views.some((item) => item.value === value && !item.disabled);
  const view = [chosen, 'components' as const, 'gallery' as const].find(enabled) ?? chosen;
  const [galleryEntries, rest] = useMemo(() => keptOf(index, table, hidden), [index, hidden, table]);
  // Pages come from the whole index: the part a view lists may lack a title's primary file.
  const facts = useMemo(() => titleFacts(index), [index]);
  const tree = useMemo(() => buildTree(rest, facts), [rest, facts]);
  const components = useMemo(() => buildComponents(rest, table, facts), [rest, table, facts]);
  const galleries = useMemo(() => buildComponents(galleryEntries, table, facts), [galleryEntries, table, facts]);
  const nodesOf = (v: View): readonly StoryNode[] => (v === 'tree' ? tree : componentNodes(v === 'gallery' ? galleries : components));
  return { views, view, enabled, tree, components, galleries, nodesOf };
}

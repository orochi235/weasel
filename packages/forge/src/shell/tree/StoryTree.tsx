import { type LabChromeContext, usePersistedState } from '@weasel-js/labkit';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { ToggleChips } from '@weasel-js/ui/components/ToggleChips';
import { Tree, type TreeProps } from '@weasel-js/ui/components/Tree';
import { useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { getOwn } from '@weasel-js/registry';
import { indexEntries } from '../../story/indexPages';
import type { IndexEntry } from '../../story/types';
import { onRevealInTree } from '../treeReveal';
import { useRoute } from '../useRoute';
import { filterTree, type TreeNode as StoryNode } from './buildTree';
import { componentNodes, filterComponents, librariesIn } from './buildComponents';
import { type Libraries, LibrariesContext } from '../../story/library';
import { folderPathsOf, foldKeysToward, revealedRowIn, useRowScroll } from './folderReveal';
import { openStory } from './openStory';
import { type SidebarViews, unhiddenFor, useSidebarViews, type View, viewNodesFor, VIEWS } from './sidebarViews';
import { foldKeyOf, keyOf, LibraryBadge, type StoryFolder, treeRowsFor } from './treeRows';

export interface StoryTreeProps {
  ctx: LabChromeContext;
  index: readonly IndexEntry[];
}

const folderOf = (byId: ReadonlyMap<string, StoryNode>, id: string): StoryFolder => byId.get(id) as StoryFolder;

interface LibraryFilterProps {
  readonly libraries: readonly string[];
  readonly hidden: Readonly<Record<string, boolean>>;
  readonly onHiddenChange: (hidden: Record<string, boolean>) => void;
}

/** The package chips, each turning its package's stories on or off. */
function LibraryFilter({ libraries, hidden, onHiddenChange }: LibraryFilterProps) {
  const librariesId = useId();
  const chips = useMemo(() => libraries.map((library) => ({ value: library, label: <LibraryBadge library={library} /> })), [libraries]);
  const on = libraries.filter((library) => !getOwn(hidden, library));
  return (
    <div className="fg-tree__libraries">
      <span id={librariesId} className="fg-tree__libraries-legend">Packages</span>
      <ToggleChips
        aria-labelledby={librariesId}
        sweep
        refill
        items={chips}
        value={on}
        onChange={(next) => onHiddenChange(Object.fromEntries(libraries.map((library) => [library, !next.includes(library)])))}
      />
    </div>
  );
}

/** The nodes `view` shows of its unfiltered lists, `query` filtering them. */
function shownNodes(view: View, lists: Pick<SidebarViews, 'tree' | 'components' | 'galleries'>, query: string): StoryNode[] {
  if (view === 'tree') return filterTree(lists.tree, query);
  return componentNodes(filterComponents(view === 'gallery' ? lists.galleries : lists.components, query));
}

/** The story the URL names, and its entry in `index` or its index pages. */
function useRouted(index: readonly IndexEntry[]) {
  const [route] = useRoute();
  const routable = useMemo(() => [...index, ...indexEntries(index)], [index]);
  return { route, routed: routable.find((entry) => entry.id === route) };
}

/**
 * Whether the routed story opens a folder of `shown`: one on the way to a row that shows it, or when none does, one its
 * title sits in. A folder scoped to one library holds only that library's stories, so it opens for no other's.
 */
function routeOpens(routed: IndexEntry | undefined, shown: readonly StoryNode[], table: Libraries): (folder: StoryFolder) => boolean {
  if (!routed) return () => false;
  const keys = foldKeysToward(routed.id, shown);
  if (keys) return (folder) => keys.has(foldKeyOf(folder));
  const [paths, library] = [new Set(folderPathsOf(routed.title)), table.of(routed)];
  return (folder) => paths.has(folder.path) && (folder.scope === undefined || folder.scope === library);
}

/** The indexed stories as a filterable tree; opening one runs it in the focused trial, or with Shift in another. */
export function StoryTree({ ctx, index }: StoryTreeProps) {
  const headingId = useId();
  const table = useContext(LibrariesContext);
  const { route, routed } = useRouted(index);
  const [query, setQuery] = useState('');
  const [folds, setFolds] = usePersistedState<Record<string, boolean>>('fg-tree-open', {}, { scope: 'lab' });
  const [chosen, setView] = usePersistedState<View>('fg-tree-view', 'components', { scope: 'lab' });
  // Stored as what is *off*, so a library added later is on without anyone
  // going back to tick it.
  const [hidden, setHidden] = usePersistedState<Record<string, boolean>>('fg-tree-libraries', {}, { scope: 'lab' });

  const libraries = useMemo(() => librariesIn(index, table), [index, table]);
  const { views, view, enabled, tree, components, galleries, nodesOf } = useSidebarViews(index, table, hidden, chosen);
  const shown = useMemo(() => shownNodes(view, { tree, components, galleries }, query), [view, components, galleries, tree, query]);
  const filtering = query.trim() !== '';
  const openKey = ctx.trials.map((trial) => trial.instrumentName).join('\n');
  const openIds = useMemo(() => new Set(openKey.split('\n')), [openKey]);

  const { nodes, byId, folders: folderIds } = useMemo(() => treeRowsFor(shown, openIds), [shown, openIds]);
  const opens = useMemo(() => routeOpens(routed, shown, table), [routed, shown, table]);
  // A stored fold outranks the route.
  const expanded = useMemo(
    () => new Set(folderIds.filter((id) => filtering || (getOwn(folds, foldKeyOf(folderOf(byId, id))) ?? opens(folderOf(byId, id))))),
    [folderIds, byId, filtering, folds, opens],
  );

  // A breadcrumb's reveal scrolls its row into view once it renders; the user acting on the tree first drops that.
  const treeEl = useRef<HTMLUListElement>(null);
  const rowScroll = useRowScroll(treeEl);

  // A filter forces every folder open, so a toggle then would change state nobody can see.
  const onExpandedChange = (next: Set<string>): void => {
    rowScroll.cancel();
    if (filtering) return;
    const changed = folderIds.filter((id) => next.has(id) !== expanded.has(id));
    if (changed.length) setFolds((prev) => ({ ...prev, ...Object.fromEntries(changed.map((id) => [foldKeyOf(folderOf(byId, id)), next.has(id)])) }));
  };

  const activate = (entry: IndexEntry, another: boolean): void => openStory(ctx, entry, another);

  // A component's row opens its index page, which opens its folder; only the fold mark folds it. Selection opens
  // it, and closes it again once the selection moves on; only a manual fold is stored. The row's activation has
  // already toggled the fold, so the stored fold goes back to what it was, less a manual close, which would
  // outrank the selection.
  const openIndex = (folder: StoryFolder, page: IndexEntry, another: boolean): void => {
    const key = foldKeyOf(folder);
    const was = getOwn(folds, key);
    setFolds(({ [key]: _toggled, ...rest }) => (was ? { ...rest, [key]: was } : rest));
    activate(page, another);
  };

  const onAction: TreeProps['onAction'] = (id, mods) => {
    rowScroll.cancel();
    const node = byId.get(id);
    if (node?.kind === 'story') activate(node.entry, mods.shiftKey);
    else if (node?.index) openIndex(node, node.index, mods.shiftKey);
  };

  // A breadcrumb asks for a folder; it is shown the way clicking its row shows it.
  const reveal = (path: string, from: string | undefined): void => {
    // The row holding the story the crumb is of, in any view, then the current view's; one in another view switches to it.
    const order = [view, ...VIEWS.map((item) => item.value).filter((v) => v !== view && enabled(v))];
    // A hidden package holding that story, or every story of the folder, turns back on, as the text filter is cleared.
    const shownBy = unhiddenFor(path, index, table, hidden, from);
    const found = revealedRowIn(path, order, shownBy ? viewNodesFor(index, table, { ...hidden, ...shownBy }) : nodesOf, from);
    if (!found) return;
    if (shownBy) setHidden((prev) => ({ ...prev, ...shownBy }));
    const { node, ancestors } = found;
    if (found.view !== view) setView(found.view);
    setQuery('');
    setFolds((prev) => ({ ...prev, ...Object.fromEntries(ancestors.map((above) => [foldKeyOf(above), true])) }));
    rowScroll.scrollTo(keyOf(node));
    if (node.kind !== 'folder') return;
    if (node.index) openIndex(node, node.index, false);
    else setFolds((prev) => ({ ...prev, [foldKeyOf(node)]: true }));
  };
  // Resubscribed every commit, so the listener always reads this render's view and data.
  useEffect(() => onRevealInTree(reveal));

  return (
    <section className="fg-tree">
      <h2 id={headingId} className="fg-tree__heading">
        Stories
      </h2>
      {route && !routed ? (
        <p className="fg-route-miss">
          No story <code>{route}</code>
        </p>
      ) : null}
      <SegmentedBar
        aria-label="Sidebar view"
        variant="flat"
        size="sm"
        items={views}
        value={view}
        onChange={(next) => { rowScroll.cancel(); if (next) setView(next); }}
      />
      <LibraryFilter libraries={libraries} hidden={hidden} onHiddenChange={(next) => { rowScroll.cancel(); setHidden((prev) => ({ ...prev, ...next })); }} />
      <input
        type="search"
        className="fg-tree__filter"
        aria-label="Filter stories"
        value={query}
        onChange={(event) => { rowScroll.cancel(); setQuery(event.target.value); }}
      />
      <Tree
        ref={treeEl}
        aria-labelledby={headingId}
        className="fg-tree__items"
        nodes={nodes}
        empty={filtering ? 'No stories match' : 'No stories'}
        expandedIds={expanded}
        onExpandedChange={onExpandedChange}
        onAction={onAction}
      />
    </section>
  );
}

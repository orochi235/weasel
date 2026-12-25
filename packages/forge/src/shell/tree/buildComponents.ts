import { compositeKey, foldText } from '@weasel-js/registry';
import type { Libraries } from '../../story/library';
import { isGallery } from '../../story/tags';
import type { IndexEntry } from '../../story/types';
import { foldGalleries, hoistLoneStories, storyMatches, type TitleFacts, titleFacts, type TreeNode } from './buildTree';

type Folder = Extract<TreeNode, { kind: 'folder' }>;

/** One component — a story title — with the stories declared under it. */
export interface ComponentRow {
  /** The full story title, unique per component and used as the row key. */
  path: string;
  /** The title's last segment: the component's own name. */
  label: string;
  /** Which library it ships in: its primary file's. */
  library: string;
  /** The component's index page; absent when a filter kept the row only for some of its stories. */
  index?: IndexEntry;
  /** Whether every story the row lists is a gallery's, as built: a filter keeps it with the row's shape. */
  gallery: boolean;
  entries: IndexEntry[];
}

/** Every component in the index as one flat, alphabetical list. Components
 *  sharing a name are kept apart by their library, then by their full title.
 *  `facts` says each title's page and primary file, read from the whole index
 *  when `index` is only part of it. */
export function buildComponents(
  index: readonly IndexEntry[],
  libraries: Libraries,
  facts: ReadonlyMap<string, TitleFacts> = titleFacts(index),
): ComponentRow[] {
  const byTitle = new Map<string, ComponentRow>();
  for (const entry of index) {
    let row = byTitle.get(entry.title);
    if (!row) {
      const segments = entry.title.split('/');
      const fact = facts.get(entry.title);
      // The primary file speaks for the component: the title's own, not that of another title sharing its page.
      row = {
        path: entry.title,
        label: segments[segments.length - 1],
        library: libraries.of(fact?.primary ?? entry),
        index: fact?.page,
        gallery: true,
        entries: [],
      };
      byTitle.set(entry.title, row);
    }
    row.entries.push(entry);
    if (!isGallery(entry)) row.gallery = false;
  }
  const rows = [...byTitle.values()];
  disambiguate(rows);
  return rows.sort(
    (a, b) =>
      a.label.localeCompare(b.label)
      || a.library.localeCompare(b.library)
      || a.path.localeCompare(b.path),
  );
}

/**
 * Widen each label leftward until it tells its row apart from the others in
 * its library.
 * `ui/Cursors/Gallery` and `ui/Icons/Gallery` are two different
 * components whose last segments agree, and a flat list that prints both as
 * `Gallery` is unusable — the grouping that used to separate them is the very
 * thing this view removes.
 */
function disambiguate(rows: readonly ComponentRow[]): void {
  // Rows in different libraries are already told apart by their tag.
  const byLabel = new Map<string, ComponentRow[]>();
  for (const row of rows) {
    const key = compositeKey([row.library, row.label]);
    const group = byLabel.get(key);
    if (group) group.push(row);
    else byLabel.set(key, [row]);
  }
  for (const group of byLabel.values()) {
    if (group.length < 2) continue;
    for (const row of group) {
      const segments = row.path.split('/');
      // One more segment at a time, stopping at the full title.
      for (let take = 2; take <= segments.length; take++) {
        row.label = segments.slice(-take).join('/');
        if (group.every((other) => other === row || (other.path !== row.label && !other.path.endsWith(`/${row.label}`)))) break;
      }
    }
  }
}

/** The components whose title or library contains `query`, and the stories
 *  whose `title/name` does, as the Tree view matches them, ignoring case and
 *  how accents are encoded. A matching component keeps its index page and all
 *  its stories; a component matching only through some stories keeps just
 *  those, and its shape. */
export function filterComponents(rows: readonly ComponentRow[], query: string): ComponentRow[] {
  const needle = foldText(query.trim());
  if (!needle) return [...rows];
  const out: ComponentRow[] = [];
  for (const row of rows) {
    if (foldText(row.path).includes(needle) || foldText(row.library).includes(needle)) {
      out.push(row);
      continue;
    }
    const entries = row.entries.filter((entry) => storyMatches(entry, needle));
    if (entries.length > 0) out.push({ path: row.path, label: row.label, library: row.library, gallery: row.gallery, entries });
  }
  return out;
}

/** The row whose title `row`'s extends, in its library: the longest such, so a page of a page nests under it. */
function parentOf(row: ComponentRow, byPath: ReadonlyMap<string, ComponentRow>): ComponentRow | undefined {
  const segments = row.path.split('/');
  for (let take = segments.length - 1; take > 0; take--) {
    const parent = byPath.get(segments.slice(0, take).join('/'));
    if (parent && parent.library === row.library) return parent;
  }
  return undefined;
}

/**
 * The component list as tree nodes, so the sidebar renders and navigates both
 * views with one code path. A slash in a label is a directory: `Icons/Gallery`
 * is a `Gallery` folder inside an `Icons` folder, which it shares with any
 * other row of its library widened to the same prefix. Every component is a
 * folder carrying its index page and holding its stories. A component whose
 * title extends another's, `Prefs/PrefsForm` beside `Prefs`, is a folder inside
 * that one, ahead of its stories as in the tree. A folder a gallery's label opened,
 * holding only that gallery, is folded into it. A component whose one story restates its
 * name is that story.
 */
export function componentNodes(rows: readonly ComponentRow[]): TreeNode[] {
  const root: TreeNode[] = [];
  // Per sibling list: a folder another row's labels opened elsewhere at the same path is not the one these name.
  const folders = new Map<TreeNode[], Map<string, Folder>>();
  const byPath = new Map(rows.map((row) => [row.path, row]));
  const nodes = new Map<string, Folder>();
  const subs = new Map<string, TreeNode[]>();
  for (const row of rows) subs.set(row.path, []);
  for (const row of rows) {
    const parent = parentOf(row, byPath);
    const title = row.path.split('/');
    const labels = parent ? title.slice(parent.path.split('/').length) : row.label.split('/');
    let siblings = parent ? subs.get(parent.path)! : root;
    let tag: string | undefined = parent ? undefined : row.library;
    for (let i = 0; i < labels.length - 1; i++) {
      const path = title.slice(0, title.length - labels.length + i + 1).join('/');
      // Per library: a folder another library's labels opened at the same path is not this one's.
      const key = compositeKey([row.library, path]);
      let here = folders.get(siblings);
      if (!here) folders.set(siblings, (here = new Map()));
      let folder = here.get(key);
      if (!folder) {
        folder = { kind: 'folder', label: labels[i], path, tag, scope: row.library, children: [] };
        here.set(key, folder);
        siblings.push(folder);
      }
      siblings = folder.children;
      tag = undefined;
    }
    const node: Folder = {
      kind: 'folder',
      label: labels[labels.length - 1],
      path: row.path,
      tag,
      ...(row.index ? { index: row.index } : {}),
      ...(row.gallery ? { gallery: true } : {}),
      children: [],
    };
    nodes.set(row.path, node);
    siblings.push(node);
  }
  for (const row of rows) {
    nodes.get(row.path)!.children = [
      ...subs.get(row.path)!,
      ...row.entries.map((entry) => ({ kind: 'story', entry }) as const),
    ];
  }
  return hoistLoneStories(foldGalleries(sortByLabel(root)));
}

/** `nodes` with the folders at every depth in the order of the labels they show, library then path breaking ties;
 *  stories keep theirs, after the folders. A folder a row's label opened is placed where that label sorts, not where
 *  the first row reaching it did. */
function sortByLabel(nodes: TreeNode[]): TreeNode[] {
  const folders = nodes.filter((node): node is Folder => node.kind === 'folder');
  for (const folder of folders) folder.children = sortByLabel(folder.children);
  folders.sort(
    (a, b) =>
      a.label.localeCompare(b.label)
      || (a.scope ?? a.tag ?? '').localeCompare(b.scope ?? b.tag ?? '')
      || a.path.localeCompare(b.path),
  );
  return [...folders, ...nodes.filter((node) => node.kind === 'story')];
}

/** Every library present in `index`, alphabetically. */
export function librariesIn(index: readonly IndexEntry[], libraries: Libraries): string[] {
  return [...new Set(index.map((entry) => libraries.of(entry)))].sort((a, b) => a.localeCompare(b));
}

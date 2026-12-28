import { foldText } from '@weasel-js/registry';
import { byComponent, indexEntries, isIndexId, pageIds } from '../../story/indexPages';
import { restatesTitle } from '../breadcrumb';
import type { IndexEntry } from '../../story/types';

export type TreeNode =
  | {
      kind: 'folder';
      label: string;
      path: string;
      children: TreeNode[];
      tag?: string;
      index?: IndexEntry;
      /** What tells this folder apart from another at its path: the library of a components-view folder that groups. */
      scope?: string;
      /** The path of the folder a gallery was folded into, which this row stands for as well as its own. */
      folded?: string;
      /** A components-view component whose every listed story is a gallery's, so its lone parent folder folds into it. */
      gallery?: boolean;
    }
  | {
      kind: 'story';
      entry: IndexEntry;
      tag?: string;
      label?: string;
      /** The path of the folder this story was hoisted out of, when that folder was itself a folded gallery. */
      folded?: string;
    };

/** What the whole index says of a title, however little of it a view lists. */
export interface TitleFacts {
  /** The title's index page, the one every title sharing it finds. */
  readonly page: IndexEntry;
  /** The first story of the title's primary file, which speaks for the component. */
  readonly primary: IndexEntry;
}

/**
 * Each title's index page and primary story, read from the whole of `index`. A view built from part of it (the
 * galleries, the packages left on, a filter's hits) asks this rather than working the page out again from its part,
 * which may lack the primary file and name a page that does not exist.
 */
export function titleFacts(index: readonly IndexEntry[]): ReadonlyMap<string, TitleFacts> {
  const stories = index.filter((entry) => !isIndexId(entry.id));
  const ids = pageIds(stories);
  const pages = new Map(indexEntries(stories).map((page) => [page.id, page]));
  const facts = new Map<string, TitleFacts>();
  for (const entry of byComponent(stories)) {
    if (facts.has(entry.title)) continue;
    const page = pages.get(ids.get(entry.title)!);
    if (page) facts.set(entry.title, { page, primary: entry });
  }
  return facts;
}

/** Whether `entry` answers the sidebar's filter `needle`, already folded: by its title and name, as one path. */
export const storyMatches = (entry: IndexEntry, needle: string): boolean => foldText(`${entry.title}/${entry.name}`).includes(needle);

type Folder = Extract<TreeNode, { kind: 'folder' }>;

function sortFolder(nodes: TreeNode[]): TreeNode[] {
  const folders = nodes.filter((n): n is Folder => n.kind === 'folder');
  folders.sort((a, b) => a.label.localeCompare(b.label));
  for (const folder of folders) folder.children = sortFolder(folder.children);
  return [...folders, ...nodes.filter((n) => n.kind === 'story')];
}

/**
 * `nodes` with every folder that holds nothing but a gallery replaced by that gallery under the folder's name, so a
 * gallery titled `ui/Cursors/Gallery` lists as `Cursors` with its stories directly beneath it. The gallery keeps its
 * own path and index page, so its route and story ids are unchanged.
 */
export function foldGalleries(nodes: TreeNode[]): TreeNode[] {
  return nodes.map((node) => {
    if (node.kind !== 'folder') return node;
    const children = foldGalleries(node.children);
    const [only] = children;
    // Only a gallery one segment down: one already folded would carry this folder off and lose its name.
    if (
      !node.index
      && children.length === 1
      && only?.kind === 'folder'
      && only.path === `${node.path}/${only.label}`
      && only.gallery
    ) {
      return { ...only, label: node.label, tag: node.tag ?? only.tag, folded: node.path };
    }
    return { ...node, children };
  });
}

/**
 * `nodes` with every component holding one story, whose name only restates the component's, replaced by that story
 * under the component's name: a file titled `…/KeyDiagram` exporting `KeyDiagram` lists once, not twice.
 */
export function hoistLoneStories(nodes: TreeNode[]): TreeNode[] {
  return nodes.map((node) => {
    if (node.kind !== 'folder') return node;
    const [only] = node.children;
    if (node.children.length === 1 && only?.kind === 'story' && restatesTitle(node.path, only.entry.name)) {
      return {
        kind: 'story',
        entry: only.entry,
        label: node.label,
        tag: node.tag ?? only.tag,
        ...(node.folded === undefined ? {} : { folded: node.folded }),
      };
    }
    return { ...node, children: hoistLoneStories(node.children) };
  });
}

/**
 * Story titles as nested folders, split on `/`; the last segment is the component, which carries its index page and
 * holds its subfolders, then its stories. `facts` says each title's page, read from the whole index when `index` is
 * only part of it; a folder whose own title `index` lists no story of carries none.
 */
export function buildTree(index: readonly IndexEntry[], facts: ReadonlyMap<string, TitleFacts> = titleFacts(index)): TreeNode[] {
  const root: TreeNode[] = [];
  const folders = new Map<string, Folder>();
  const listed = new Set(index.map((entry) => entry.title));
  for (const entry of index) {
    let siblings = root;
    let path: string | null = null;
    for (const label of entry.title.split('/')) {
      // Not `path ? …`: an empty first segment would make `/ui` and `ui` one folder.
      path = path === null ? label : `${path}/${label}`;
      let folder = folders.get(path);
      if (!folder) {
        const page = listed.has(path) ? facts.get(path)?.page : undefined;
        folder = { kind: 'folder', label, path, children: [], ...(page ? { index: page } : {}) };
        folders.set(path, folder);
        siblings.push(folder);
      }
      siblings = folder.children;
    }
    siblings.push({ kind: 'story', entry });
  }
  return hoistLoneStories(sortFolder(root));
}

/**
 * The stories whose `title/name` contains `query`, ignoring case and how accents are encoded, with their ancestors. A folder keeps its index
 * page only when its own path matches.
 */
export function filterTree(nodes: TreeNode[], query: string): TreeNode[] {
  const needle = foldText(query.trim());
  if (!needle) return nodes;
  const walk = (list: TreeNode[]): TreeNode[] =>
    list.flatMap((node): TreeNode[] => {
      if (node.kind === 'story') {
        return storyMatches(node.entry, needle) ? [node] : [];
      }
      const children = walk(node.children);
      if (children.length === 0) return [];
      const { index: page, ...folder } = node;
      return [page && foldText(node.path).includes(needle) ? { ...folder, children, index: page } : { ...folder, children }];
    });
  return walk(nodes);
}

/**
 * The edits that change a document's pages. A page is a node under the page
 * run, so an edit writes the page nodes, each at the place the run's layout
 * gives it; what is on a page is its children and goes with it, stored poses
 * untouched.
 */
import { freshId } from '@weasel-js/registry';
import type { PoseDescriptor } from '../geometry/poseDescriptor';
import { sameValue } from '../scene/posing/sameValue';
import { heldIndex } from '../scene/hierarchy/stackIndex';
import type { Scene } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { Page, PlacedPage } from './pages';
import { placeOnPages, PAGE_PLACES_WRITTEN_BY_EDIT } from './placeOnPages';
import {
  addPageNode, createPageRun, pageIdsOf, pageInfo, pageNodeOf, pageIdOf, pagePoses, pageRunOf, pagesOf, placedPagesOf,
  requireValidPageLayout, requireValidPages, runInfo, writeRunPlaces, type PagesDoc,
} from './pageNodes';
import type { AnyScene } from 'core/scene/anyScene';

export { PAGES_DOC_KEY, pagesOf, placedPagesOf, type PagesDoc } from './pageNodes';

/** Options every page edit takes. */
export interface PageEditOptions {
  /** The undo entry's label. */
  label?: string;
  /** What measures each root when {@link setPages} puts content at the top of the tree on the pages
   *  (`placeOnPages`). Not read otherwise: membership is the tree, so nothing else is measured. */
  descriptor?: PoseDescriptor<unknown>;
}

const asAny = <TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) =>
  scene as unknown as AnyScene;

/** An id none of `pages` has: `page-1`, `page-2`, and so on. */
export function nextPageId(pages: readonly Page[]): string {
  return freshId('page', new Set(pages.map((p) => p.id)));
}

/** The nodes on each placed page, by page id: the page's own children. `descriptor` is not read. */
export function pageMembers<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  placed: readonly PlacedPage[] = placedPagesOf(scene),
  _descriptor?: PoseDescriptor<unknown>,
): Map<string, NodeId[]> {
  return new Map(placed.map((p) => {
    const node = pageNodeOf(scene, p.id);
    return [p.id, node === null ? [] : [...scene.childrenOf(node)]];
  }));
}

/** Put `run`'s pages in `order`, each into the slot the `k`th page holds, so its other children keep their
 *  indexes. Moves only page nodes, so a locked child of the run is never reordered, and writes nothing when the
 *  order already holds. */
function orderPages(scene: AnyScene, run: NodeId, order: readonly NodeId[]): void {
  // A copy: the scene's own list changes under the reorders below.
  const children = [...scene.childrenOf(run)];
  const slots: number[] = [];
  children.forEach((c, i) => { if (scene.get(c)?.page !== undefined) slots.push(i); });
  const target = [...children];
  slots.forEach((at, k) => { if (order[k] !== undefined) target[at] = order[k]!; });
  if (target.every((id, i) => id === children[i])) return;
  // Pages out of the way first, so the other children close up in their order; then each page into its final
  // index, lowest first, so what precedes it is already as the target has it.
  const changed = slots.filter((at) => target[at] !== children[at]);
  for (const at of changed) scene.reorder(children[at]!, children.length - 1);
  for (const at of changed) scene.reorder(target[at]!, at);
}

/** Bring page node `id` to `page`'s name and meta. */
function writePageInfo(scene: AnyScene, id: NodeId, page: Page): void {
  const info = pageInfo(page, id);
  if (!sameValue(scene.get(id)!.page, info)) scene.setPage(id, info);
}

/**
 * Make the scene's pages `next`, as one undo entry (`options.label`, default
 * "Set pages"): pages it
 * keeps are resized, renamed and reordered, new ones are added, and ones it
 * drops are deleted with everything on them and whatever follows that. A
 * scene with no page run gets one, and what it held goes onto the pages
 * (`placeOnPages`, measured with `options.descriptor`); so does what sits at
 * the top of the tree when a run left with no page gets one again. Content
 * keeps its place on its page. Throws, writing nothing, on a page list
 * `pagesDocFault` would refuse: two pages sharing an id, or a size that is
 * not finite.
 */
export function setPages<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  next: PagesDoc,
  options: PageEditOptions = {},
): void {
  requireValidPages(next.pages, 'setPages');
  requireValidPageLayout(next.layout, 'setPages');
  const s = asAny(scene);
  const { label = 'Set pages', descriptor } = options;
  const place = descriptor ? { descriptor } : {};
  s.batch(label, () => {
    const run = pageRunOf(s);
    if (run === null) {
      const held = [...s.roots];
      createPageRun(s, next.pages, next.layout);
      placeOnPages(s, held, place);
      return;
    }
    const node = s.get(run)!;
    const had = pageIdsOf(s, run);
    const keep = new Set(next.pages.map((p) => p.id));
    const dropped = had.filter((id) => !keep.has(pageIdOf(s, id)!));
    if (dropped.length > 0) s.removeMany(dropped);
    const info = runInfo(next.layout, node.pageRun!.pasteboard);
    if (!sameValue(node.pageRun, info)) {
      (s.setPageRun as (id: NodeId, value: typeof info, places: typeof PAGE_PLACES_WRITTEN_BY_EDIT) => void)(
        run, info, PAGE_PLACES_WRITTEN_BY_EDIT,
      );
    }
    const poses = pagePoses(s, next.pages, next.layout);
    for (const page of next.pages) {
      const id = pageNodeOf(s, page.id);
      if (id === null) addPageNode(s, run, page, poses.get(page.id)!, keep);
      else writePageInfo(s, id, page);
    }
    orderPages(s, run, next.pages.map((p) => pageNodeOf(s, p.id)!));
    writeRunPlaces(s, run, next.pages, next.layout);
    // A run with no page had nowhere to put what was added meanwhile: it goes on the pages, as a new run's does.
    if (had.length === 0) placeOnPages(s, s.roots.filter((id) => id !== run), place);
  });
}

function requirePage(pages: readonly Page[], id: string, caller: string): number {
  const at = pages.findIndex((p) => p.id === id);
  if (at < 0) throw new Error(`${caller}: unknown page id "${id}"`);
  return at;
}

function edit<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  fallback: string,
  options: PageEditOptions,
  change: (pages: Page[]) => Page[],
): void {
  const doc = pagesOf(scene);
  const pages = change([...doc?.pages ?? []]);
  if (doc === null && pages.length === 0) return;
  setPages(scene, { ...doc, pages }, { ...options, label: options.label ?? fallback });
}

/** Insert `page` at `index`, by default after the last page. An index past either end is held to it, as {@link movePage}
 *  holds one. Throws when the scene already has a page with `page.id`; {@link nextPageId} mints a free one. */
export function addPage<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  page: Page,
  options: PageEditOptions & { index?: number } = {},
): void {
  edit(scene, 'Add page', options, (pages) => {
    if (pages.some((p) => p.id === page.id)) throw new Error(`addPage: page id "${page.id}" is already in use`);
    pages.splice(heldIndex(options.index ?? pages.length, pages.length, 'addPage'), 0, page);
    return pages;
  });
}

/** Delete page `id`, what is on it, and every node that follows any of that, as one entry. Throws on an unknown id. */
export function removePage<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
  options: PageEditOptions = {},
): void {
  edit(scene, 'Delete page', options, (pages) => {
    pages.splice(requirePage(pages, id, 'removePage'), 1);
    return pages;
  });
}

/** Move page `id` to `index` in the page order. Throws on an unknown id or a NaN index. */
export function movePage<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
  index: number,
  options: PageEditOptions = {},
): void {
  edit(scene, 'Move page', options, (pages) => {
    const to = heldIndex(index, pages.length - 1, 'movePage');
    const [page] = pages.splice(requirePage(pages, id, 'movePage'), 1);
    pages.splice(to, 0, page!);
    return pages;
  });
}

/** Give page `id` a new size. What is on it keeps its place on it; the pages after it shift. Throws on an unknown id. */
export function resizePage<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
  size: { readonly width: number; readonly height: number },
  options: PageEditOptions = {},
): void {
  edit(scene, 'Resize page', options, (pages) => {
    const at = requirePage(pages, id, 'resizePage');
    pages[at] = { ...pages[at]!, width: size.width, height: size.height };
    return pages;
  });
}

/** Rename page `id`; an empty name removes it. Throws on an unknown id. */
export function renamePage<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: string,
  name: string,
  options: PageEditOptions = {},
): void {
  edit(scene, 'Rename page', options, (pages) => {
    const at = requirePage(pages, id, 'renamePage');
    const { name: _old, ...rest } = pages[at]!;
    pages[at] = name === '' ? rest : { ...rest, name };
    return pages;
  });
}

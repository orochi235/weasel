/**
 * Pages as scene nodes: a page run, the root that lays the document's pages
 * out, and one page node under it per page, framing what is on that page.
 */
import { maxOf } from '@weasel-js/geom';
import { composeWorldPose } from '../scene/composePose';
import { sameValue } from '../scene/sameValue';
import { scenePoseAdapter } from '../scene/scenePoseAdapter';
import { insertLayerOf, lowestLayerOf } from '../scene/insertLayer';
import type { AddNodeSpec, NodeId, RectPose, Scene } from '../scene/types';
import { isFiniteNumber, isPlainObject } from '@weasel-js/registry';
import type { Page, PageLayoutOptions, PlacedPage } from './pages';
import { layoutPages, pageLayoutFault } from './pages';
import { PAGE_RUN_LAYOUT } from './pageRunLayout';
import { pageClip } from './pageClip';
import type { AnyScene } from 'core/scene/anyScene';

/** What makes a node a page (`SceneNode.page`): its name, and what other packages keep on it. */
export interface PageInfo {
  /** The page's id (`Page.id`), when its node's differs: a node already held that id when the page was made. */
  readonly id?: string;
  readonly name?: string;
  /** Each entry under its owner's key (`'diagram:graph'`); every page edit carries it. */
  readonly meta?: Readonly<Record<string, unknown>>;
}

/** What makes a root the page run (`SceneNode.pageRun`): how it lays out its pages, and whether content may
 *  sit outside them. Its `origin` is not stored: the run's own pose is where the pages start. */
export interface PageRunInfo extends PageLayoutOptions {
  /** Content may sit outside every page, in world space. Default off. */
  readonly pasteboard?: boolean;
}

/** The document value a page list lived under before pages were nodes (`scene.doc`). Read only by
 *  `adoptLegacyPages`. */
export const PAGES_DOC_KEY = 'core:pages';

/** A document's pages in order and how they are laid out: what `pagesOf` reads off the nodes, and what
 *  `setPages` writes back. */
export interface PagesDoc {
  readonly pages: readonly Page[];
  readonly layout?: PageLayoutOptions;
}

/** What is wrong with `value` as a {@link PagesDoc}, as a phrase after its name ("has no list of pages"), or
 *  `null` when it is one: a list of pages as {@link pagesFault} reads it, and a layout `layoutPages` can read. A
 *  saved `core:pages` value is checked with it before it is read. */
export function pagesDocFault(value: unknown): string | null {
  if (!isPlainObject(value)) return 'is not an object';
  const { pages, layout } = value;
  if (!Array.isArray(pages)) return 'has no list of pages';
  const fault = pagesFault(pages as unknown[]);
  if (fault !== null) return fault;
  const layoutFault = layout === undefined ? null : pageLayoutFault(layout);
  return layoutFault === null ? null : `has a layout that ${layoutFault}`;
}

/** What is wrong with `pages` as a page list, as a phrase after its name, or `null`: each page an object with a
 *  string id, a finite size of no less than 0, a string name or none, and an object meta or none, and no id twice. */
function pagesFault(pages: readonly unknown[]): string | null {
  const seen = new Set<string>();
  for (const [i, p] of pages.entries()) {
    if (!isPlainObject(p)) return `has page ${i} that is not an object`;
    if (typeof p.id !== 'string') return `has page ${i} without a string id`;
    if (![p.width, p.height].every((n) => isFiniteNumber(n) && n >= 0)) return `has page "${p.id}" without a finite size`;
    if (p.name !== undefined && typeof p.name !== 'string') return `has page "${p.id}" with a name that is not a string`;
    if (p.meta !== undefined && (typeof p.meta !== 'object' || p.meta === null)) {
      return `has page "${p.id}" with a meta that is not an object`;
    }
    if (seen.has(p.id)) return `has page id "${p.id}" twice`;
    seen.add(p.id);
  }
  return null;
}

/** What finding a node's page reads of a scene. A `Scene` satisfies it. */
export interface PageTreeReader {
  get(id: NodeId): { readonly parent?: NodeId | null; readonly page?: unknown } | undefined;
}
const asAny = <TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) =>
  scene as unknown as AnyScene;

/** The scene's page run: the root with a `pageRun` field, or `null` in a scene without pages. */
export function pageRunOf<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): NodeId | null {
  for (const id of scene.roots) if (scene.get(id)?.pageRun !== undefined) return id;
  return null;
}

/** Whether the scene is in Pages mode, which is whether it has a page run. */
export function isPaged<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): boolean {
  return pageRunOf(scene) !== null;
}

/** The page id (`Page.id`) of page node `node`, holding `info`: the node's own id unless the page's was taken. */
function pageIdOfNode(node: NodeId | string, info: unknown): string {
  return (info as PageInfo).id ?? node;
}

/** The page `id` is on, by its page id (`Page.id`): its nearest ancestor that is a page, or `id` itself when it
 *  is one. `null` off every page. */
export function pageIdOf(scene: PageTreeReader, id: NodeId): string | null {
  for (let at: NodeId | null | undefined = id; at != null; at = scene.get(at)?.parent) {
    const page = scene.get(at)?.page;
    if (page !== undefined) return pageIdOfNode(at, page);
  }
  return null;
}

/** The node of the page whose id (`Page.id`) is `pageId`, or `null` when no page has it. A page's node id is
 *  its page id unless another node held that id when the page was made. */
export function pageNodeOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  pageId: string,
): NodeId | null {
  const own = scene.get(pageId as NodeId);
  if (own?.page !== undefined && pageIdOfNode(pageId, own.page) === pageId) return pageId as NodeId;
  const run = pageRunOf(scene);
  if (run === null) return null;
  return scene.childrenOf(run).find((id) => {
    const page = scene.get(id)?.page;
    return page !== undefined && pageIdOfNode(id, page) === pageId;
  }) ?? null;
}

/** The page nodes under `run`, in page order. */
export function pageIdsOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  run: NodeId,
): NodeId[] {
  return scene.childrenOf(run).filter((id) => scene.get(id)?.page !== undefined);
}

/** Page node `id` as a {@link Page}: its page id, its info, and the size its pose gives it. */
function pageFromNode(scene: AnyScene, id: NodeId): Page {
  const node = scene.get(id)!;
  const { width, height } = node.pose as RectPose;
  const { id: _id, ...info } = node.page!;
  return { id: pageIdOfNode(id, node.page), width, height, ...info };
}

/** The scene's pages and their layout, read off the nodes, or `null` when it has no page run. */
export function pagesOf<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): PagesDoc | null {
  const s = asAny(scene);
  const run = pageRunOf(s);
  if (run === null) return null;
  const node = s.get(run)!;
  const { pasteboard: _pasteboard, ...layout } = node.pageRun!;
  const { x, y } = node.pose as RectPose;
  return {
    pages: pageIdsOf(s, run).map((id) => pageFromNode(s, id)),
    layout: x === 0 && y === 0 ? layout : { ...layout, origin: { x, y } },
  };
}

/** The scene's pages where they sit in world space; empty when it has no page run. Pages are upright (the scene
 *  refuses a turned pose on page structure), so a page is its box at its world place. */
export function placedPagesOf<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): PlacedPage[] {
  const s = asAny(scene);
  const run = pageRunOf(s);
  if (run === null) return [];
  const poses = scenePoseAdapter(s);
  return pageIdsOf(s, run).map((id, index) => {
    const { x, y } = composeWorldPose(poses, id, s.composition.compose) as RectPose;
    return { ...pageFromNode(s, id), x, y, index };
  });
}

/** The run's own pose: at `origin`, the size of the pages laid out from there. */
export function runPose(pages: readonly Page[], layout: PageLayoutOptions = {}): RectPose {
  const { x, y } = layout.origin ?? { x: 0, y: 0 };
  const placed = layoutPages(pages, { ...layout, origin: { x, y } });
  const right = Math.max(x, maxOf(placed, (p) => p.x + p.width));
  const bottom = Math.max(y, maxOf(placed, (p) => p.y + p.height));
  return { x, y, width: right - x, height: bottom - y };
}

/** Each page's pose in the run's frame, by id: where `pageRunLayout` places it. An edit writes these itself, so
 *  the pages are in place while the edit is still open, before the run's layout pass has run. */
export function pagePoses(pages: readonly Page[], layout: PageLayoutOptions = {}): Map<string, RectPose> {
  return new Map(layoutPages(pages, { ...layout, origin: { x: 0, y: 0 } })
    .map((p) => [p.id, { x: p.x, y: p.y, width: p.width, height: p.height }]));
}

/** Bring `run`'s page nodes and the run itself to where `layout` places `pages` (`pagePoses`, `runPose`), so the
 *  pages are in place while the edit is still open. A page with no node under `run` is skipped; writes only what
 *  differs. */
export function writeRunPlaces(scene: AnyScene, run: NodeId, pages: readonly Page[], layout: PageLayoutOptions = {}): void {
  const poses = pagePoses(pages, layout);
  for (const page of pages) {
    const id = pageNodeOf(scene, page.id);
    if (id === null) continue;
    const pose = scene.get(id)!.pose as RectPose;
    const to = { ...pose, ...poses.get(page.id)! };
    if (!sameValue(pose, to)) scene.setPose(id, to);
  }
  const pose = runPose(pages, layout);
  if (!sameValue(scene.get(run)!.pose, pose)) scene.setPose(run, pose);
}

/** The `pageRun` field for `layout` and `pasteboard`: every stated setting but `origin`. */
export function runInfo(layout: PageLayoutOptions = {}, pasteboard?: boolean): PageRunInfo {
  const { direction, gap, align } = layout;
  return {
    ...(direction === undefined ? {} : { direction }),
    ...(gap === undefined ? {} : { gap }),
    ...(align === undefined ? {} : { align }),
    ...(pasteboard === undefined ? {} : { pasteboard }),
  };
}

/** The `page` field for `page` on node `node`: its id when the node's differs, and its name and meta, when it
 *  has them. */
export function pageInfo(page: Page, node: NodeId | string = page.id): PageInfo {
  return {
    ...(node !== page.id ? { id: page.id } : {}),
    ...(page.name !== undefined ? { name: page.name } : {}),
    ...(page.meta !== undefined ? { meta: page.meta } : {}),
  };
}

/** Throw, naming `caller`, when `pages` is no page list {@link pagesFault} accepts: a size that is not finite
 *  would put NaN into every later page's place, and the edits key pages by their ids. */
export function requireValidPages(pages: readonly Page[], caller: string): void {
  const fault = pagesFault(pages);
  if (fault !== null) throw new Error(`${caller}: the page list ${fault}`);
}

export function requireValidPageLayout(layout: PageLayoutOptions | undefined, caller: string): void {
  if (layout === undefined) return;
  const fault = pageLayoutFault(layout);
  if (fault !== null) throw new Error(`${caller}: the layout ${fault}`);
}

/** Options for {@link createPageRun}. */
export type CreatePageRunOptions<TLayer extends string> = PageLayoutOptions & {
  /** Content may sit outside every page. Default off. */
  pasteboard?: boolean;
  /** The layer the run and its pages go on. Default the lower of the one that takes an insert (`insertLayerOf`)
   *  and the lowest layer a root is on, locked or not, since nothing placed on the pages may sit below them. */
  layer?: TLayer;
};

/**
 * Make the scene paged: add the page run, a root group laid out by
 * `pageRunLayout`, and a group under it for each of `pages`, whose id is the
 * page's unless a node already holds it (`pageNodeOf`). One undo entry. Returns the run's id. Throws on a page
 * list with a bad id or size ({@link pagesFault}), and from `layoutPages` on
 * layout options it refuses. The run and its pages hold
 * `data: undefined` whatever the scene's `TData`: a reader of every node's
 * `data` meets them too. Neither is pickable, and each page clips what is on
 * it to its rect (`pageClip`). Throws on a scene that already has a page run:
 * change its pages with `setPages`.
 */
export function createPageRun<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  pages: readonly Page[],
  options: CreatePageRunOptions<TLayer> = {},
): NodeId {
  requireValidPages(pages, 'createPageRun');
  requireValidPageLayout(options, 'createPageRun');
  if (pageRunOf(scene) !== null) throw new Error('createPageRun: the scene already has a page run; change its pages with setPages');
  const s = asAny(scene);
  const run = mintRunId(s, new Set(pages.map((p) => p.id)));
  return s.batch('Add pages', () => {
    for (const spec of pageRunSpecs(run, pages, options.layer ?? defaultRunLayer(s), options, (page) => freePageId(s, page))) s.add(spec);
    return run;
  });
}

/** The layer a new page run goes on: the lowest of the one that takes an insert (`insertLayerOf`) and every
 *  layer a root is on, since what is placed on the pages may not sit below them. A locked layer is no bar: page
 *  structure ignores layer locks. */
function defaultRunLayer(scene: AnyScene): string {
  const insert = insertLayerOf(scene)!;
  return lowestLayerOf(scene, [insert, ...scene.roots.map((id) => scene.get(id)!.layer)]) ?? insert;
}

/** The pages a scene is made with (`SceneOptions.pages`): their list and layout, and the run's layer and
 *  pasteboard, as {@link createPageRun} takes them. */
export interface InitialPages<TLayer extends string> extends PagesDoc, Omit<CreatePageRunOptions<TLayer>, keyof PageLayoutOptions> {}

/** A fresh id for a page run that is none of `taken`: ids its pages are to have as nodes, and any other a node
 *  not yet added will hold. Each of `taken` can turn away at most one minted id, so that many tries settle it. */
function mintRunId(scene: AnyScene, taken: ReadonlySet<string>): NodeId {
  let run = scene.mintId();
  for (let tries = taken.size; tries > 0 && taken.has(run); tries--) run = scene.mintId();
  return run;
}

/** The nodes of a new page run `run` on `layer`, the run first, then each of `pages` under the id `idOf` gives it,
 *  asked for only once the node before it has been taken: added as they come, no minted id meets a later page's. */
function* pageRunSpecs(
  run: NodeId, pages: readonly Page[], layer: string, options: CreatePageRunOptions<string>, idOf: (page: Page) => NodeId,
): Generator<AddNodeSpec<undefined, string, RectPose>> {
  const { pasteboard, layer: _layer, ...layout } = options;
  const poses = pagePoses(pages, layout);
  yield {
    id: run, kind: 'group', layer, pose: runPose(pages, layout), data: undefined, pickable: false,
    layout: PAGE_RUN_LAYOUT, pageRun: runInfo(layout, pasteboard),
  };
  for (const page of pages) yield pageNodeSpec(run, layer, page, idOf(page), poses.get(page.id)!);
}

/** The nodes `createScene` adds ahead of `initial` for {@link InitialPages}, on a scene that holds nothing yet:
 *  each page under its own id, and the run under one none of them nor of `initialIds`, the ids the scene's
 *  initial nodes state, holds. Throws on a page list {@link pagesFault} refuses. */
export function initialPageSpecs<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  { pages, layout, layer, pasteboard }: InitialPages<TLayer>,
  initialIds: Iterable<string> = [],
): AddNodeSpec<TData, TLayer, TPose>[] {
  requireValidPages(pages, 'createScene');
  requireValidPageLayout(layout, 'createScene');
  const s = asAny(scene);
  const options = { ...layout, ...(pasteboard !== undefined ? { pasteboard } : {}) };
  const taken = new Set<string>([...pages.map((p) => p.id), ...initialIds]);
  return [...pageRunSpecs(mintRunId(s, taken), pages, layer ?? insertLayerOf(s)!, options, (page) => page.id as NodeId)] as never;
}

/** Add `page` as a node at the end of `run`, at `pose` in the run's frame: under the page's id, or a fresh
 *  one when a node already holds it. */
export function addPageNode(scene: AnyScene, run: NodeId, page: Page, pose: RectPose): void {
  scene.add(pageNodeSpec(run, scene.get(run)!.layer, page, freePageId(scene, page), pose));
}

/** `page`'s id, or a fresh one when a node already holds it. */
const freePageId = (scene: AnyScene, page: Page): NodeId =>
  scene.get(page.id as NodeId) === undefined ? page.id as NodeId : scene.mintId();

/** The node for `page` under `run`, as `id`, at `pose` in the run's frame. */
function pageNodeSpec(run: NodeId, layer: string, page: Page, id: NodeId, pose: RectPose): AddNodeSpec<undefined, string, RectPose> {
  return { kind: 'group', layer, parent: run, id, pose, data: undefined, page: pageInfo(page, id), pickable: false, clipFromPose: pageClip };
}

/** A document of one page of `size`, under `id`: what a new document starts as, and what reads a file that
 *  records no pages. */
export function onePage(size: { readonly width: number; readonly height: number }, id = 'page-1'): PagesDoc {
  return { pages: [{ id, width: size.width, height: size.height }] };
}

/**
 * Empty the scene, locked content and the old page run included, and give it a new page run of `pages`, laid out
 * by its `layout`. Returns the run's id. One undo entry, joining the caller's batch when there is one (New, Open).
 * Throws, changing nothing, on a page list or layout `createPageRun` refuses.
 */
export function replacePages<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  pages: PagesDoc,
  options: Omit<CreatePageRunOptions<TLayer>, keyof PageLayoutOptions> = {},
): NodeId {
  requireValidPages(pages.pages, 'replacePages');
  requireValidPageLayout(pages.layout, 'replacePages');
  return scene.batch('Replace pages', () => {
    scene.unlocked(() => { if (scene.roots.length > 0) scene.removeMany([...scene.roots]); });
    return createPageRun(scene, pages.pages, { ...pages.layout, ...options });
  });
}

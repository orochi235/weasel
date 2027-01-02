import { pageIdOfNode } from '../scene/layers/pageMembership';
import { freshIds } from '../scene/hierarchy/freshIds';
/**
 * Pages as scene nodes: a page run, the root that lays the document's pages
 * out, and one page node under it per page, framing what is on that page.
 */
import { composesFrames, composeWorldPose, rebaseLocalPose } from '../scene/posing/composePose';
import { carriedDescendants, heldInFrame, sceneCarrySource } from '../scene/posing/carryDescendants';
import { authoredWorldPose, settleDerivedPoses, type PlacementPose } from '../scene/posing/authoredWorldPose';
import { AUTO_POSE_DESCRIPTOR } from '../geometry/autoPoseDescriptor';
import { poseDescriptorForNode, translatePoseViaDescriptor } from '../geometry/poseDescriptor';
import { sameValue } from '../scene/posing/sameValue';
import { scenePoseAdapter } from '../scene/store/scenePoseAdapter';
import { insertLayerOf, lowestLayerOf } from '../scene/hierarchy/insertLayer';
import type { AddNodeSpec, NodeId, RectPose, Scene } from '../scene/types';
import { isPlainObject } from '@weasel-js/registry';
import type { Page, PageLayoutOptions, PlacedPage } from './pages';
import { pageLayoutFault, pageMetadataFault, pageRunGeometry, pageSizeFault } from './pages';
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
 *  sit outside them. The run's pose frames the pages and determines their layout origin. */
export interface PageRunInfo extends Omit<PageLayoutOptions, 'origin'> {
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
    if (pageSizeFault(p) !== null) return `has page "${p.id}" without a finite size`;
    const metadata = pageMetadataFault(p);
    if (metadata !== null) return `has page "${p.id}" with ${metadata}`;
    if (seen.has(p.id)) return `has page id "${p.id}" twice`;
    seen.add(p.id);
  }
  return null;
}

/** What finding a node's page reads of a scene. A `Scene` satisfies it. */
export interface PageTreeReader {
  get(id: NodeId): { readonly parent?: NodeId | null; readonly page?: unknown; readonly pageRun?: unknown } | undefined;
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

/** The page `id` is on, by its page id (`Page.id`): its nearest ancestor that is a page, or `id` itself when it
 *  is one. `null` off every page. */
export function pageIdOf(scene: PageTreeReader, id: NodeId): string | null {
  for (let at: NodeId | null | undefined = id; at != null;) {
    const node = scene.get(at);
    if (node?.page !== undefined && node.parent != null && scene.get(node.parent)?.pageRun !== undefined) {
      return pageIdOfNode(at, node.page);
    }
    at = node?.parent;
  }
  return null;
}

/** The node of the page whose id (`Page.id`) is `pageId`, or `null` when no page has it. A page's node id is
 *  its page id unless another node held that id when the page was made. */
export function pageNodeOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  pageId: string,
): NodeId | null {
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
function pageFromNode(scene: AnyScene, id: NodeId, effective?: RectPose): Page {
  const node = scene.get(id)!;
  const { width, height } = effective ?? node.pose as RectPose;
  const { name, meta } = node.page!;
  return {
    id: pageIdOfNode(id, node.page), width, height,
    ...(name === undefined ? {} : { name }),
    ...(meta === undefined ? {} : { meta }),
  };
}

/** The scene's pages and their layout, read off the nodes, or `null` when it has no page run. */
export function pagesOf<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): PagesDoc | null {
  const s = asAny(scene);
  const run = pageRunOf(s);
  if (run === null) return null;
  const node = s.get(run)!;
  const layout = runInfo(node.pageRun);
  const pages = pageIdsOf(s, run).map((id) => pageFromNode(s, id));
  const { bounds } = pageRunGeometry(pages, layout);
  const pose = node.pose as RectPose;
  const x = pose.x - bounds.x;
  const y = pose.y - bounds.y;
  return {
    pages,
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
    const world = composeWorldPose(poses, id, s.composition.compose) as RectPose;
    return { ...pageFromNode(s, id, world), x: world.x, y: world.y, index };
  });
}

/** The run's box enclosing every page, in world space. */
export function runPose(pages: readonly Page[], layout: PageLayoutOptions = {}): RectPose {
  const { x, y } = layout.origin ?? { x: 0, y: 0 };
  const { bounds } = pageRunGeometry(pages, layout);
  return { ...bounds, x: x + bounds.x, y: y + bounds.y };
}

/** Each page's stored pose, written even before the layout pass. */
export function pagePoses(scene: AnyScene, pages: readonly Page[], layout: PageLayoutOptions = {}): Map<string, RectPose> {
  const { placed, bounds } = pageRunGeometry(pages, layout);
  const offset = composesFrames(scene.composition)
    ? { x: -bounds.x, y: -bounds.y }
    : layout.origin ?? { x: 0, y: 0 };
  return new Map(placed.map((p) => [
    p.id, { x: p.x + offset.x, y: p.y + offset.y, width: p.width, height: p.height },
  ]));
}

/** Bring `run`'s page nodes and the run itself to where `layout` places `pages` (`pagePoses`, `runPose`), so the
 *  pages are in place while the edit is still open. A page with no node under `run` is skipped; writes only what
 *  differs. */
export function writeRunPlaces(scene: AnyScene, run: NodeId, pages: readonly Page[], layout: PageLayoutOptions = {}): void {
  const poses = pagePoses(scene, pages, layout);
  const pose = runPose(pages, layout);
  const previous = scene.get(run)!.pose as RectPose;
  const kept = composesFrames(scene.composition) && (pose.x !== previous.x || pose.y !== previous.y)
    ? captureRunArtwork(scene, run) : null;
  for (const page of pages) {
    const id = pageNodeOf(scene, page.id);
    if (id === null) continue;
    const pose = scene.get(id)!.pose as RectPose;
    const to = { ...pose, ...poses.get(page.id)! };
    if (!sameValue(pose, to)) writePagePose(scene, id, pose, to);
  }
  if (!sameValue(previous, pose)) scene.setPose(run, pose);
  if (kept !== null) restoreRunArtwork(scene, kept);
}

function captureRunArtwork(scene: AnyScene, run: NodeId): Map<NodeId, PlacementPose> {
  const poses = scenePoseAdapter(scene);
  const kept = new Map<NodeId, PlacementPose>();
  for (const id of heldInFrame(scene, run, (child) => scene.get(child)?.page !== undefined)) {
    const node = scene.get(id)!;
    const authored = authoredWorldPose(poses, scene.composition, id, node.pose);
    const shown = node.derivePose === undefined ? authored : composeWorldPose(poses, id, scene.composition.compose);
    kept.set(id, { authored, shown });
  }
  return kept;
}

function restoreRunArtwork(scene: AnyScene, kept: Map<NodeId, PlacementPose>): void {
  if (kept.size === 0) return;
  const poses = scenePoseAdapter(scene);
  const { compose, decompose } = scene.composition;
  scene.unlocked(() => {
    for (const [id, { authored }] of kept) {
      const node = scene.get(id)!;
      if (node.derivePose !== undefined) continue;
      kept.delete(id);
      const local = rebaseLocalPose(poses, authored, node.parent, compose, decompose);
      if (local !== null && !sameValue(node.pose, local)) scene.setPose(id, local);
    }
    settleDerivedPoses(scene, poses, kept);
  });
}

function writePagePose(scene: AnyScene, id: NodeId, from: RectPose, to: RectPose): void {
  scene.setPose(id, to);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (composesFrames(scene.composition) || (dx === 0 && dy === 0)) return;
  const carried = carriedDescendants(sceneCarrySource(scene), id, (pose, child) =>
    translatePoseViaDescriptor(pose, dx, dy, poseDescriptorForNode(AUTO_POSE_DESCRIPTOR, scene.get(child)!)));
  scene.unlocked(() => {
    for (const [child, pose] of carried) scene.setPose(child, pose);
  });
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
   *  and the lowest layer that holds content, locked or not, since nothing placed on the pages may sit below them. */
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
  const { run, ids } = assignPageIds(s, pages);
  return s.batch('Add pages', () => {
    for (const spec of pageRunSpecs(s, run, pages, options.layer ?? defaultRunLayer(s, s.roots.map((id) => s.get(id)!.layer)), options, ids)) s.add(spec);
    return run;
  });
}

/** The layer a new page run goes on: the lowest of the one that takes an insert (`insertLayerOf`) and every
 *  layer that holds content, since what is placed on the pages may not sit below them. A locked layer is no bar: page
 *  structure ignores layer locks. */
function defaultRunLayer(scene: AnyScene, contentLayers: readonly string[]): string {
  const insert = insertLayerOf(scene)!;
  return lowestLayerOf(scene, [insert, ...contentLayers]) ?? insert;
}

/** The pages a scene is made with (`SceneOptions.pages`): their list and layout, and the run's layer and
 *  pasteboard, as {@link createPageRun} takes them. */
export interface InitialPages<TLayer extends string> extends PagesDoc, Omit<CreatePageRunOptions<TLayer>, keyof PageLayoutOptions> {}

function mintOutside(scene: AnyScene, reserved: Set<string>): NodeId {
  const id = freshIds(() => scene.mintId(), (id) => reserved.has(id))();
  reserved.add(id);
  return id;
}

function assignPageIds(scene: AnyScene, pages: readonly Page[], initialIds: Iterable<string> = []) {
  const occupied = new Set(initialIds);
  const reserved = new Set([...occupied, ...pages.map((page) => page.id)]);
  const run = mintOutside(scene, reserved);
  const ids = new Map(pages.map(({ id }) => [
    id, occupied.has(id) || scene.get(id as NodeId) !== undefined ? mintOutside(scene, reserved) : id as NodeId,
  ]));
  return { run, ids };
}

function* pageRunSpecs(
  scene: AnyScene, run: NodeId, pages: readonly Page[], layer: string, options: CreatePageRunOptions<string>, ids: ReadonlyMap<string, NodeId>,
): Generator<AddNodeSpec<undefined, string, RectPose>> {
  const { pasteboard, layer: _layer, ...layout } = options;
  const poses = pagePoses(scene, pages, layout);
  yield {
    id: run, kind: 'group', layer, pose: runPose(pages, layout), data: undefined, pickable: false,
    layout: PAGE_RUN_LAYOUT, pageRun: runInfo(layout, pasteboard),
  };
  for (const page of pages) yield pageNodeSpec(run, layer, page, ids.get(page.id)!, poses.get(page.id)!);
}

/** The page structure `createScene` adds ahead of `initial`, with node IDs that avoid explicit initial IDs. */
export function initialPageSpecs<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  { pages, layout, layer, pasteboard }: InitialPages<TLayer>,
  initial: readonly Pick<AddNodeSpec<TData, TLayer, TPose>, 'id' | 'layer'>[],
): AddNodeSpec<TData, TLayer, TPose>[] {
  requireValidPages(pages, 'createScene');
  requireValidPageLayout(layout, 'createScene');
  const s = asAny(scene);
  const options = { ...layout, ...(pasteboard !== undefined ? { pasteboard } : {}) };
  const { run, ids } = assignPageIds(s, pages, initial.flatMap(({ id }) => id === undefined ? [] : [id]));
  const runLayer = layer ?? defaultRunLayer(s, initial.map((spec) => spec.layer));
  return [...pageRunSpecs(s, run, pages, runLayer, options, ids)] as never;
}

/** Add `page` at the end of `run`, using a substitute node ID if its requested ID is occupied. */
export function addPageNode(scene: AnyScene, run: NodeId, page: Page, pose: RectPose, reserved: Set<string>): void {
  const requested = page.id as NodeId;
  const id = scene.get(requested) === undefined ? requested : mintOutside(scene, reserved);
  scene.add(pageNodeSpec(run, scene.get(run)!.layer, page, id, pose));
}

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

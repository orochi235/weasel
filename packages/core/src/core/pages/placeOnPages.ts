/** Putting content placed in world space onto a paged scene's pages. */
import { poseDescriptorForNode, translatePoseViaDescriptor, visualBoundsViaDescriptor, type PoseDescriptor } from '../geometry/poseDescriptor';
import { AUTO_POSE_DESCRIPTOR } from '../geometry/autoPoseDescriptor';
import { composeWorldPose, rebaseLocalPose } from '../scene/posing/composePose';
import { authoredWorldPose } from '../scene/posing/authoredWorldPose';
import { dependencyIdsOf } from '../scene/derived/dependents';
import { sameValue } from '../scene/posing/sameValue';
import { scenePoseAdapter } from '../scene/store/scenePoseAdapter';
import type { AddNodeSpec, NodeId, Scene } from '../scene/types';
import { assignConstructionIds } from '../scene/hierarchy/treeEdits';
import { treePreorder } from '../scene/hierarchy/treeOrder';
import { pageIdOf, pageNodeOf, pageRunOf, pagesOf, placedPagesOf, writeRunPlaces, type PageRunInfo } from './pageNodes';
import {
  asFollower, followerLandings, keepOnPage, pageForBounds, pasteboardOn, settledFollowerHomes, type FollowerOf,
} from './pagePlacement';
import type { AnyScene } from 'core/scene/anyScene';

/** Where a root goes: its page, or `null` for the run, and how far it moves to have part of it on that page. */
interface Destination {
  readonly page: string | null;
  readonly shift: { readonly dx: number; readonly dy: number };
}

const STILL = { dx: 0, dy: 0 };

/** Whether `id` is a node `scene` holds at the top of its tree: not one it no longer holds. */
const isRoot = (scene: { get(id: NodeId): { readonly parent?: NodeId | null } | undefined }, id: NodeId): boolean => {
  const node = scene.get(id);
  return node !== undefined && node.parent == null;
};

/** Options for {@link placeOnPages} and {@link addOnPages}. */
export interface PlaceOnPagesOptions {
  /** What measures each root, as an insert does. Default `AUTO_POSE_DESCRIPTOR`. */
  descriptor?: PoseDescriptor<unknown>;
  /** The page (`Page.id`) a root was on where it was read from, as a file that keeps each page's content apart
   *  says. A root named here goes on that page where it is, unmoved; one naming a page the scene lacks, or
   *  `null`, goes by its bounds. A root following others goes by the follower rule whatever this names, since a
   *  page refuses a follower whose sources are on another. */
  pageOf?(root: NodeId): string | null | undefined;
}

/** Where each of `roots` goes, in their order: the page `pageOf` names; else the page for its bounds
 *  (`pageForBounds`), moved onto it when it lies wholly off it with the pasteboard off; a node following others
 *  where the follower rule puts it, by where the roots it follows go (`followerLandings`); or nowhere, a root
 *  left on the pasteboard. */
function destinations(
  scene: AnyScene,
  roots: readonly NodeId[],
  descriptor: PoseDescriptor<unknown>,
  pageOf: PlaceOnPagesOptions['pageOf'],
): Map<NodeId, Destination> {
  const poses = scenePoseAdapter(scene);
  const placed = placedPagesOf(scene);
  const pasteboard = pasteboardOn(scene);
  const content = new Map<NodeId, Destination>();
  const followers: FollowerOf[] = [];
  for (const id of roots) {
    const node = scene.get(id)!;
    const follower = asFollower(id, node);
    if (follower !== null) {
      followers.push(follower);
      continue;
    }
    const stated = pageOf?.(id);
    if (stated != null && placed.some((p) => p.id === stated)) {
      content.set(id, { page: stated, shift: STILL });
      continue;
    }
    const bounds = visualBoundsViaDescriptor(composeWorldPose(poses, id, scene.composition.compose), poseDescriptorForNode(descriptor, node));
    const page = pageForBounds(scene, bounds, placed);
    if (page) content.set(id, { page: page.id, shift: pasteboard ? STILL : keepOnPage(page, bounds) });
  }
  const landed = new Map<string, string | null>(roots.map((id) => [id, content.get(id)?.page ?? null]));
  for (const f of followers) landed.delete(f.id);
  const pages = followerLandings(scene, landed, followers);
  const out = new Map<NodeId, Destination>();
  for (const id of roots) {
    const at = pages.has(id) ? { page: pages.get(id)!, shift: STILL } : content.get(id);
    if (at) out.set(id, at);
  }
  return out;
}

/**
 * Move each of `roots`, roots of a paged scene, onto the page holding it
 * (`pageHolding`) at the world place it has, shifted so part of it is on that
 * page, each in the order given. A node following others goes on the page
 * every node it follows lands on, else into the page run; so does a
 * follower nested in what lands, or one in the run that follows what lands,
 * whose page that changes. With the
 * pasteboard on, a root off every page stays where it is, and one on a page is
 * not moved. Content read from a format that places it in the world, such as
 * an opened file, goes onto its pages this way, and a root whose page the
 * format kept goes on that page (`options.pageOf`), unless it follows others:
 * a follower goes by the follower rule whatever `pageOf` names. Each root is measured by
 * `options.descriptor`, default `AUTO_POSE_DESCRIPTOR`, as an insert is. A
 * locked root, or one on a locked layer, is moved all the same. A root on a
 * layer below its page's is raised onto the page's layer first, and of its
 * descendants only those that would sit below their parent. A root whose
 * page is a singular frame, where it could not keep its place, stays where it is.
 * Call inside the caller's batch; a scene without pages is left alone.
 */
export function placeOnPages<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  roots: readonly NodeId[],
  options: PlaceOnPagesOptions = {},
): void {
  const s = scene as unknown as AnyScene;
  const run = pageRunOf(s);
  if (run === null) return;
  const descriptor = options.descriptor ?? AUTO_POSE_DESCRIPTOR;
  const content = roots.filter((id) => id !== run && isRoot(s, id));
  const imported = new Set(treePreorder(content, s.nodes).map((node) => node.id));
  const derived = new Map<NodeId, PlacementPose>();
  s.unlocked(() => {
    moveIn(s, destinations(s, content, descriptor, options.pageOf), run, descriptor, derived);
    const followers = settledFollowerHomes(s, run, content, imported);
    const going = new Map([...followers].map(([id, home]) => [id, { page: pageIdOf(s, home), shift: STILL }]));
    moveIn(s, going, run, descriptor, derived);
    settleDerivedPoses(s, derived);
  });
}

/** Whether `info` lays pages out differently from `was`: another direction, gap or align. */
function relaysOut(was: PageRunInfo | undefined, info: PageRunInfo): boolean {
  return was?.direction !== info.direction || was?.gap !== info.gap || was?.align !== info.align;
}

export const PAGE_PLACES_WRITTEN_BY_EDIT = Symbol('PAGE_PLACES_WRITTEN_BY_EDIT');

/** `methods`, a scene's edits, with a `setPageRun` that, when it changes how the pages are laid out, writes each
 *  page's new place in the same batch, so what reads the pages before the layout pass reads the new layout; and
 *  when it turns the run's pasteboard off, then puts what sits at the top of the tree on the pages
 *  (`placeOnPages`), against those new places. One undo entry either way. */
export function placingOnPageRunWrite<TData, TLayer extends string, TPose, M extends {
  setPageRun(id: NodeId, info: PageRunInfo | null): void;
}>(sceneOf: () => Scene<TData, TLayer, TPose>, methods: M): M {
  const write = methods.setPageRun;
  const setPageRun = (id: NodeId, info: PageRunInfo | null, places?: typeof PAGE_PLACES_WRITTEN_BY_EDIT): void => {
    if (places === PAGE_PLACES_WRITTEN_BY_EDIT) {
      write(id, info);
      return;
    }
    const scene = sceneOf();
    const s = scene as unknown as AnyScene;
    const was = scene.get(id)?.pageRun;
    const closes = was?.pasteboard === true && info !== null && info.pasteboard !== true;
    const moves = was !== undefined && info !== null && relaysOut(was, info);
    if (!closes && !moves) {
      write(id, info);
      return;
    }
    scene.batch('Set page run', () => {
      const doc = moves ? pagesOf(s) : null;
      write(id, info);
      if (doc !== null) {
        const { pasteboard: _pasteboard, ...layout } = info!;
        const origin = doc.layout?.origin;
        writeRunPlaces(s, id, doc.pages, { ...layout, ...(origin === undefined ? {} : { origin }) });
      }
      if (closes) placeOnPages(scene, scene.roots.filter((root) => root !== id));
    });
  };
  return { ...methods, setPageRun };
}

/** Add `specs`, placed in world space, and put each root among them on its page (`placeOnPages`, with
 *  `options`). Returns their ids, in order. Call inside the caller's batch. */
export function addOnPages<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  specs: readonly AddNodeSpec<TData, TLayer, TPose>[],
  options: PlaceOnPagesOptions = {},
): NodeId[] {
  const added = assignConstructionIds(specs, () => scene.mintId()).map((spec) => scene.add(spec));
  placeOnPages(scene, added.filter((id) => isRoot(scene, id)), options);
  return added;
}

/** Raise the subtree `subtree` (its root first, in preorder) onto `layer` where its root is below it, since a
 *  child may not sit below its parent: the root to `layer`, and each descendant only as far as its parent's new
 *  layer, so one already higher keeps its own. Nothing changes for a root at or above `layer`. */
function raiseOnto(s: AnyScene, subtree: readonly NodeId[], layer: string): void {
  const rank = new Map(s.layers.map((l, i) => [l.id, i]));
  const [root] = subtree;
  if (root === undefined || rank.get(s.get(root)!.layer)! >= rank.get(layer)!) return;
  const was = new Map(subtree.map((id) => [id, s.get(id)!.layer]));
  s.setLayer(root, layer);
  for (const id of subtree.slice(1)) {
    const own = was.get(id)!;
    const floor = s.get(s.get(id)!.parent!)!.layer;
    const want = rank.get(own)! > rank.get(floor)! ? own : floor;
    if (s.get(id)!.layer !== want) s.setLayer(id, want);
  }
}

interface PlacementPose {
  readonly shown: unknown;
  readonly authored: unknown;
}

function settleDerivedPoses(scene: AnyScene, pending: Map<NodeId, PlacementPose>): void {
  const poses = scenePoseAdapter(scene);
  const { compose, decompose } = scene.composition;
  const settle = (id: NodeId): void => {
    const at = pending.get(id);
    if (at === undefined) return;
    pending.delete(id);
    const node = scene.get(id)!;
    if (node.parent !== null) settle(node.parent);
    for (const dep of dependencyIdsOf(node, (id) => scene.childrenOf(id))) settle(dep);
    if (sameValue(composeWorldPose(poses, id, compose), at.shown)) return;
    const local = rebaseLocalPose(poses, at.authored, node.parent, compose, decompose);
    if (local !== null && !sameValue(local, node.pose)) scene.setPose(id, local);
  };
  for (const id of pending.keys()) settle(id);
}

/** Move each root into its page, or into `run` when it has none, keeping where its subtree is in the world
 *  but for its destination's shift. A root whose destination is a singular frame is not moved. */
function moveIn(
  s: AnyScene,
  going: ReadonlyMap<NodeId, Destination>,
  run: NodeId,
  descriptor: PoseDescriptor<unknown>,
  derived: Map<NodeId, PlacementPose>,
): void {
  const poses = scenePoseAdapter(s);
  const { compose, decompose } = s.composition;
  const placements = [...going].map(([root, { page, shift }]) => {
    const subtree: NodeId[] = [];
    const visit = (id: NodeId): void => {
      subtree.push(id);
      for (const child of s.childrenOf(id)) if (!going.has(child)) visit(child);
    };
    visit(root);
    const world = new Map(subtree.map((id): [NodeId, PlacementPose] => {
      const previous = derived.get(id);
      if (previous !== undefined) return [id, previous];
      const node = s.get(id)!;
      const d = poseDescriptorForNode(descriptor, node);
      const shiftPose = (pose: unknown) => shift.dx === 0 && shift.dy === 0
        ? pose : translatePoseViaDescriptor(pose, shift.dx, shift.dy, d);
      const shown = shiftPose(composeWorldPose(poses, id, compose));
      const authored = node.derivePose === undefined ? shown
        : shiftPose(authoredWorldPose(poses, s.composition, id, node.pose));
      return [id, { shown, authored }];
    }));
    return { root, subtree, world, into: page === null ? run : pageNodeOf(s, page)! };
  });
  for (const { root, subtree, world, into } of placements) {
    if (rebaseLocalPose(poses, world.get(root)!.shown, into, compose, decompose) === null) continue;
    raiseOnto(s, subtree, s.get(into)!.layer);
    s.move(root, into);
    for (const id of subtree) {
      const node = s.get(id)!;
      const at = world.get(id)!;
      if (node.derivePose !== undefined) {
        derived.set(id, at);
        continue;
      }
      const local = rebaseLocalPose(poses, at.authored, node.parent, compose, decompose);
      if (local !== null && !sameValue(local, node.pose)) s.setPose(id, local);
    }
  }
}

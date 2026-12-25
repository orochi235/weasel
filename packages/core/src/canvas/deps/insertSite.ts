import type { NodeId } from 'core/scene/types';
import type { CanDropIntoDep } from 'interactions/actions/layoutDeps';
import { insertParent } from 'canvas/deps/insertParent';
import { composeChildFrame, composesFrames, frameAtOrAbove, type PoseAdapter } from 'core/scene/composeFrame';
import { viewPoseAdapter } from 'core/scene/scrollOffsets';
import { definesFrame } from 'core/scene/effectivePose';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { translatePoseViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { keepOnPage, pasteboardOn, placedPage } from 'core/pages/pagePlacement';
import { pageIdOf } from 'core/pages/pageNodes';
import type { PlacedPage } from 'core/pages/pages';
import type { AnyScene } from 'core/scene/anyScene';
import { childInsertLayerOf, insertLayerOf } from 'core/scene/insertLayer';

/** Where a new node lands: its parent, its layer, and how a world pose becomes its stored one. */
export interface InsertSite {
  parent: NodeId | null;
  layer: string;
  local: (world: unknown) => unknown;
}

/**
 * A new node under `parentId`: on that container's layer, or the first unlocked, shown one above it when
 * that one is locked (`childInsertLayerOf`), with the pose made
 * local to it when the scene composes frames — through its scroll offset,
 * since the world pose is where the view shows it — or at the top of the
 * tree, on the first layer that takes it, for `null` and for a container
 * whose frame is singular, where nothing inserted could keep its place.
 */
export function siteIn(sc: AnyScene, parentId: NodeId | null): InsertSite {
  if (parentId === null) {
    return { parent: null, layer: insertLayerOf(sc) ?? 'default', local: (p) => p };
  }
  const parent = sc.get(parentId)!;
  const layer = childInsertLayerOf(sc, parent.layer);
  const composition = sc.composition;
  if (composition === undefined || !composesFrames(composition)) {
    return { parent: parent.id, layer, local: (p) => p };
  }
  const reads = viewPoseAdapter(sc, {
    getPose: (id) => sc.get(id as NodeId)!.pose,
    getParent: (id) => sc.get(id as NodeId)?.parent ?? null,
    definesFrame: (id) => definesFrame(sc.get(id as NodeId) ?? {}),
  } as PoseAdapter<unknown>);
  const frameId = frameAtOrAbove(reads, parent.id);
  if (frameId === null) return { parent: parent.id, layer, local: (p) => p };
  const frame = composeChildFrame(reads, frameId, composition.compose);
  if (composition.decompose(frame, frame) === null) return siteIn(sc, null);
  return { parent: parent.id, layer, local: (p) => composition.decompose(frame, p) ?? p };
}

/** `world`, measured by `d`, shifted by {@link keepOnPage}, so part of it is on `page`. */
function ontoPage(page: PlacedPage, world: unknown, d: PoseDescriptor<unknown>): unknown {
  const { dx, dy } = keepOnPage(page, d.getBounds(world));
  return dx === 0 && dy === 0 ? world : translatePoseViaDescriptor(world, dx, dy, d);
}

/** What {@link insertSite} places by. */
export interface InsertSiteOptions {
  /** The world point the insert is made at, which picks its page in a paged scene. */
  at?: { x: number; y: number };
  /** The container the insert is asked into, as the `insertInto` dep names it. */
  into?: string | null;
  /** The `canDropInto` dep, which may refuse `into`. */
  canDropInto?: CanDropIntoDep;
  /** What measures the node to keep part of it on its page. Default `AUTO_POSE_DESCRIPTOR`, as `placeOnPages`'. */
  descriptor?: PoseDescriptor<unknown>;
}

/**
 * Where an insert lands ({@link siteIn}): the container `into` names, when it
 * admits the insert; else, in a paged scene, the page for `at`
 * (`insertParent`); else the top of the tree. A node landing on a page, or in
 * a container on one, with the pasteboard off is moved so part of it is on the page.
 */
export function insertSite(
  sc: AnyScene,
  { at, into, canDropInto, descriptor = AUTO_POSE_DESCRIPTOR }: InsertSiteOptions = {},
): InsertSite {
  const site = siteIn(sc, insertParent(sc, into, canDropInto, at));
  // The parent's page, or the page of the nearest ancestor that is one: a group on a page is on it.
  const pageId = site.parent === null || pasteboardOn(sc) ? null : pageIdOf(sc, site.parent);
  const page = pageId === null ? null : placedPage(sc, pageId);
  return page === null ? site : { ...site, local: (p) => site.local(ontoPage(page, p, descriptor)) };
}

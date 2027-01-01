import type { NodeId } from '@weasel-js/routing';
import type { ArrivingNode, CanDropIntoDep } from 'interactions/actions/depTypes/layoutDeps';
import { insertTaker, ONE_NEW_NODE, type LayerPlaneOf } from 'canvas/deps/insertParent';
import { childVerdict } from 'interactions/actions/targets/admitsChild';
import type { ContainerRefusal } from 'core/adapters/types';
import { refusalOf } from 'interactions/actions/previews/dropVerdict';
import { composesFrames } from 'core/scene/posing/composeFrame';
import { scenePoseFrame } from 'interactions/actions/transforms/poseFrame';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { translatePoseViaDescriptor, visualBoundsViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import { keepOnPage, pasteboardOn, placedPage } from 'core/pages/pagePlacement';
import { pageIdOf, pageNodeOf } from 'core/pages/pageNodes';
import type { AnyScene } from 'core/scene/anyScene';
import { planeToPlane, rectToPlane } from 'core/viewport/parallax';
import { childInsertLayerOf, insertLayerOf } from 'core/scene/hierarchy/insertLayer';

/** Where a new node lands: its parent, its layer, and how a world pose becomes its stored one. */
export interface InsertSite {
  parent: NodeId | null;
  layer: string;
  /** Takes a world pose in this site's layer plane. */
  local: (world: unknown) => unknown;
  /** A page fit can be shared by every pose in a pasted subtree. */
  pageFit?: {
    shift(world: unknown): { dx: number; dy: number };
    local(world: unknown): unknown;
  };
  /** Set when nothing should land, rather than land somewhere else: {@link InsertSiteOptions.parent} named a
   *  container that is gone or no longer admits the insert, or a container refused it with a reason. */
  refused?: true;
  /** The container that refused the insert, and the reason it gave (`DropRefusal`). */
  refusal?: ContainerRefusal;
}

/**
 * A new node under `parentId`: on that container's layer, or the first unlocked, shown one above it when
 * that one is locked (`childInsertLayerOf`), with the pose made
 * local to it when the scene composes frames — through the frame the view
 * draws it in, its derived pose and scroll offset included, since the world
 * pose is where the view shows it (`scenePoseFrame`) — or at the top of the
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
  // The frame the view draws the container in: derived poses through scrolled frames, as every gesture writer reads.
  const frame = scenePoseFrame(sc);
  if (frame.localUnder(parent.id, frame.world(parent.id)) === null) return siteIn(sc, null);
  return { parent: parent.id, layer, local: (p) => frame.localUnder(parent.id, p) ?? p };
}

/** What {@link insertSite} places by. */
export interface InsertSiteOptions {
  /** The world point the insert is made at, which picks its page in a paged scene. */
  at?: { x: number; y: number };
  /** The container the insert is asked into, as the `insertInto` dep names it. */
  into?: string | null;
  /** The `canDropInto` dep, which may refuse `into`. */
  canDropInto?: CanDropIntoDep;
  /** What the insert adds, one for each node landing in the container itself, which `canDropInto` is told. Default
   *  one node nothing is known of. */
  arriving?: readonly ArrivingNode[];
  /** What measures the node to keep part of it on its page. Default `AUTO_POSE_DESCRIPTOR`, as `placeOnPages`'. */
  descriptor?: PoseDescriptor<unknown>;
  /** A container already chosen (`InsertEnds.parent`, `null` for the top of the tree), used in place of picking
   *  one from `into` and `at`. It is still asked whether it exists and admits the insert; one that does not
   *  answers a site marked `refused`. */
  parent?: string | null;
  /** Maps the world `at` is in into each layer's (`ViewApi.planeOf`), so a page on a parallax layer is tested
   *  where it sits seen from there. Absent, `at` and every page share one world. */
  planeOf?: LayerPlaneOf;
}

/**
 * Where an insert lands ({@link siteIn}): the container `into` names, when it
 * admits the insert; else, in a paged scene, the page for `at`
 * (`insertParent`); else the top of the tree. A node landing on a page, or in
 * a container on one, with the pasteboard off is moved so part of it is on the page. With `parent`, that
 * container, unless it is gone or refuses the insert, which answers a site marked `refused`. A container that says
 * why it takes none (`DropRefusal`) refuses the insert too, where one answering `false` is passed over.
 */
export function insertSite(
  sc: AnyScene,
  { at, into, canDropInto, descriptor = AUTO_POSE_DESCRIPTOR, parent: pinned, planeOf, arriving = ONE_NEW_NODE }: InsertSiteOptions = {},
): InsertSite {
  const refusedBy = (refusal?: ContainerRefusal): InsertSite =>
    ({ ...siteIn(sc, null), refused: true, ...(refusal ? { refusal } : {}) });
  if (pinned != null) {
    const verdict = childVerdict(sc, pinned as NodeId, [], canDropInto, undefined, arriving);
    const reason = refusalOf(verdict);
    if (verdict !== true) return refusedBy(reason === null ? undefined : { container: pinned as NodeId, reason });
  }
  const taker = pinned === undefined ? insertTaker(sc, into, canDropInto, at, planeOf, arriving) : { at: pinned as NodeId | null };
  if (taker.refusal) return refusedBy(taker.refusal);
  const site = siteIn(sc, taker.at);
  if (pinned != null && site.parent !== pinned) return { ...site, refused: true };
  // The parent's page, or the page of the nearest ancestor that is one: a group on a page is on it.
  const pageId = site.parent === null || pasteboardOn(sc) ? null : pageIdOf(sc, site.parent);
  if (pageId === null) return site;
  const page = placedPage(sc, pageId);
  if (!page) return site;
  const pageNode = planeOf ? pageNodeOf(sc, pageId) : null;
  const layer = pageNode === null ? undefined : sc.get(pageNode)?.layer;
  const map = planeOf && layer !== undefined ? planeToPlane(planeOf(layer), planeOf(site.layer)) : null;
  // The page as seen in the plane the poses are given in.
  const bounds = map ? rectToPlane(map, page) : page;
  const shift = (pose: unknown) => keepOnPage(bounds, visualBoundsViaDescriptor(pose, descriptor));
  return {
    ...site,
    pageFit: { shift, local: site.local },
    local: (pose) => {
      const { dx, dy } = shift(pose);
      return site.local(dx === 0 && dy === 0 ? pose : translatePoseViaDescriptor(pose, dx, dy, descriptor));
    },
  };
}

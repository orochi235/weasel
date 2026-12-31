import type { NodeId } from '@weasel-js/routing';
import { isPaged, pageNodeOf, placedPagesOf } from 'core/pages/pageNodes';
import { pageForPoint, pasteboardOn } from 'core/pages/pagePlacement';
import { pageHolding, type PlacedPage } from 'core/pages/pages';
import { rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import { admitsChild } from '../../interactions/actions/targets/admitsChild';
import type { CanDropIntoDep } from '../../interactions/actions/depTypes/layoutDeps';
import type { AnyScene } from 'core/scene/anyScene';

/** Maps the world a point is in into the world a layer's nodes are stored in (`ViewApi.planeOf`); null when they
 *  are one world. */
export type LayerPlaneOf = (layer: string) => PlaneMap | null;

/** Where each page sits in the world `planeOf` maps from: a page on a parallax layer sits in its plane's world. */
function placedIn(scene: AnyScene, planeOf: LayerPlaneOf | undefined): PlacedPage[] {
  const placed = placedPagesOf(scene);
  if (!planeOf) return placed;
  return placed.map((page) => {
    const node = pageNodeOf(scene, page.id);
    const m = node === null ? null : planeOf(scene.get(node)?.layer ?? '');
    if (m === null) return page;
    const r = rectFromPlane(m, { x: page.x, y: page.y, width: page.width, height: page.height });
    return { ...page, x: r.x, y: r.y, width: r.width, height: r.height };
  });
}

/** The page (its `Page.id`) new content at `at` goes on: the page for `at` (`pageForPoint`) when it admits
 *  an insert (`admitsChild`). When it refuses, with the pasteboard off, the nearest page to `at` that admits
 *  one; with the pasteboard on, none, since content there keeps the world position it was put at and another
 *  page would clip it away. `null` when no page takes it, when `pageForPoint` names none, and in a scene
 *  without pages: the content goes at the top of the tree. The one rule for insert and paste. With `planeOf`,
 *  each page is tested where it sits seen from the world `at` is in, carried out of its layer's plane. */
export function takingPage(
  scene: AnyScene, at: { x: number; y: number }, canDropInto?: CanDropIntoDep, planeOf?: LayerPlaneOf,
): string | null {
  const placed = placedIn(scene, planeOf);
  const first = isPaged(scene) ? pageForPoint(scene, at, placed) : null;
  const point = { x: at.x, y: at.y, width: 0, height: 0 };
  let left = placed.filter((p) => p.id !== first);
  // With the pasteboard on nothing is moved onto a page, so only the page under the point can hold it.
  if (pasteboardOn(scene)) left = [];
  for (let page: string | null | undefined = first; page != null; ) {
    const node = pageNodeOf(scene, page);
    if (node !== null && admitsChild(scene, node, [], canDropInto)) return page;
    page = pageHolding(left, point)?.id;
    left = left.filter((p) => p.id !== page);
  }
  return null;
}

/** The node an insert lands in: the one the `insertInto` dep's `into` names when
 *  it exists and admits the insert; else, in a paged scene, the page for `at`
 *  ({@link takingPage}), which with the pasteboard on is only ever the page under
 *  `at`; else null, the top of the tree. */
export function insertParent(
  scene: AnyScene | undefined,
  into: string | null | undefined,
  canDropInto?: CanDropIntoDep,
  at?: { x: number; y: number },
  planeOf?: LayerPlaneOf,
): NodeId | null {
  if (!scene) return null;
  if (into != null && scene.get(into as NodeId) !== undefined && admitsChild(scene, into as NodeId, [], canDropInto)) {
    return into as NodeId;
  }
  const page = at === undefined ? null : takingPage(scene, at, canDropInto, planeOf);
  return page === null ? null : pageNodeOf(scene, page);
}

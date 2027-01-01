import type { NodeId } from '@weasel-js/routing';
import { isPaged, pageNodeOf, placedPagesOf } from 'core/pages/pageNodes';
import { pageForPoint, pasteboardOn } from 'core/pages/pagePlacement';
import { pageHolding, type PlacedPage } from 'core/pages/pages';
import { rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import { childVerdict } from '../../interactions/actions/targets/admitsChild';
import type { ContainerRefusal } from 'core/adapters/types';
import { refusalOf } from '../../interactions/actions/previews/dropVerdict';
import type { ArrivingNode, CanDropIntoDep } from '../../interactions/actions/depTypes/layoutDeps';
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

/** One new node, nothing known of it: what an insert adds before it is built. */
export const ONE_NEW_NODE: readonly ArrivingNode[] = [{}];

/** What new content goes in: `null` for the top of the tree. With a `refusal`, a container said no and why, and the
 *  content goes nowhere. */
export interface Taker<T> {
  at: T | null;
  refusal?: ContainerRefusal;
}

/** The page (its `Page.id`) new content at `at` goes on: the page for `at` (`pageForPoint`) when it admits
 *  an insert (`childVerdict`). When it answers `false`, with the pasteboard off, the nearest page to `at` that admits
 *  one; with the pasteboard on, none, since content there keeps the world position it was put at and another
 *  page would clip it away. `null` when no page takes it, when `pageForPoint` names none, and in a scene
 *  without pages: the content goes at the top of the tree. A page that refuses with a reason ends the search: the content goes
 *  nowhere. `arriving` is what would join a page. The one rule for insert and paste. With `planeOf`,
 *  each page is tested where it sits seen from the world `at` is in, carried out of its layer's plane. */
export function takingPage(
  scene: AnyScene, at: { x: number; y: number }, canDropInto?: CanDropIntoDep, planeOf?: LayerPlaneOf,
  arriving: (page: string) => readonly ArrivingNode[] = () => ONE_NEW_NODE,
): Taker<string> {
  const placed = placedIn(scene, planeOf);
  const first = isPaged(scene) ? pageForPoint(scene, at, placed) : null;
  const point = { x: at.x, y: at.y, width: 0, height: 0 };
  let left = placed.filter((p) => p.id !== first);
  // With the pasteboard on nothing is moved onto a page, so only the page under the point can hold it.
  if (pasteboardOn(scene)) left = [];
  for (let page: string | null | undefined = first; page != null; ) {
    const node = pageNodeOf(scene, page);
    const verdict = node !== null && childVerdict(scene, node, [], canDropInto, undefined, arriving(page));
    if (verdict === true) return { at: page };
    const reason = refusalOf(verdict);
    if (reason !== null) return { at: null, refusal: { container: node as NodeId, reason } };
    page = pageHolding(left, point)?.id;
    left = left.filter((p) => p.id !== page);
  }
  return { at: null };
}

/** The container {@link insertParent} answers, or the refusal that leaves the insert nowhere to go. */
export function insertTaker(
  scene: AnyScene,
  into: string | null | undefined,
  canDropInto?: CanDropIntoDep,
  at?: { x: number; y: number },
  planeOf?: LayerPlaneOf,
  arriving: readonly ArrivingNode[] = ONE_NEW_NODE,
): Taker<NodeId> {
  if (into != null && scene.get(into as NodeId) !== undefined) {
    const verdict = childVerdict(scene, into as NodeId, [], canDropInto, undefined, arriving);
    if (verdict === true) return { at: into as NodeId };
    const reason = refusalOf(verdict);
    if (reason !== null) return { at: null, refusal: { container: into as NodeId, reason } };
  }
  if (at === undefined) return { at: null };
  const page = takingPage(scene, at, canDropInto, planeOf, () => arriving);
  return page.at === null ? { ...page, at: null } : { at: pageNodeOf(scene, page.at) };
}

/** The node an insert lands in: the one the `insertInto` dep's `into` names when
 *  it exists and admits the insert; else, in a paged scene, the page for `at`
 *  ({@link takingPage}), which with the pasteboard on is only ever the page under
 *  `at`; else null, the top of the tree. Null too where a container refuses the insert with a reason, which
 *  `insertSite` answers as `refused`. */
export function insertParent(
  scene: AnyScene | undefined,
  into: string | null | undefined,
  canDropInto?: CanDropIntoDep,
  at?: { x: number; y: number },
  planeOf?: LayerPlaneOf,
): NodeId | null {
  return scene ? insertTaker(scene, into, canDropInto, at, planeOf).at : null;
}

import { planeToPlane, rectToPlane } from 'core/viewport/parallax';
import type { Bounds } from '@weasel-js/routing';
import type { Scene } from 'core/scene/types';
import { pageNodeOf, pageRunOf } from 'core/pages/pageNodes';
import { followerLandings, homeOfPage, keepOnPage, pasteboardOn, placedPage } from 'core/pages/pagePlacement';
import { takingPage, type LayerPlaneOf } from 'canvas/deps/insertParent';
import type { ArrivingNode, CanDropIntoDep } from 'interactions/actions/depTypes/layoutDeps';
import { siteIn, type InsertSite } from '../deps/insertSite';
import type { ContainerRefusal } from 'core/adapters/types';

/** Where one pasted root lands in a paged scene, and how much further it moves, with its subtree, to get there. */
export interface PageLanding {
  site: InsertSite;
  shift: { dx: number; dy: number };
}

/** A pasted root as {@link pasteOnPages} reads it: its id, its world box where the paste leaves it, and, for
 *  one that follows others, the id of the pasted root holding each node it follows (a node the paste does not
 *  hold stays as it is, wherever it is in the scene). */
export interface PastedRoot {
  id: string;
  bounds: Bounds;
  follows?: readonly string[];
  /** What the page's `canDropInto` is told of it. */
  node?: ArrivingNode;
}

const middle = (b: Bounds) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });

/**
 * Where a paste into a paged scene puts each of `roots`, in order. A root
 * that follows others goes on the page everything it follows lands on, else
 * in the page run (`followerLandings`), a follower of a pasted follower by
 * where that one lands. The rest each go on the page an insert at a point
 * would (`takingPage`, asking `canDropInto`): a lone one's is the paste's `dropPoint`, else its
 * middle, and each of several goes by its own middle. With the pasteboard
 * off, each moves so part of it is on its page. With it on, nothing moves:
 * a root whose page refuses it goes at the top of the tree rather than on
 * another page that would clip it. A page is asked for a root along with the roots before it that landed there, and
 * one that refuses with a reason refuses the paste whole. `null` in a scene without pages.
 */
export function pasteOnPages(
  scene: Scene<unknown, string, unknown>,
  roots: readonly PastedRoot[],
  dropPoint: { x: number; y: number } | null | undefined,
  canDropInto?: CanDropIntoDep,
  planeOf?: LayerPlaneOf,
): PageLanding[] | { refusal: ContainerRefusal } | null {
  const run = pageRunOf(scene);
  if (run === null) return null;
  const lone = roots.filter((r) => r.follows === undefined).length === 1;
  const pasteboard = pasteboardOn(scene);
  const pages = new Map<string, string | null>();
  const landed = new Map<string, ArrivingNode[]>();
  for (const root of roots) {
    if (root.follows !== undefined) continue;
    const own = root.node ?? {};
    const { at, refusal } = takingPage(
      scene, lone && dropPoint ? dropPoint : middle(root.bounds), canDropInto, planeOf,
      (page) => [...landed.get(page) ?? [], own],
    );
    if (refusal) return { refusal };
    pages.set(root.id, at);
    if (at !== null) landed.set(at, [...landed.get(at) ?? [], own]);
  }
  const followerPages = followerLandings(scene, pages, roots.flatMap((root) =>
    root.follows === undefined ? [] : [{ id: root.id, dependsOn: root.follows }]));
  return roots.map((root) => {
    if (root.follows !== undefined) {
      return { site: siteIn(scene, homeOfPage(scene, followerPages.get(root.id)!)), shift: { dx: 0, dy: 0 } };
    }
    const pageId = pages.get(root.id)!;
    const page = pageId === null || pasteboard ? null : placedPage(scene, pageId);
    const parent = pageId === null ? null : pageNodeOf(scene, pageId);
    const site = siteIn(scene, parent);
    const layer = parent === null ? undefined : scene.get(parent)?.layer;
    const plane = planeOf?.(site.layer) ?? null;
    const pagePlane = layer === undefined ? null : planeOf?.(layer) ?? null;
    const map = planeToPlane(pagePlane, plane);
    const pageBounds = page && map ? rectToPlane(map, page) : page;
    const bounds = plane ? rectToPlane(plane, root.bounds) : root.bounds;
    const shift = pageBounds ? keepOnPage(pageBounds, bounds) : { dx: 0, dy: 0 };
    return {
      site,
      shift: plane ? { dx: shift.dx / plane.scale.x, dy: shift.dy / plane.scale.y } : shift,
    };
  });
}

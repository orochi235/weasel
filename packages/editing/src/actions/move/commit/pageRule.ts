import type { NodeId } from '@weasel-js/routing';
import { isFollower, keepOnPage, pasteboardOn, placedPage } from '@weasel-js/core';
import { pageAt, pageIdOf, pageNodeOf, pageOfBounds, placedPagesOf, refusalOf, sceneViewPoseAdapter, visualBoundsViaDescriptor, type DropVerdict, type PlacedPage } from '@weasel-js/core/engine';
import type { Rect } from '@weasel-js/geom';
import { draggedWorldPose, grabbedPoseAdapter } from '../delta';
import type { MoveDelta, MoveSession } from '../session';
import { worldBoundsOf, type MoveRefusal } from '../refusal';

/** Whether a container takes `roots`, with what the release already sends it. */
export type AskDrop = (parent: NodeId, roots: readonly NodeId[]) => DropVerdict;

/** A dragged root as the page rule reads it: the page it is on now, and its dragged box in world. */
export interface PageBox {
  readonly from: string | null;
  readonly bounds: Rect;
}

/**
 * The page each of `boxes` lands on for a release at `at`: the page there when its box overlaps it, else the page
 * it overlaps most, `null` off every page. Each page is asked about the boxes that would land on it and no others. One
 * that refuses is passed over by the boxes not already on it; the page at `at` refusing with a reason refuses the
 * release (`{ refused }`).
 */
export function landingPages(
  session: MoveSession, at: { x: number; y: number }, boxes: ReadonlyMap<NodeId, PageBox>, ask: AskDrop,
): Map<NodeId, PlacedPage | null> | { refused: MoveRefusal } {
  const { scene } = session;
  const placed = placedPagesOf(scene);
  const out = new Map<NodeId, PlacedPage | null>();
  const declined = new Set<string>();
  const under = pageAt(placed, at);
  const here = under === null ? [] : [...boxes].filter(([, b]) => pageOfBounds([under], b.bounds) !== null).map(([id]) => id);
  if (under !== null && here.length > 0) {
    const node = pageNodeOf(scene, under.id)!;
    const verdict = ask(node, here);
    const reason = refusalOf(verdict);
    if (reason !== null) return { refused: { id: node, bounds: worldBoundsOf(session, node), reason } };
    if (verdict === true) for (const id of here) out.set(id, under);
    else declined.add(under.id);
  }
  let left = [...boxes.keys()].filter((id) => !out.has(id));
  while (left.length > 0) {
    const arriving = new Map<PlacedPage, NodeId[]>();
    for (const id of left) {
      const { from, bounds } = boxes.get(id)!;
      const page = pageOfBounds(placed.filter((p) => p.id === from || !declined.has(p.id)), bounds);
      if (page === null || page.id === from) out.set(id, page);
      else arriving.set(page, [...(arriving.get(page) ?? []), id]);
    }
    left = [];
    for (const [page, ids] of arriving) {
      const held = [...out].filter(([, p]) => p === page).map(([id]) => id);
      if (ask(pageNodeOf(scene, page.id)!, [...held, ...ids]) === true) for (const id of ids) out.set(id, page);
      else {
        declined.add(page.id);
        left.push(...ids);
      }
    }
  }
  return out;
}

/** Where the page rule puts a dragged root. */
export interface PagePlace {
  /** The container it ends in: a page, or `null` for the top of the tree. */
  readonly into: NodeId | null;
  /** The page it lands on, `null` off every page. */
  readonly page: string | null;
  readonly shift: { readonly dx: number; readonly dy: number };
}

/**
 * Where a release at `at` puts each of `roots` that is a page's child or, with the pasteboard on, a root of the
 * scene, by where its own dragged box lands ({@link landingPages}). Off every page it goes to the top of the tree with
 * the pasteboard on, and otherwise stays in its page. With the pasteboard off, each is shifted so part of it is on its
 * page. A node following others goes where they do, so it has no place here. Empty in a scene without pages.
 */
export function pagePlaces(
  session: MoveSession, at: { x: number; y: number }, delta: MoveDelta, roots: readonly NodeId[], ask: AskDrop,
): Map<NodeId, PagePlace> | { refused: MoveRefusal } {
  const { scene } = session;
  const pasteboard = pasteboardOn(scene);
  const grabbed = grabbedPoseAdapter(session, sceneViewPoseAdapter(scene));
  const boxes = new Map<NodeId, PageBox>();
  for (const id of roots) {
    const node = scene.get(id)!;
    const { parent } = node;
    const paged = parent === null ? pasteboard : scene.get(parent)?.page !== undefined;
    if (!paged || isFollower(node)) continue;
    const bounds = visualBoundsViaDescriptor(draggedWorldPose(session, grabbed, id, delta), session.descriptorOf(id));
    boxes.set(id, { from: pageIdOf(scene, id), bounds });
  }
  const pages = landingPages(session, at, boxes, ask);
  if ('refused' in pages) return pages;
  const out = new Map<NodeId, PagePlace>();
  for (const [id, page] of pages) {
    const { from, bounds } = boxes.get(id)!;
    const keeps = pasteboard ? null : page ?? placedPage(scene, from!);
    const shift = keeps === null ? { dx: 0, dy: 0 } : keepOnPage(keeps, bounds);
    const into = page !== null ? pageNodeOf(scene, page.id) : pasteboard ? null : scene.get(id)!.parent;
    out.set(id, { into, page: page?.id ?? null, shift });
  }
  return out;
}

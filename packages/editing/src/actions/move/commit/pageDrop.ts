import { pageAt, pageOfBounds, type PlacedPage, pageNodeOf, pageIdOf, placedPagesOf, refusalOf, sceneViewPoseAdapter } from '@weasel-js/core/engine';
import type { Op, NodeId } from '@weasel-js/core';
import { isFollower, keepOnPage, pasteboardOn, placedPage, rehomedFollowers, followerMove, followerMoveOps } from '@weasel-js/core';
import { draggedWorldPose, grabbedPoseAdapter } from '../delta';
import type { MoveSession } from '../session';
import { rootTranslateOps, translateOps } from '../translate';
import { createAboveStack, landedCascadeOps, landedLocalPose, landOps, resolveDrop } from './reparent';
import * as coreOps from '@weasel-js/core/ops';
import { worldBoundsOf, type MoveRefusal } from '../refusal';

/** What a release does with one dragged root: add `shift` to the drag and, when `into` is given, move it into
 *  that container (a page, a group on one, or `null` for the top of the tree), just above `above` and onto
 *  `layer` when given. */
interface RootDrop {
  readonly into?: NodeId | null;
  readonly above?: NodeId | null;
  readonly layer?: string;
  readonly shift: { readonly dx: number; readonly dy: number };
}

const STAY: RootDrop = { shift: { dx: 0, dy: 0 } };

/** The node a release over `under` drops into on that page when the binding reparents on drop: a group on
 *  it under the pointer (`resolveDrop`), on the layer that drop gives, else `under` itself; and, when the
 *  binding lands above the node hit, that node. The refusal when that drop is refused. */
function containerOn(
  session: MoveSession,
  under: PlacedPage,
  at: { x: number; y: number },
  roots: readonly NodeId[],
): { into: NodeId; above: NodeId | null; layer?: string } | { refused: MoveRefusal } {
  const page = pageNodeOf(session.scene, under.id)!;
  const mode = session.reparentOnDrop();
  if (mode === 'off') return { into: page, above: null };
  const drop = resolveDrop(session, at, roots);
  if (drop !== null && 'refused' in drop) return drop;
  const inner = drop?.newParent ?? null;
  const above = mode === 'above' ? drop?.hitSibling ?? null : null;
  return inner !== null && pageIdOf(session.scene, inner) === under.id
    ? { into: inner, above, layer: drop!.newLayer }
    : { into: page, above: null };
}

/** The page under `at` that a release there may land on: `null` over no page or over one that refuses the
 *  drag silently, and the refusal when it refuses with a reason. */
export function pageUnder(
  session: MoveSession, placed: readonly PlacedPage[], at: { x: number; y: number }, roots?: readonly NodeId[],
): PlacedPage | null | { refused: MoveRefusal } {
  const under = pageAt(placed, at);
  if (under === null) return null;
  const pageNode = pageNodeOf(session.scene, under.id)!;
  const verdict = session.verdict(pageNode, roots);
  const reason = refusalOf(verdict);
  if (reason !== null) return { refused: { id: pageNode, bounds: worldBoundsOf(session, pageNode), reason } };
  return verdict === true ? under : null;
}

/** The page a root from page `from` lands on with its dragged world `bounds`: `under` (from
 *  {@link pageUnder}) when the box overlaps it, else the page it overlaps most among its own and those that
 *  admit it. `null` off every such page. */
export function landingPage(
  session: MoveSession, placed: readonly PlacedPage[], under: PlacedPage | null, from: string | null,
  bounds: { x: number; y: number; width: number; height: number }, roots?: readonly NodeId[],
): PlacedPage | null {
  if (under !== null && pageOfBounds([under], bounds) !== null) return under;
  const takers = placed.filter((p) => p.id === from || session.verdict(pageNodeOf(session.scene, p.id)!, roots) === true);
  return pageOfBounds(takers, bounds);
}

/**
 * Where a release at `at` puts each dragged root that is a page's child or,
 * with the pasteboard on, a root of the scene. Each root goes by where its own
 * dragged box lands: on the page under the pointer when it overlaps that page
 * (into a group there under the pointer, when the binding reparents on drop),
 * else on the page it overlaps most. Off every page it goes to the top of the
 * tree with the pasteboard on, and otherwise stays in its page. With the
 * pasteboard off, each root ending on a page is shifted so part of it is on
 * it. A page that refuses the roots silently is not landed on; a refusal with
 * a reason refuses the move (`{ refused }`). `null` when no root is either kind,
 * or none changes parent or shifts.
 */
export function pageDrops(
  session: MoveSession,
  at: { x: number; y: number },
  delta: { dx: number; dy: number },
  roots: readonly NodeId[] = session.ids,
): Map<NodeId, RootDrop> | { refused: MoveRefusal } | null {
  const { scene } = session;
  const pasteboard = pasteboardOn(scene);
  const isPage = (id: NodeId | null) => id !== null && scene.get(id)?.page !== undefined;
  const ours = roots.filter((id) => {
    const node = scene.get(id);
    if (!session.startPoses.has(id) || node === undefined) return false;
    return !isFollower(node) && (isPage(node.parent) || (pasteboard && node.parent === null));
  });
  if (ours.length === 0) return null;
  // What a page or a group on one is asked to take: the roots of these that land, or every landing root when none does.
  const oursLanding = ours.filter((id) => session.landing.includes(id));
  const asked = oursLanding.length > 0 ? oursLanding : session.landing;

  const placed = placedPagesOf(scene);
  const under = pageUnder(session, placed, at, asked);
  if (under !== null && 'refused' in under) return under;
  const site = under === null ? null : containerOn(session, under, at, asked);
  if (site !== null && 'refused' in site) return site;

  const adapter = grabbedPoseAdapter(session, sceneViewPoseAdapter(scene));
  const drops = new Map<NodeId, RootDrop>();
  for (const id of ours) {
    const parent = scene.get(id)!.parent;
    const from = parent === null ? null : pageIdOf(scene, parent);
    const bounds = session.descriptorOf(id).getBounds(draggedWorldPose(session, adapter, id, delta));
    const page = landingPage(session, placed, under, from, bounds, asked);
    let target: NodeId | null = page === null ? null : page === under ? site!.into : pageNodeOf(scene, page.id);
    let landing = page;
    if (page === null && !pasteboard) {
      target = parent;
      landing = placedPage(scene, from!);
    }
    const shift = landing !== null && !pasteboard ? keepOnPage(landing, bounds) : STAY.shift;
    const landsInSite = page !== null && page === under;
    const above = landsInSite ? site!.above : null;
    const layer = landsInSite ? site!.layer : undefined;
    if (target !== parent) drops.set(id, { into: target, shift, above, ...(layer === undefined ? {} : { layer }) });
    else if (shift.dx !== 0 || shift.dy !== 0) drops.set(id, { shift });
  }
  const landed = new Map<string, string | null>();
  for (const [id, { into }] of drops) {
    if (into !== undefined) landed.set(id, into === null ? null : pageIdOf(scene, into));
  }
  for (const [id, into] of rehomedFollowers(scene, landed)) drops.set(id, { into, shift: STAY.shift });
  return drops.size === 0 ? null : drops;
}

/** Each dragged node below one of `roots`, selected or not, keyed by that root. */
export function belowRoots(session: MoveSession, roots: ReadonlySet<NodeId>): Map<NodeId, NodeId[]> {
  const out = new Map<NodeId, NodeId[]>();
  for (const id of new Set([...session.ids, ...session.cascadeIds])) {
    let cur = session.scene.get(id)?.parent ?? null;
    while (cur !== null && !roots.has(cur)) cur = session.scene.get(cur)?.parent ?? null;
    if (cur !== null) out.set(cur, [...(out.get(cur) ?? []), id]);
  }
  return out;
}

/** The commit for `drops`: each dragged root among `roots` translated by the drag plus its shift, and moved into its new
 *  container at the world place that gives, its descendants with it. `null` when one would land in a
 *  singular frame, so the drop refuses whole. */
export function pageDropOps(
  session: MoveSession,
  drops: ReadonlyMap<NodeId, RootDrop>,
  delta: { dx: number; dy: number },
  roots: readonly NodeId[] = session.outer,
): Op[] | null {
  const { scene } = session;
  const label = session.lifecycle.label;
  const ops: Op[] = [];
  const dragged = new Set(session.ids);
  const land = createAboveStack();
  // Each parent's children as the next op will find them: a root an earlier op lands is in its new
  // parent's list and gone from every other.
  const children = new Map<NodeId | null, NodeId[]>();
  const landedIn = new Map<NodeId, NodeId | null>();
  const childrenOf = (parent: NodeId | null) => {
    if (!children.has(parent)) {
      const now = parent === null ? scene.roots : scene.childrenOf(parent);
      children.set(parent, now.filter((c) => !landedIn.has(c) || landedIn.get(c) === parent));
    }
    return children.get(parent)!;
  };
  const leave = (id: NodeId, into: NodeId | null): void => {
    landedIn.set(id, into);
    for (const [parent, list] of children) {
      const at = list.indexOf(id);
      if (parent !== into && at >= 0) list.splice(at, 1);
    }
  };
  for (const [id, drop] of drops) {
    if (dragged.has(id) || drop.into === undefined) continue;
    const move = followerMove(scene, id, drop.into);
    if (move === null) return null;
    ops.push(...followerMoveOps([move], label));
  }
  const below = belowRoots(session, new Set([...drops.keys()].filter((id) => dragged.has(id))));
  const ridden = new Set([...below.values()].flat());
  for (const id of roots) {
    if (ridden.has(id)) continue;
    const drop = drops.get(id) ?? STAY;
    const d = { dx: delta.dx + drop.shift.dx, dy: delta.dy + drop.shift.dy };
    if (drop.into === undefined) {
      ops.push(...(drops.has(id) ? translateOps(session, [id, ...below.get(id) ?? []], d) : rootTranslateOps(session, [id], d)));
      continue;
    }
    const node = scene.get(id)!;
    const layer = drop.layer ?? node.layer;
    const toIndex = land(childrenOf(drop.into), id, drop.above ?? null);
    leave(id, drop.into);
    const to = landedLocalPose(session, id, drop.into, layer, d);
    const cascade = landedCascadeOps(session, below.get(id) ?? [], drop.into, d, layer);
    if (to === null || cascade === null) return null;
    ops.push(...landOps(session, id, drop.into, toIndex, layer));
    ops.push(coreOps.setPose<unknown>({ id: id as string, from: node.pose, to, label }));
    ops.push(...cascade);
  }
  return ops;
}

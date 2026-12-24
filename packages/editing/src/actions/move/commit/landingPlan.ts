import type { NodeId } from '@weasel-js/core';
import { isFollower, rehomedFollowers } from '@weasel-js/core';
import { isPaged, pageAt, pageIdOf, placedPagesOf } from '@weasel-js/core/engine';
import type { MoveSession } from '../session';
import type { MoveRefusal } from '../refusal';
import { pagePlaces, type AskDrop, type PagePlace } from './pageRule';
import { nodeUnder, resolveDrop, type DropTarget } from './reparent';

/** What a release does with one dragged root: add `shift` to the drag and, when `into` is given, move it into
 *  that container (a page, a group, or `null` for the top of the tree), just above `above` and onto `layer`
 *  when given. */
export interface RootLanding {
  readonly into?: NodeId | null;
  readonly above?: NodeId | null;
  readonly layer?: string;
  readonly shift: { readonly dx: number; readonly dy: number };
}

/** What the source layouts decided before the rest is planned: the roots they took back, and where the ones
 *  leaving them land. */
export interface LayoutDecided {
  readonly released: ReadonlySet<NodeId>;
  readonly exits: ReadonlyMap<NodeId, RootLanding>;
}

/** Where a release puts every dragged root, decided before any op is written. */
export interface LandingPlan {
  /** The roots it does more with than translate them by the drag. */
  readonly landings: ReadonlyMap<NodeId, RootLanding>;
  /** The roots a source layout took back, which no other op writes. */
  readonly released: ReadonlySet<NodeId>;
  /** Whether the page rule moves any root to another page, or shifts one to keep it on its own. */
  readonly byPage: boolean;
}

const NOTHING_DECIDED: LayoutDecided = { released: new Set(), exits: new Map() };
const NO_SHIFT = { dx: 0, dy: 0 };

/** The page each root `landings` moves lands on, as the follower rule reads it. */
export function landedPages(session: MoveSession, landings: ReadonlyMap<NodeId, RootLanding>): Map<string, string | null> {
  const out = new Map<string, string | null>();
  for (const [id, { into }] of landings) {
    if (into !== undefined) out.set(id, into === null ? null : pageIdOf(session.scene, into));
  }
  return out;
}

/** Those of `roots` that go on to the node under the pointer: each the page rule does not place, and each it puts on the
 *  page the pointer is over, or holding the node the pointer is over in a gap between pages. A root of the scene that
 *  stays off every page goes on to it with the pointer off them too. */
function pointerRoots(
  session: MoveSession, at: { x: number; y: number }, roots: readonly NodeId[], places: ReadonlyMap<NodeId, PagePlace>,
): NodeId[] {
  if (places.size === 0) return [...roots];
  const { scene } = session;
  const over = pageAt(placedPagesOf(scene), at)?.id ?? null;
  const hit = over === null ? nodeUnder(session, at) : null;
  const pointed = over ?? (hit === null ? null : pageIdOf(scene, hit));
  return roots.filter((id) => {
    const place = places.get(id);
    if (place === undefined) return true;
    return place.page === null ? over === null && scene.get(id)!.parent === null : place.page === pointed;
  });
}

/** The landing of one root: `target` when the drop at the pointer takes it, else what the page rule says. */
function landingOf(
  session: MoveSession, id: NodeId, place: PagePlace | undefined, target: Omit<RootLanding, 'shift'> | null,
): RootLanding | undefined {
  const { scene } = session;
  const shift = place?.shift ?? NO_SHIFT;
  if (place !== undefined && place.into !== scene.get(id)!.parent) {
    // One arriving on a page goes into a group under the pointer only where that group is on the page.
    const inner = target?.into ?? null;
    return inner !== null && pageIdOf(scene, inner) === place.page ? { ...target, shift } : { into: place.into, shift };
  }
  if (target !== null) return { ...target, shift };
  return shift.dx !== 0 || shift.dy !== 0 ? { shift } : undefined;
}

/** Land each of `followers`, dragged roots that follow others, in `target` when the page the follower rule gives it,
 *  with everything in `landings` landed, is the one `target` is on, and `target` takes it. */
function landFollowers(
  session: MoveSession, followers: readonly NodeId[], target: Omit<RootLanding, 'shift'>, landings: Map<NodeId, RootLanding>, ask: AskDrop,
): void {
  const { scene } = session;
  const { into } = target;
  if (into == null || followers.length === 0) return;
  const homes = rehomedFollowers(scene, landedPages(session, landings));
  for (const id of followers) {
    if (pageIdOf(scene, homes.get(id) ?? id) !== pageIdOf(scene, into)) continue;
    if (ask(into, [id]) === true) landings.set(id, { ...target, shift: NO_SHIFT });
  }
}

/**
 * Where a release at `at` puts each dragged root the source layouts left undecided: a page's child or a pasteboard
 * root by the page rule, and one that rule leaves to the pointer, as it does any deeper node, into the node under it
 * when the binding reparents on drop. Each lands as it would dragged alone, though a container is asked about everything the
 * release sends it at once. `{ refused }` when a container one of them would land in refuses with a reason.
 */
export function planLandings(
  session: MoveSession, at: { x: number; y: number }, delta: { dx: number; dy: number }, decided: LayoutDecided = NOTHING_DECIDED,
): LandingPlan | { refused: MoveRefusal } {
  const { scene, landing } = session;
  const landings = new Map(decided.exits);
  const ask: AskDrop = (parent, roots) => {
    const sent = [...landings].filter(([, l]) => l.into === parent).map(([id]) => id);
    return session.verdict(parent, [...new Set([...sent, ...roots])].filter((id) => landing.includes(id)));
  };
  // A node removed mid-drag is skipped, as the translate commit skips it.
  const roots = session.outer.filter((id) =>
    session.startPoses.has(id) && scene.get(id) !== undefined && !decided.released.has(id) && !decided.exits.has(id));
  const paged = isPaged(scene);
  const places = paged ? pagePlaces(session, at, delta, roots, ask) : new Map<NodeId, PagePlace>();
  if ('refused' in places) return places;

  const mode = session.reparentOnDrop();
  const dropped = mode === 'off' ? []
    : pointerRoots(session, at, roots.filter((id) => landing.includes(id)), places);
  // In a paged scene a node following others may belong on another page than the rest, so it does not answer for them.
  const followers = paged ? dropped.filter((id) => isFollower(scene.get(id))) : [];
  const free = dropped.filter((id) => !followers.includes(id));
  const drop = dropped.length === 0 ? null : resolveDrop(session, at, free.length > 0 ? free : followers, ask);
  if (drop !== null && 'refused' in drop) return drop;
  const target = drop === null ? null : targetOf(drop, mode === 'above');

  const taken = new Set(free);
  for (const id of roots) {
    const to = landingOf(session, id, places.get(id), taken.has(id) ? target : null);
    if (to !== undefined) landings.set(id, to);
  }
  if (target !== null) landFollowers(session, followers, target, landings, ask);
  const byPage = [...places].some(([id, { into, shift }]) =>
    into !== scene.get(id)!.parent || shift.dx !== 0 || shift.dy !== 0);
  return { landings, released: decided.released, byPage };
}

const targetOf = (drop: DropTarget, above: boolean): Omit<RootLanding, 'shift'> =>
  ({ into: drop.newParent, above: above ? drop.hitSibling : null, layer: drop.newLayer });

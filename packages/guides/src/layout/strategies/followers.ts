import type { DropTarget, LayoutDropMember, LayoutSnap } from '@weasel-js/core';
import { keepsPicksOnFewerOffers } from '../snapTraits';

/** A place a drop member could take, and the drop target offering it. */
export interface Offer<TPose, P> {
  at: P;
  target: DropTarget<TPose>;
}

/** What `member` is offered with the places in `held` already taken. */
export type OffersFor<TPose, P> = (member: LayoutDropMember<TPose>, held: readonly P[]) => Offer<TPose, P>[];

/**
 * Where each of `followers` lands: picked in drag order by `snap` at its own
 * probe, among what `offered` gives it once `taken` and every earlier pick
 * are held. `null` when one of them is offered nothing the snap takes.
 */
export function pickFollowers<TPose, P>(
  snap: LayoutSnap<TPose>,
  followers: ReadonlyArray<LayoutDropMember<TPose>>,
  taken: readonly P[],
  offered: OffersFor<TPose, P>,
): P[] | null {
  const held = [...taken];
  const picked: P[] = [];
  for (const m of followers) {
    const offers = offered(m, held);
    const target = snap.pickTarget(offers.map((o) => o.target), m.probe);
    const offer = target && offers.find((o) => o.target === target);
    if (!offer) return null;
    held.push(offer.at);
    picked.push(offer.at);
  }
  return picked;
}

/** A landing for a whole drop: the lead's offer, and where each follower then goes. */
export interface Landing<TPose, P> {
  lead: Offer<TPose, P>;
  followers: P[];
}

/** One follower's offers with nothing held, and the place each target offers. */
interface FreeOffers<TPose, P> {
  offers: readonly Offer<TPose, P>[];
  at: Map<DropTarget<TPose>, P>;
}

/** The followers' picks among `free`, each follower's offers with nothing held, less those clashing with `taken` and
 *  every earlier pick: the picks made, and whether every follower made one. */
function pickAmong<TPose, P>(
  snap: LayoutSnap<TPose>,
  followers: ReadonlyArray<LayoutDropMember<TPose>>,
  free: ReadonlyArray<FreeOffers<TPose, P>>,
  taken: readonly P[],
  clashes: (a: P, b: P) => boolean,
): { picked: P[]; whole: boolean } {
  const held = [...taken];
  const picked: P[] = [];
  for (const [i, m] of followers.entries()) {
    const { offers, at } = free[i]!;
    const targets: DropTarget<TPose>[] = [];
    for (const o of offers) if (!held.some((h) => clashes(o.at, h))) targets.push(o.target);
    const target = snap.pickTarget(targets, m.probe);
    // Only a target it was given counts: not a copy of one, nor one of the offers held back.
    const place = target ? at.get(target) : undefined;
    if (place === undefined || held.some((h) => clashes(place, h))) return { picked, whole: false };
    held.push(place);
    picked.push(place);
  }
  return { picked, whole: true };
}

/**
 * A landing for each of the lead's offers under which every follower still lands, each follower picking, as
 * {@link pickFollowers} does, among its offers with the lead's place and the earlier picks held. `offered(m, held)`
 * must be `offered(m, [])` less the offers that `clashes` with one of `held`: each follower's offers are built once
 * and filtered for every lead. `clashes` is `null` where no two places clash, as points several members may share.
 *
 * A lead offer that clashes with none of a follower's offers takes nothing from any of them, so the picks made with
 * nothing held stand for it, under any snap. A lead that does clash is picked for again, unless the snap is one of
 * guides' own ({@link keepsPicksOnFewerOffers}), whose picks and refusals survive offers being taken away: then only
 * a lead clashing with a pick made before the followers finished, or failed, is picked for again.
 */
export function wholeDropLandings<TPose, P>(
  snap: LayoutSnap<TPose>,
  followers: ReadonlyArray<LayoutDropMember<TPose>>,
  leadOffers: readonly Offer<TPose, P>[],
  offered: OffersFor<TPose, P>,
  clashes: ((a: P, b: P) => boolean) | null,
): Landing<TPose, P>[] {
  const free = followers.map((m): FreeOffers<TPose, P> => {
    const offers = offered(m, []);
    return { offers, at: new Map(offers.map((o) => [o.target, o.at])) };
  });
  const clash = clashes ?? (() => false);
  const first = pickAmong(snap, followers, free, [], clash);
  const keeps = keepsPicksOnFewerOffers(snap);
  const out: Landing<TPose, P>[] = [];
  for (const lead of leadOffers) {
    const stands = clashes === null || (keeps
      ? !first.picked.some((p) => clash(lead.at, p))
      : !free.some(({ offers }) => offers.some((o) => clash(lead.at, o.at))));
    const got = stands ? first : pickAmong(snap, followers, free, [lead.at], clash);
    if (got.whole) out.push({ lead, followers: got.picked });
  }
  return out;
}

/** The lead's target for `landing`, its meta also naming where each follower lands, so a drop placed on it lands as
 *  offered: the follower picks it was judged on are the ones a commit makes, without picking again. */
export function landingTarget<TPose, P>(landing: Landing<TPose, P>): DropTarget<TPose> {
  const { target } = landing.lead;
  return { ...target, meta: { ...(target.meta as object), followers: landing.followers } };
}

/** Where `target`'s landing put `count` followers, when {@link landingTarget} made it. */
export function landedFollowers<P>(target: DropTarget<unknown>, count: number): P[] | undefined {
  const followers = (target.meta as { followers?: P[] } | undefined)?.followers;
  return followers?.length === count ? followers : undefined;
}

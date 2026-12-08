import type { DropTarget, LayoutDropMember, LayoutSnap } from '@weasel-js/core';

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

/**
 * A landing for each of the lead's offers under which every follower still
 * lands. The followers are picked once with nothing held for the lead, and
 * again only for a lead offer that `clashes` with one of those picks: taking
 * a place no follower picked leaves every pick as it was, for a snap that
 * picks the best of what it is offered.
 */
export function wholeDropLandings<TPose, P>(
  snap: LayoutSnap<TPose>,
  followers: ReadonlyArray<LayoutDropMember<TPose>>,
  leadOffers: readonly Offer<TPose, P>[],
  offered: OffersFor<TPose, P>,
  clashes: (a: P, b: P) => boolean,
): Landing<TPose, P>[] {
  // A follower with nowhere to go has nowhere once the lead takes a place too.
  const free = pickFollowers(snap, followers, [], offered);
  if (free === null) return [];
  const out: Landing<TPose, P>[] = [];
  for (const lead of leadOffers) {
    const picks = free.some((p) => clashes(lead.at, p)) ? pickFollowers(snap, followers, [lead.at], offered) : free;
    if (picks !== null) out.push({ lead, followers: picks });
  }
  return out;
}

/** The lead's target for `landing`, its meta also naming where each follower lands, so a drop placed on it lands as
 *  offered even under a snap whose pick among the rest changes once the lead's place is taken. */
export function landingTarget<TPose, P>(landing: Landing<TPose, P>): DropTarget<TPose> {
  const { target } = landing.lead;
  return { ...target, meta: { ...(target.meta as object), followers: landing.followers } };
}

/** Where `target`'s landing put `count` followers, when {@link landingTarget} made it. */
export function landedFollowers<P>(target: DropTarget<unknown>, count: number): P[] | undefined {
  const followers = (target.meta as { followers?: P[] } | undefined)?.followers;
  return followers?.length === count ? followers : undefined;
}

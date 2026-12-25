import type { LayoutSnap } from '@weasel-js/core';

/** Snaps whose pick from a list stays the pick from any part of the list that still holds it, and whose refusal of a
 *  list stands for every part of it. Held by identity, so a copy of one (a spread with its own `pickTarget`) is not
 *  taken for it. */
const keepsPicks = new WeakSet<object>();

/** `snap`, marked as keeping its pick, or its refusal, when offers it did not pick are taken away. */
export function keepingPicks<TPose>(snap: LayoutSnap<TPose>): LayoutSnap<TPose> {
  keepsPicks.add(snap);
  return snap;
}

/** Whether `snap` is one of guides' own that keep their pick when unpicked offers are taken away: a drop then
 *  judges each lead offer on its followers' picks from the whole list, rather than picking them again for each. */
export function keepsPicksOnFewerOffers(snap: LayoutSnap<unknown>): boolean {
  return keepsPicks.has(snap);
}

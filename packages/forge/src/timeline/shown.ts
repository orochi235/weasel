import { type Clock, shownInPass } from '@weasel-js/clock';

/** The time a story's playhead shows: the clock's origin plus how far it is into the current pass; see `shownInPass`. */
export function shownTime(clock: Clock): number {
  return shownInPass(clock);
}

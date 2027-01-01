/**
 * Commands reached that would not run, page-wide, as the keys are: whatever tells the user why
 * (ui's `ToastRegion`) hears every surface's.
 */
import { createEmitter } from '@weasel-js/registry';
import type { Action, ActionUnavailable } from './action';

/** A command that would not run, and why: what its `enabled` answered to a keystroke, or what stood in its way once it
 *  ran ({@link reportRefusal}). */
export interface Refusal {
  action: Pick<Action, 'id' | 'label'>;
  reason: ActionUnavailable;
}

const heard = createEmitter<[Refusal]>();
const noted = new WeakSet<Event>();

/**
 * Report that `e` reached `refusal`'s command and nothing ran. Listeners hear it a task later, and only if nothing
 * else on the page took the keystroke by then (`preventDefault`): another surface's dispatcher can still bind it.
 * The first refusal noted for a keystroke is the one heard.
 */
export function noteRefusal(e: Event, refusal: Refusal): void {
  if (noted.has(e)) return;
  noted.add(e);
  setTimeout(() => {
    if (!e.defaultPrevented) heard.emit(refusal);
  }, 0);
}

/** Tell the page's listeners that a command reached by a click, a menu, or a paste did nothing, and why: a container
 *  that is full, say. For one whose `enabled` could not answer, since only running it finds where it lands. */
export function reportRefusal(refusal: Refusal): void {
  heard.emit(refusal);
}

/** Hear every refusal a keystroke meets on the page, and every one reported ({@link reportRefusal}). Returns the unsubscribe. */
export function subscribeRefusals(listener: (refusal: Refusal) => void): () => void {
  return heard.subscribe(listener);
}

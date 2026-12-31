import type { ModifierState } from '@weasel-js/routing';
import { matchModifiers, type ModSpec } from '@weasel-js/gestures';

/** Whether the modifiers held are those a binding's `mods` ask for, as a click made now would be matched: what a hint
 *  of that click's outcome goes by. */
export function keysMatch(held: ModifierState, mods: ModSpec): boolean {
  return matchModifiers({ altKey: held.alt, ctrlKey: held.ctrl, metaKey: held.meta, shiftKey: held.shift }, mods);
}

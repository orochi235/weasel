/** The canvases that hear keys, so a dispatcher with no canvas leaves a key to the one holding them. */
import { createHolds } from '@weasel-js/registry';
import type { ActionsRegistry } from '../../actions/registry';

type KeyScope = Pick<ActionsRegistry, 'holdsKeys'>;

/** A canvas's keyboard channel, and the window it listens on: the only one whose keys it can take. */
export interface KeymapHolder {
  readonly win: Window;
  /** The registry it dispatches on now. */
  actions(): KeyScope;
  /** Whether it holds the keys with a keymap open that keeps `event`. */
  keeps(event: KeyboardEvent): boolean;
}

const HOLDERS = createHolds<KeymapHolder>();

export function listKeymapHolder(holder: KeymapHolder): () => void {
  return HOLDERS.hold(holder);
}

/** Whether a keymap open on a canvas that hears `win`'s keys keeps `e`. */
export function keptByHeldKeymap(e: KeyboardEvent, win: Window): boolean {
  for (const holder of HOLDERS.keys()) if (holder.win === win && holder.keeps(e)) return true;
  return false;
}

/** Whether a canvas on `actions` itself that hears `win`'s keys holds them. */
export function heldByCanvas(actions: KeyScope, win: Window): boolean {
  if (!actions.holdsKeys()) return false;
  for (const holder of HOLDERS.keys()) if (holder.win === win && holder.actions() === actions) return true;
  return false;
}

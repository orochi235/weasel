/** The canvases that hear keys, so a dispatcher with no canvas leaves a key to the one holding them. */
import { createHolds } from '@weasel-js/registry';
import type { ActionsRegistry } from '../../actions/registry';

export type KeymapOffer = 'keep' | (() => void) | undefined;

type KeyScope = Pick<ActionsRegistry, 'holdsKeys'>;

/** A canvas's keyboard channel, and the window it listens on: the only one whose keys it can take. */
export interface KeymapHolder {
  readonly win: Window;
  /** The registry it dispatches on now. */
  actions(): KeyScope;
  /** What taking the key outside this holder would affect. */
  offer(event: KeyboardEvent): KeymapOffer;
}

const HOLDERS = createHolds<KeymapHolder>();

export function listKeymapHolder(holder: KeymapHolder): () => void {
  return HOLDERS.hold(holder);
}

export function offerToHeldKeymaps(e: KeyboardEvent, win: Window): 'keep' | (() => void)[] | undefined {
  let cascades: (() => void)[] | undefined;
  for (const holder of HOLDERS.keys()) {
    if (holder.win !== win) continue;
    const offer = holder.offer(e);
    if (offer === 'keep') return offer;
    if (offer) (cascades ??= []).push(offer);
  }
  return cascades;
}

/** Whether a canvas on `actions` itself that hears `win`'s keys holds them. */
export function heldByCanvas(actions: KeyScope, win: Window): boolean {
  if (!actions.holdsKeys()) return false;
  for (const holder of HOLDERS.keys()) if (holder.win === win && holder.actions() === actions) return true;
  return false;
}

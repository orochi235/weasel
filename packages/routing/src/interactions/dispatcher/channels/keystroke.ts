/** One keydown as the input events it dispatches as, and the dispatch of both. */
import { cmdWithholdsKeyup } from './cmdKeyup';
import { noteRefusal } from '../../actions/refusal';
import { sameRoute, takeEvent, type DispatchCore } from '../dispatchCore';
import type { KeyReach } from '../dispatcherApi';
import { reserveHeldTwin } from '../heldKeyReservation';
import type { InputEvent } from '../matcher';
import { physicalKey, releaseOf } from './keysDown';
import { releaseIn, stillHeld, type HeldKey } from './overKeys';

export const codeOf = (e: KeyboardEvent): { code?: string } => (e.code ? { code: e.code } : {});

/** The `key` and `keyHeld` down events one keydown dispatches as, with `mods` for its Alt and Ctrl. */
export function keystrokeEvents(e: KeyboardEvent, mods: { altKey: boolean; ctrlKey: boolean }): { keyEv: InputEvent & { kind: 'key' }; heldEv: InputEvent } {
  const common = { key: e.key, ...codeOf(e), ...mods, metaKey: e.metaKey, shiftKey: e.shiftKey };
  return {
    keyEv: { kind: 'key', ...common, repeat: e.repeat },
    heldEv: { kind: 'keyHeld', ...common, phase: 'down' },
  };
}

/** Dispatch `e` as both `key` and `keyHeld` with `mods` for its Alt and Ctrl, noting in `held` a key-held gesture it
 *  starts. True when either was handled. */
export function pressKeystroke(
  core: Pick<DispatchCore, 'dispatch' | 'saveRoute' | 'routedView' | 'setRoutedView' | 'restoreRoute'>,
  held: Map<string, HeldKey>,
  e: KeyboardEvent,
  mods: { altKey: boolean; ctrlKey: boolean },
  reach: KeyReach,
  apple: boolean,
): boolean {
  // Both forms dispatch: each has its own gesture id and spec kind, so neither fires twice.
  const { keyEv, heldEv } = keystrokeEvents(e, mods);
  const reservation = reserveHeldTwin(keyEv, heldEv);
  const keyResult = core.dispatch(keyEv, undefined, reach, (r) => noteRefusal(e, r));

  const physical = physicalKey(e);
  const route = core.saveRoute();
  const existing = held.get(physical);
  if (existing && stillHeld(existing) && !e.repeat && !sameRoute(existing, route)) {
    held.delete(physical);
    releaseIn(core, existing, releaseOf(existing, e));
  }
  const holding = held.get(physical);
  const live = holding !== undefined && stillHeld(holding);
  const heldResult = live ? 'unhandled' : core.dispatch(heldEv, route.dispatcher, reach);
  if (heldResult === 'handled') {
    held.set(physical, { key: e.key, ...codeOf(e), withCmd: e.metaKey && cmdWithholdsKeyup(apple, e.key), ...route });
  }

  const resumed = reservation.finish?.(reservation.released);
  const handled = keyResult === 'handled' || heldResult === 'handled' || resumed === 'handled';
  if (handled) {
    takeEvent(e);
    e.preventDefault();
  }
  return handled;
}

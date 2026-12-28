/** One keydown as the input events it dispatches as, and the dispatch of both. */
import { noteRefusal } from '../../actions/refusal';
import { takeEvent, type DispatchCore } from '../dispatchCore';
import type { KeyReach } from '../dispatcherApi';
import { reserveHeldTwin } from '../heldKeyReservation';
import type { InputEvent } from '../matcher';
import { physicalKey } from './keysDown';
import type { HeldKey } from './overKeys';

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
  core: Pick<DispatchCore, 'dispatch' | 'dispatcherNow' | 'routedView'>,
  held: Map<string, HeldKey>,
  e: KeyboardEvent,
  mods: { altKey: boolean; ctrlKey: boolean },
  reach: KeyReach,
): boolean {
  // Both forms dispatch: each has its own gesture id and spec kind, so neither fires twice.
  const { keyEv, heldEv } = keystrokeEvents(e, mods);
  const reservation = reserveHeldTwin(keyEv, heldEv);
  const keyResult = core.dispatch(keyEv, undefined, reach, (r) => noteRefusal(e, r));

  // Always dispatch key-held DOWN, even on autorepeat. The dispatcher's
  // own defense returns 'handled' (no-op) when a handle is already in
  // flight for this gestureId, which both prevents start() re-invocation
  // and lets us preventDefault the repeat so the page doesn't react.
  const heldOn = core.dispatcherNow();
  const heldResult = core.dispatch(heldEv, heldOn, reach);

  if (heldResult === 'handled') {
    held.set(physicalKey(e), { key: e.key, ...codeOf(e), withCmd: e.metaKey, on: heldOn, view: core.routedView() });
  }

  const resumed = reservation.finish?.(reservation.released);
  const handled = keyResult === 'handled' || heldResult === 'handled' || resumed === 'handled';
  if (handled) {
    takeEvent(e);
    e.preventDefault();
  }
  return handled;
}

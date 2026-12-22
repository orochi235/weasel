/** Held keys following the pointer onto and off a surface, for its `over` bindings. */
import type { DispatchCore } from '../dispatchCore';
import type { Dispatcher, KeyReach } from '../dispatcherApi';
import type { InputEvent } from '../matcher';
import { keyHeldGestureId } from '../gestureIds';

/** A key down, as it went down. */
export interface DownKey {
  key: string;
  code?: string;
  /** Cmd was down with it, so its keyup may never come: Cmd's stands in for it. */
  withCmd: boolean;
  /** It went down in a text field, so only a binding declaring `inFields` may take it. */
  field?: boolean;
  /** AltGr typed its character: Ctrl and Alt held with it are part of the keystroke, not a chord. */
  altGr?: boolean;
}

/** A key down, as it went down, and the dispatcher that took it. */
export interface HeldKey extends DownKey {
  on: Dispatcher;
  /** The view `on` belongs to, which its release runs in wherever the pointer is now. */
  view: string | null;
}

/** Dispatch `ev`, a release of `down`, in the view that took the keydown. */
export function releaseIn(
  core: Pick<DispatchCore, 'dispatch' | 'routedView' | 'setRoutedView'>,
  down: HeldKey,
  ev: InputEvent,
  reach?: KeyReach,
): 'handled' | 'unhandled' {
  const routed = core.routedView();
  core.setRoutedView(down.view);
  try {
    return core.dispatch(ev, down.on, reach);
  } finally {
    core.setRoutedView(routed);
  }
}

/** Whether `down`'s gesture is still in flight: a cancel-all or tool switch may have ended it before its keyup. */
export const stillHeld = (down: HeldKey): boolean =>
  down.on.inFlight().has(keyHeldGestureId(down.key, down.code));

// Only a held key is pressed again: a `key` binding is a single press, which an
// arriving pointer does not repeat.
const OVER_ONLY: KeyReach = { held: false, over: true };

/**
 * `arrive` presses each key in `down` that no dispatcher here holds for the
 * surface's `over` bindings, adding what they take to `held`; `leave` releases
 * what they hold and drops it from `held`; `cross` moves what they hold to the view the pointer moved into.
 */
export function followPointer(
  core: Pick<DispatchCore, 'dispatch' | 'dispatcherNow' | 'routeAt' | 'routedView' | 'setRoutedView'>,
  down: ReadonlyMap<string, DownKey>,
  held: Map<string, HeldKey>,
): {
  /** The pointer came over the canvas: press the keys already held for its `over` bindings. */
  arrive: (e: PointerEvent) => void;
  /** The pointer left the canvas: release what its `over` bindings hold. */
  leave: () => void;
  /** The pointer moved over the canvas: what its `over` bindings hold in a view other than the one now under it is
   *  released there and pressed again here. */
  cross: (e: PointerEvent) => void;
} {
  /** Press the keys of `down`, or those of them named in `only`, that nothing here holds. */
  const arrive = (e: PointerEvent, only?: ReadonlySet<string>): void => {
    for (const [physical, { key, code, withCmd, field, altGr }] of down) {
      if (only && !only.has(physical)) continue;
      const holding = held.get(physical);
      if (holding !== undefined && stillHeld(holding)) continue;
      core.routeAt(e.pointerId, e.clientX, e.clientY);
      const on = core.dispatcherNow();
      const codeField = code !== undefined ? { code } : {};
      const reach = field ? { ...OVER_ONLY, field } : OVER_ONLY;
      const pressAs = (altKey: boolean, ctrlKey: boolean): boolean => core.dispatch({
        kind: 'keyHeld', key, ...codeField, phase: 'down', altKey, ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
      }, on, reach) === 'handled';
      // As the keystroke itself tried it: the chord as reported, then the character AltGr typed, with no Ctrl or Alt.
      if (pressAs(e.altKey, e.ctrlKey) || (altGr === true && pressAs(false, false))) {
        held.set(physical, { key, ...codeField, withCmd, on, view: core.routedView() });
      }
    }
  };

  /** Release what the `over` bindings hold of `which`, and drop it from `held`. */
  const release = (which: ReadonlyArray<[string, HeldKey]>): void => {
    for (const [physical, down] of which) {
      if (!stillHeld(down)) {
        held.delete(physical);
        continue;
      }
      const { key, code } = down;
      const ev: InputEvent = {
        kind: 'keyHeld', key, ...(code !== undefined ? { code } : {}), phase: 'up',
        altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
      };
      if (releaseIn(core, down, ev, OVER_ONLY) === 'handled') held.delete(physical);
    }
  };

  const cross = (e: PointerEvent): void => {
    if (held.size === 0) return;
    const routed = core.routedView();
    core.routeAt(e.pointerId, e.clientX, e.clientY);
    const on = core.dispatcherNow();
    const view = core.routedView();
    core.setRoutedView(routed);
    const away = [...held].filter(([, h]) => stillHeld(h) && (h.on !== on || h.view !== view));
    if (away.length === 0) return;
    release(away);
    // Only what an `over` binding held: the rest stays down where it went down.
    const released = new Set(away.map(([physical]) => physical).filter((physical) => !held.has(physical)));
    if (released.size > 0) arrive(e, released);
  };

  return { arrive: (e) => { arrive(e); }, leave: () => { release([...held]); }, cross };
}

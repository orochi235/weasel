import type { PointerReach } from '../pointerPresence';
/** Held keys following the pointer onto and off a surface, for its `over` bindings. */
import type { DispatchCore } from '../dispatchCore';
import type { Dispatcher, KeyReach } from '../dispatcherApi';
import type { InputEvent } from '../matcher';
import { keyHeldGestureId } from '../gestureIds';
import { inView } from './inView';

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
  return inView(core, down.view, () => core.dispatch(ev, down.on, reach));
}

/** Whether `down`'s gesture is still in flight: a cancel-all or tool switch may have ended it before its keyup. */
export const stillHeld = (down: HeldKey): boolean =>
  down.on.inFlight().has(keyHeldGestureId(down.key, down.code));

/** Whether a repeat of `down` with `reach` is its gesture's, as the dispatcher running it rules. */
export const takesRepeat = (core: Pick<DispatchCore, 'ctxNow'>, down: HeldKey, reach: KeyReach): boolean =>
  down.on.explain({
    kind: 'keyHeld', phase: 'down', key: down.key, ...(down.code !== undefined ? { code: down.code } : {}),
    altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  }, { ...core.ctxNow(), keyReach: reach }).outcome === 'handled';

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
  arrive: (e: PointerReach) => void;
  /** The pointer left the canvas: release what its `over` bindings hold. */
  leave: () => void;
  /** The pointer moved over the canvas: what its `over` bindings hold in a view other than the one now under it is
   *  released there and pressed again here. */
  cross: (e: PointerReach) => void;
} {
  let previous: { on: Dispatcher; view: string | null } | undefined;
  const route = (e: PointerReach) => {
    core.routeAt(e.pointerId, e.clientX, e.clientY);
    return { on: core.dispatcherNow(), view: core.routedView() };
  };

  const arrive = (e: PointerReach, { on, view } = route(e)): void => {
    previous = { on, view };
    for (const [physical, { key, code, withCmd, field, altGr }] of down) {
      const holding = held.get(physical);
      if (holding !== undefined && stillHeld(holding)) continue;
      core.setRoutedView(view);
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

  /** Release what the `over` bindings hold of `which`, and drop it from `held`. True when they held any. */
  const release = (which: ReadonlyArray<[string, HeldKey]>): boolean => {
    let any = false;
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
      if (releaseIn(core, down, ev, OVER_ONLY) !== 'handled') continue;
      held.delete(physical);
      any = true;
    }
    return any;
  };

  const cross = (e: PointerReach): void => {
    if (down.size === 0 && held.size === 0) {
      previous = undefined;
      return;
    }
    const routed = core.routedView();
    const next = route(e);
    const { on, view } = next;
    core.setRoutedView(routed);
    const away = [...held].filter(([, h]) => stillHeld(h) && (h.on !== on || h.view !== view));
    const crossed = previous?.on !== on || previous.view !== view;
    // A key another binding holds stays in `away` for as long as it is down, and is no reason to press the rest again.
    if (!release(away) && !crossed) return;
    try {
      arrive(e, next);
    } finally {
      core.setRoutedView(routed);
    }
  };

  return { arrive: (e) => { arrive(e); }, leave: () => { previous = undefined; release([...held]); }, cross };
}

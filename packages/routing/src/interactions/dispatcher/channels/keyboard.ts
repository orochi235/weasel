/** The keyboard channel: window keydown and keyup as `key` and `keyHeld` input. */
import { focusedElementOf } from '@weasel-js/gestures';
import { flatParentOf } from '../../elementAt';
import { focusedControlOwnsKey, isEditableTarget, typedWithAltGraph } from '../../keyHelpers';
import { noteRefusal } from '../../actions/refusal';
import { eventTaken, takeEvent, type DispatchCore } from '../dispatchCore';
import type { KeyReach } from '../dispatcherApi';
import type { InputEvent } from '../matcher';
import { keymapKeys } from './keymapKeys';
import { passOn, type TakeKey } from './keyPeers';
import { inModalOver } from './modal';
import { keysDown, physicalKey } from './keysDown';
import { followPointer, stillHeld, type DownKey } from './overKeys';

/** The `key` and `keyHeld` down events one keydown dispatches as, with `mods` for its Alt and Ctrl. */
function keystrokeEvents(e: KeyboardEvent, mods: { altKey: boolean; ctrlKey: boolean }): { keyEv: InputEvent; heldEv: InputEvent } {
  const common = { key: e.key, ...(e.code ? { code: e.code } : {}), ...mods, metaKey: e.metaKey, shiftKey: e.shiftKey };
  return {
    keyEv: { kind: 'key', ...common, repeat: e.repeat },
    heldEv: { kind: 'keyHeld', ...common, phase: 'down' },
  };
}

/** The Alt and Ctrl a keystroke reports, as pressed. */
const typedMods = (e: KeyboardEvent) => ({ altKey: e.altKey, ctrlKey: e.ctrlKey });

/** A keystroke in a text field that a binding may still take: a chord with Ctrl or Cmd, or a function key, which a field
 *  has no use for. Any other key, AltGr's included, is typing. */
const fieldChord = (e: KeyboardEvent): boolean => e.metaKey || (e.ctrlKey && !typedWithAltGraph(e)) || /^F(?:[1-9]|1\d|2[0-4])$/.test(e.key);

/** True inside an open ARIA menu, which owns every key typed in it, a shadow root's host counting as around it. */
function inMenu(t: Element | null): boolean {
  for (let el = t; el; el = flatParentOf(el)) if (el.matches('[role="menu"]')) return true;
  return false;
}

const codeOf = (e: KeyboardEvent): { code?: string } => (e.code ? { code: e.code } : {});

/** How `e` went down, for the pointer's arrival to press it again the same way. */
function downOf(e: KeyboardEvent): DownKey {
  const down: DownKey = { key: e.key, ...codeOf(e), withCmd: e.metaKey };
  if (isEditableTarget(e.target)) down.field = true;
  else if (typedWithAltGraph(e)) down.altGr = true;
  return down;
}

/**
 * `page` for a channel listening in the document's bubble phase (`keyboard: 'page'`), which lets focused handlers act
 * first: a keystroke a peer hands on while capturing waits for this channel's own listener, and goes no further if a
 * handler prevented it meanwhile.
 */
export function keyboardInput(core: DispatchCore, { page = false }: { page?: boolean } = {}): {
  onKeyDown: (e: KeyboardEvent) => void;
  /** A key came up. Heard ahead of every element, so a widget that stops the keyup still releases the key. */
  onKeyUp: (e: KeyboardEvent) => void;
  /** A keystroke the dispatcher holding the keys on this surface declined: handle it as though this one held them. */
  take: TakeKey;
  /** End every held key, as a window that lost focus must: it never delivers the keyup. */
  releaseAll: () => void;
  /** The pointer came over the canvas: press the keys already held for its `over` bindings. */
  arrive: (e: PointerEvent) => void;
  /** The pointer left the canvas: release what its `over` bindings hold. */
  leave: () => void;
  /** The pointer moved over the canvas, to where a key's `over` bindings resolve. */
  at: (e: PointerEvent) => void;
} {
  const { dispatch, dispatcherNow } = core;

  const keymaps = keymapKeys(core.keymaps);
  const keys = keysDown(core, keymaps);
  const { down: downKeys, held: heldKeys } = keys;
  // Keystrokes already offered here by a peer on the surface, which this channel's own listener leaves.
  const taken = new WeakSet<Event>();
  // Keystrokes this channel's own listener already offered its `over` bindings, which a peer's offer leaves.
  const askedOver = new WeakSet<Event>();
  // Keystrokes a peer handed on while capturing, which this page-mode channel takes when its own listener hears them.
  const owed = new WeakSet<Event>();

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Meta') keys.cmdDown();
    // A key that something focused or modal owns is not this page's to press again when the pointer arrives.
    const focused = focusedElementOf(e.target);
    if (inMenu(focused) || focusedControlOwnsKey(e) || (isEditableTarget(e.target) && !fieldChord(e))) return;
    if (inModalOver(focused, core.canvas)) return;
    // A key a focused widget handled is its own; one another surface's dispatcher took is still down.
    if (e.defaultPrevented && !eventTaken(e)) return;
    downKeys.set(physicalKey(e), downOf(e));
    if (owed.delete(e) && !e.defaultPrevented) {
      take(e);
      return;
    }
    if (e.defaultPrevented || taken.has(e)) return;
    // Every dispatcher hears keys on window. The one holding them acts, and so
    // does the one under the pointer, for its `over` bindings alone.
    const reach: KeyReach = { held: core.holdsKeys(), over: core.pointerOver() };
    if (!reach.held && !reach.over) return;
    if (reach.over) askedOver.add(e);
    consider(e, reach);
    if (reach.held && core.canvas) passOn(core.canvas, 'key', take, e);
  };

  const take: TakeKey = (e) => {
    if (page && e.eventPhase === Event.CAPTURING_PHASE) {
      owed.add(e);
      return;
    }
    taken.add(e);
    consider(e, { held: true, over: core.pointerOver() && !askedOver.has(e) });
  };

  // Where the pointer last was on the surface: what an `over` key resolves under, though a timer or another pointer
  // has routed elsewhere since.
  let pointerAt: { x: number; y: number } | null = null;
  const consider = (e: KeyboardEvent, reach: KeyReach): void => {
    if (!reach.over || pointerAt === null) {
      considerHere(e, reach);
      return;
    }
    const routed = core.routedView();
    core.routeAt(null, pointerAt.x, pointerAt.y);
    try {
      considerHere(e, reach);
    } finally {
      core.setRoutedView(routed);
    }
  };

  const considerHere = (e: KeyboardEvent, reach: KeyReach): void => {
    // Autorepeat for a key that's already engaged a key-held binding is
    // suppressed entirely — no dispatch (no trace flood) and the
    // browser default is blocked. Holding Space-for-hand otherwise
    // streamed an 'unhandled' immediate-`key` trace entry per repeat.
    // Autorepeat for a key that ISN'T held still dispatches normally,
    // so things like Cmd+= step-zoom keep auto-repeating.
    const physical = physicalKey(e);
    const holding = heldKeys.get(physical);
    // A cancel-all or tool switch may have ended its gesture: the repeat presses it again.
    if (holding !== undefined && !stillHeld(holding)) heldKeys.delete(physical);
    if (e.repeat && (heldKeys.has(physical) || keymaps.quiet(physical))) {
      takeEvent(e);
      e.preventDefault();
      return;
    }
    // In a text field only a binding declaring `inFields` hears the chord; a keymap never does, as there it is text.
    if (isEditableTarget(e.target)) {
      core.batch(() => press(e, typedMods(e), { ...reach, field: true }));
      return;
    }

    // The chord as reported comes first, so a binding that names Ctrl+Alt keeps it —
    // except in an open keymap, which would swallow it before the character typed could try. A key heard only
    // because the pointer is over this surface never reaches its keymap.
    const altGr = typedWithAltGraph(e);
    const typed = { altKey: false, ctrlKey: false };
    keymaps.press(e, physicalKey(e), () => core.batch(() => (altGr && reach.held && core.keymaps()?.innermost()
      ? press(e, typed, reach)
      : press(e, { altKey: e.altKey, ctrlKey: e.ctrlKey }, reach) || (altGr && press(e, typed, reach)))));
  };

  /** Dispatch `e` as both `key` and `keyHeld` with `mods` for its Alt and Ctrl. True when either was handled. */
  const press = (e: KeyboardEvent, mods: { altKey: boolean; ctrlKey: boolean }, reach: KeyReach): boolean => {
    // Both forms dispatch: each has its own gesture id and spec kind, so neither fires twice.
    const { keyEv, heldEv } = keystrokeEvents(e, mods);
    const keyResult = dispatch(keyEv, undefined, reach, (r) => noteRefusal(e, r));

    // Always dispatch key-held DOWN, even on autorepeat. The dispatcher's
    // own defense returns 'handled' (no-op) when a handle is already in
    // flight for this gestureId, which both prevents start() re-invocation
    // and lets us preventDefault the repeat so the page doesn't react.
    const heldOn = dispatcherNow();
    const heldResult = dispatch(heldEv, heldOn, reach);

    if (heldResult === 'handled') {
      heldKeys.set(physicalKey(e), { key: e.key, ...codeOf(e), withCmd: e.metaKey, on: heldOn, view: core.routedView() });
    }

    const handled = keyResult === 'handled' || heldResult === 'handled';
    if (handled) {
      takeEvent(e);
      e.preventDefault();
    }
    return handled;
  };

  const { arrive, leave, cross } = followPointer(core, downKeys, heldKeys);
  return {
    onKeyDown, onKeyUp: keys.up, take, releaseAll: keys.releaseAll, arrive,
    leave: () => {
      pointerAt = null;
      leave();
    },
    at: (e) => {
      pointerAt = { x: e.clientX, y: e.clientY };
      if (core.pointerOver()) cross(e);
    },
  };
}

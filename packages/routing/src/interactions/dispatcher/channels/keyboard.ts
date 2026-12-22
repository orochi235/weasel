/** The keyboard channel: window keydown and keyup as `key` and `keyHeld` input. */
import { focusedElementOf } from '@weasel-js/gestures';
import { flatParentOf } from '../../elementAt';
import { fieldChord, focusedControlOwnsKey, isEditableTarget, typedWithAltGraph } from '../../keyHelpers';
import { eventTaken, takeEvent, type DispatchCore } from '../dispatchCore';
import type { KeyReach } from '../dispatcherApi';
import { keptByHeldKeymap } from './keymapHolders';
import { keymapKeys } from './keymapKeys';
import { keptByKeymap } from '../keymapRoute';
import { bindsInKeymap } from '../predict';
import { codeOf, keystrokeEvents, pressKeystroke } from './keystroke';
import { passOn, type TakeKey } from './keyPeers';
import { inModalOver } from './modal';
import { keysDown, physicalKey } from './keysDown';
import { followPointer, stillHeld, type DownKey } from './overKeys';

/** The Alt and Ctrl a keystroke reports, as pressed. */
const TEXT_MODS = { altKey: false, ctrlKey: false };
const NONE_ENGAGED: ReadonlySet<string> = new Set();

const typedMods = (e: KeyboardEvent) => ({ altKey: e.altKey, ctrlKey: e.ctrlKey });

/** True inside an open ARIA menu, which owns every key typed in it, a shadow root's host counting as around it. */
function inMenu(t: Element | null): boolean {
  for (let el = t; el; el = flatParentOf(el)) if (el.matches('[role="menu"]')) return true;
  return false;
}

/** How `e` went down, for the pointer's arrival to press it again the same way. */
function downOf(e: KeyboardEvent): DownKey {
  const down: DownKey = { key: e.key, ...codeOf(e), withCmd: e.metaKey };
  if (isEditableTarget(e.target)) down.field = true;
  else if (typedWithAltGraph(e)) down.altGr = true;
  return down;
}

/** What the keyboard channel hands its listeners and the surface's peers. */
export interface KeyboardInput {
  keeps: (e: KeyboardEvent) => boolean;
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
}

function keyView(core: DispatchCore) {
  let pointer: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'> | null = null;
  return {
    set(e: PointerEvent): void { pointer = { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY }; },
    clear(): void { pointer = null; },
    run<T>(over: boolean, run: () => T): T {
      if (!over || pointer === null) return run();
      const routed = core.routedView();
      core.routeAt(pointer.pointerId, pointer.clientX, pointer.clientY);
      try {
        return run();
      } finally {
        core.setRoutedView(routed);
      }
    },
  };
}

/**
 * `page` for a channel listening in the document's bubble phase (`keyboard: 'page'`), which lets focused handlers act
 * first: a keystroke a peer hands on while capturing waits for this channel's own listener, and goes no further if a
 * handler prevented it meanwhile. `yieldToKeymaps` for a channel with no canvas under `yieldKeys`, which leaves a
 * keystroke to the canvas holding the keys when a keymap open there keeps it.
 */
export function keyboardInput(
  core: DispatchCore,
  { page = false, yieldToKeymaps = false }: { page?: boolean; yieldToKeymaps?: boolean } = {},
): KeyboardInput {
  const view = keyView(core);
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
    if (yieldToKeymaps && keptByHeldKeymap(e)) return;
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

  const consider = (e: KeyboardEvent, reach: KeyReach): void => {
    view.run(reach.over, () => { considerHere(e, reach); });
  };

  const quietRepeat = (e: KeyboardEvent): boolean => {
    if (!e.repeat) return false;
    const physical = physicalKey(e);
    const holding = heldKeys.get(physical);
    return (holding !== undefined && stillHeld(holding)) || keymaps.quiet(physical);
  };

  const keymapMods = (e: KeyboardEvent, held: boolean) =>
    held && core.keymaps()?.innermost() && typedWithAltGraph(e) ? TEXT_MODS : typedMods(e);

  const keeps = (e: KeyboardEvent): boolean => {
    if (!core.holdsKeys()) return false;
    const over = core.pointerOver();
    return view.run(over, () => {
      if (quietRepeat(e)) return true;
      if (isEditableTarget(e.target) || !core.keymaps()?.innermost()) return false;
      const { keyEv } = keystrokeEvents(e, keymapMods(e, true));
      const ctx = { ...core.ctxNow(), keyReach: { held: true, over } };
      return keptByKeymap(keyEv, ctx, (ev) => bindsInKeymap(ev, ctx, NONE_ENGAGED));
    });
  };

  const considerHere = (e: KeyboardEvent, reach: KeyReach): void => {
    const physical = physicalKey(e);
    const holding = heldKeys.get(physical);
    if (holding !== undefined && !stillHeld(holding)) heldKeys.delete(physical);
    if (quietRepeat(e)) {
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
    const mods = keymapMods(e, reach.held);
    keymaps.press(e, physical, () => core.batch(() =>
      press(e, mods, reach) || (mods !== TEXT_MODS && typedWithAltGraph(e) && press(e, TEXT_MODS, reach))));
  };

  const press = (e: KeyboardEvent, mods: { altKey: boolean; ctrlKey: boolean }, reach: KeyReach): boolean =>
    pressKeystroke(core, heldKeys, e, mods, reach);

  const { arrive, leave, cross } = followPointer(core, downKeys, heldKeys);
  return {
    keeps, onKeyDown, onKeyUp: keys.up, take, releaseAll: keys.releaseAll, arrive,
    leave: () => {
      view.clear();
      leave();
    },
    at: (e) => {
      view.set(e);
      if (core.pointerOver()) cross(e);
    },
  };
}

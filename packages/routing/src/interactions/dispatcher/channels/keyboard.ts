import { cmdWithholdsKeyup } from './cmdKeyup';
import type { PointerReach } from '../surface/pointerPresence';
/** The keyboard channel: window keydown and keyup as `key` and `keyHeld` input. */
import { keyOwner, pressedElementOf } from '@weasel-js/gestures';
import { isEditableTarget, typedWithAltGraph } from '../../keyHelpers';
import { eventTaken, takeEvent, type DispatchCore } from '../dispatchCore';
import type { KeyReach } from '../contract/dispatcherApi';
import { offerToHeldKeymaps, type KeymapOffer } from './keymapHolders';
import { keymapKeys } from './keymapKeys';
import { predictKeymapKey } from '../routes/keymapRoute';
import { firesInKeymap } from '../records/predict';
import { codeOf, keystrokeEvents, pressKeystroke } from './keystroke';
import { passOn, type TakeKey } from './keyPeers';
import { keysDown, physicalKey } from './keysDown';
import { followPointer, stillHeld, takesRepeat, type DownKey } from './overKeys';

/** The Alt and Ctrl a keystroke reports, as pressed. */
const TEXT_MODS = { altKey: false, ctrlKey: false };
const NONE_ENGAGED: ReadonlySet<string> = new Set();

const typedMods = (e: KeyboardEvent) => ({ altKey: e.altKey, ctrlKey: e.ctrlKey });

/** How `e` went down, for the pointer's arrival to press it again the same way. */
function downOf(e: KeyboardEvent, apple: boolean): DownKey {
  const down: DownKey = { key: e.key, ...codeOf(e), withCmd: e.metaKey && cmdWithholdsKeyup(apple, e.key) };
  if (isEditableTarget(pressedElementOf(e))) down.field = true;
  else if (typedWithAltGraph(e)) down.altGr = true;
  return down;
}

/** What the keyboard channel hands its listeners and the surface's peers. */
export interface KeyboardInput {
  offer: (e: KeyboardEvent) => KeymapOffer;
  onKeyDown: (e: KeyboardEvent) => void;
  /** A key came up. Heard ahead of every element, so a widget that stops the keyup still releases the key. */
  onKeyUp: (e: KeyboardEvent) => void;
  /** A keystroke the dispatcher holding the keys on this surface declined: handle it as though this one held them. */
  take: TakeKey;
  /** End every held key, as a window that lost focus must: it never delivers the keyup. */
  releaseAll: () => void;
  /** The pointer came over the canvas: press the keys already held for its `over` bindings. */
  arrive: (e: PointerReach) => void;
  /** The pointer left the canvas: release what its `over` bindings hold. */
  leave: () => void;
  /** The pointer moved over the canvas, to where a key's `over` bindings resolve. */
  at: (e: PointerReach) => void;
}

function keyView(core: DispatchCore, atLastPoint: <T>(run: () => T) => T) {
  let pointer: Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY'> | null = null;
  return {
    set(e: PointerReach): void { pointer = { pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY }; },
    clear(): void { pointer = null; },
    /** Run `run` in the view under the pointer, whichever bindings it asks. */
    run<T>(run: () => T): T {
      if (!core.pointerOver() || pointer === null) return atLastPoint(run);
      const routed = core.saveRoute();
      core.routeAt(pointer.pointerId, pointer.clientX, pointer.clientY);
      try {
        return run();
      } finally {
        core.restoreRoute(routed, true);
      }
    },
  };
}

/**
 * `page` for a channel listening in the document's bubble phase (`keyboard: 'page'`), which lets focused handlers act
 * first: a keystroke a peer hands on while capturing waits for that phase, and goes no further if a handler prevented
 * it meanwhile. `yieldsOn` the window a channel with no canvas under `yieldKeys` listens on: it
 * leaves a keystroke to the canvas holding the keys there when a keymap open on it keeps it.
 */
export function keyboardInput(
  core: DispatchCore,
  { page = false, first = false, yieldsOn }: { page?: boolean; first?: boolean; yieldsOn?: Window | undefined } = {},
  atLastPoint: <T>(run: () => T) => T = (run) => run(),
): KeyboardInput {
  const view = keyView(core, atLastPoint);
  const apple = core.ctxNow().apple;
  const keymaps = keymapKeys(core.keymaps, apple);
  const keys = keysDown(core, keymaps, apple);
  const { down: downKeys, held: heldKeys } = keys;
  // Keystrokes already offered here by a peer on the surface, which this channel's own listener leaves.
  const taken = new WeakSet<Event>();
  // Keystrokes this channel's own listener already offered its `over` bindings, which a peer's offer leaves.
  const askedOver = new WeakSet<Event>();

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Meta') keys.cmdDown();
    // A key that something focused or modal owns is not this page's to press again when the pointer arrives.
    if (keyOwner(e, core.canvas) === 'focus') return;
    // A key a focused widget handled is its own; one another surface's dispatcher took is still down.
    if (e.defaultPrevented && !eventTaken(e)) return;
    const physical = physicalKey(e);
    // A repeat after Shift came up reports another `key`; the press is still the one that went down.
    if (!e.repeat || !downKeys.has(physical)) downKeys.set(physical, downOf(e, apple));
    if (e.defaultPrevented || taken.has(e)) return;
    const offered = yieldsOn && offerToHeldKeymaps(e, yieldsOn);
    if (offered === 'keep') return;
    // Every dispatcher hears keys on window. The one holding them acts, and so
    // does the one under the pointer, for its `over` bindings alone.
    const reach: KeyReach = { held: core.holdsKeys(), over: core.pointerOver() };
    if (!reach.held && !reach.over) return;
    if (reach.over) askedOver.add(e);
    consider(e, reach);
    if (offered && e.defaultPrevented && eventTaken(e)) for (const cascade of offered) cascade();
    if (reach.held && core.canvas) passOn(core.canvas, 'key', take, e);
  };

  const take: TakeKey = (e) => {
    taken.add(e);
    const doc = core.canvas?.ownerDocument ?? document;
    const win = doc.defaultView;
    if (e.target !== win && e.eventPhase !== Event.NONE && !first) {
      if (page && e.eventPhase === Event.CAPTURING_PHASE) return 'waits';
      if (!page && (e.currentTarget !== win || e.eventPhase === Event.CAPTURING_PHASE)) return 'window';
    }
    if (e.defaultPrevented || keyOwner(e, core.canvas) === 'focus') return 'had';
    consider(e, { held: true, over: core.pointerOver() && !askedOver.has(e) });
    return 'had';
  };

  const consider = (e: KeyboardEvent, reach: KeyReach): void => {
    view.run(() => { considerHere(e, reach); });
  };

  /** Whether `e` repeats a key this surface already took, within the reach of what took it. A keymap's is the held keys'. */
  const quietRepeat = (e: KeyboardEvent, reach: KeyReach): boolean => {
    if (!e.repeat) return false;
    const physical = physicalKey(e);
    const holding = heldKeys.get(physical);
    return (holding !== undefined && stillHeld(holding) && takesRepeat(core, holding, reach))
      || (reach.held && !reach.field && keymaps.quiet(physical));
  };

  const keymapMods = (e: KeyboardEvent, held: boolean) =>
    held && core.keymaps()?.innermost() && typedWithAltGraph(e) ? TEXT_MODS : typedMods(e);

  const offer = (e: KeyboardEvent): KeymapOffer => {
    if (!core.holdsKeys() || keyOwner(e, core.canvas) === 'focus') return undefined;
    const over = core.pointerOver();
    const field = isEditableTarget(pressedElementOf(e));
    return view.run(() => {
      const physical = physicalKey(e);
      if (quietRepeat(e, { held: true, over, field })) return 'keep';
      const stack = core.keymaps();
      const open = stack?.innermost();
      if (field || !stack || !open) return undefined;
      const { keyEv } = keystrokeEvents(e, keymapMods(e, true));
      const ctx = { ...core.ctxNow(), keyReach: { held: true, over } };
      const route = predictKeymapKey(keyEv, ctx, (ev) => firesInKeymap(ev, ctx, NONE_ENGAGED));
      if (route === 'keep') return 'keep';
      if (route !== 'cascade') return undefined;
      const opening = stack.openings?.();
      return () => {
        if (core.keymaps() !== stack || stack.openings?.() !== opening || stack.innermost()?.id !== open.id) return;
        keymaps.press(e, physical, () => stack.batch(() => stack.cascaded()));
      };
    });
  };

  const considerHere = (e: KeyboardEvent, surfaceReach: KeyReach): void => {
    const reach = { ...surfaceReach, field: isEditableTarget(pressedElementOf(e)) };
    const physical = physicalKey(e);
    const holding = heldKeys.get(physical);
    if (holding !== undefined && !stillHeld(holding)) heldKeys.delete(physical);
    if (quietRepeat(e, reach)) {
      takeEvent(e);
      e.preventDefault();
      return;
    }
    // In a text field only a binding declaring `inFields` hears the chord; a keymap never does, as there it is text.
    if (reach.field) {
      core.batch(() => press(e, typedMods(e), reach));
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
    pressKeystroke(core, heldKeys, e, mods, reach, apple);

  const { arrive, leave, cross } = followPointer(core, downKeys, heldKeys);
  return {
    offer, onKeyDown, onKeyUp: keys.up, take, releaseAll: keys.releaseAll, arrive,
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

/**
 * How an input that starts no gesture of its own is routed while a keymap is
 * open: the innermost keymap's bindings alone first, then — depending on what
 * the input is and what the keymap's `unbound` rule says — nothing, or every
 * binding but the keymap's.
 */
import { canLongPress, isContextPress } from '@weasel-js/gestures';
import { heldKeyReservation } from '../surface/heldKeyReservation';
import type { InputEvent } from './matcher';
import type { DispatcherContext } from '../contract/dispatcherApi';
import { capabilitiesAllowed, type CapabilityTag } from '@weasel-js/modes';
import { liveScope } from '../../../contributions/eligibility';
import { DEFAULT_KEYMAP_UNBOUND } from '../../../kitSettings';
import type { KeymapStack, OpenKeymap } from '../../../keymaps/keymapStack';

type Outcome = 'handled' | 'unhandled';

/** What the router asks of the dispatcher. */
export interface KeymapPasses {
  /** Run `ctx` with `keymapPass` set to `pass`, or, `unclaimed`, the bindings that pass's exclusive claim barred. */
  run(pass: 'only' | 'none', event: InputEvent, unclaimed?: boolean): Outcome;
  /** Whether a pass run so far passed an exclusive claim on the input on. Absent in a prediction, which runs nothing. */
  claimPassed?(): boolean;
  /** Whether any binding of the innermost keymap matches `event`, without running one. */
  binds(event: InputEvent): boolean;
  /** Whether a binding of the innermost keymap would fire on `event` now, its gates asked, without running one. */
  fires(event: InputEvent): boolean;
  /** Offer Escape to gestures in flight and report whether any ended. */
  cancelGesture(offer: () => void): boolean;
  /** Route without closing a keymap or noting what it saw: a prediction of what a dispatch would do. */
  quiet?: boolean;
  /** A keyboard-channel prediction for a keystroke whose held twin has yet to be made. */
  pairedKey?: boolean;
  onCascade?: () => void;
}

type Effects = Pick<KeymapStack, 'closeAll' | 'closeInnermost' | 'inputSeen' | 'swallowed' | 'spent' | 'cascaded'>;

const NO_EFFECTS: Effects = {
  closeAll: () => {}, closeInnermost: () => {}, inputSeen: () => {}, swallowed: () => {}, spent: () => {},
  cascaded: () => {},
};

const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);

/** Pointer input the recognizer has resolved a press into: the next stroke. */
const STROKES: ReadonlySet<InputEvent['kind']> = new Set([
  'click', 'doubleclick', 'longpress', 'contextmenu', 'multitouch', 'multitouchtap',
] as const);

const isPlainEscape = (e: InputEvent): boolean =>
  e.kind === 'key' && e.key === 'Escape' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

/** What an eager primary press may still become. */
function settlesInto(press: InputEvent & { kind: 'pointerdown' }, apple: boolean): readonly InputEvent['kind'][] {
  if (press.pointerType === undefined || canLongPress(press.pointerType)) {
    return ['click', 'doubleclick', 'longpress', 'contextmenu'];
  }
  return isContextPress({ button: 0, ctrlKey: press.ctrlKey }, apple)
    ? ['click', 'doubleclick', 'contextmenu'] : ['click', 'doubleclick'];
}

/** `event` as the `kind` a press or click may yet settle into, for asking whether the keymap binds it. A double click
 *  lands on the body the press says one would, as the recognizer's does. */
function settled(event: InputEvent & { kind: 'pointerdown' | 'click' }, kind: InputEvent['kind']): InputEvent {
  const { doubleClickBody, ...rest } = event;
  if (kind !== 'doubleclick' || doubleClickBody === undefined) return { ...rest, kind } as InputEvent;
  const { bodyTarget: _bodyTarget, bodyKind: _bodyKind, ...unbodied } = rest;
  return { ...unbodied, kind, ...doubleClickBody } as InputEvent;
}

/** Whether the keymap `id` names is still installed as a keymap and allowed by the active mode. */
function stillLive(id: string, ctx: DispatcherContext): boolean {
  const entry = ctx.entriesById.get(id);
  if (!entry?.eligibility.keymap) return false;
  const allowed = ctx.getRuleCtx?.()?.allowedCapabilities;
  const allows = allowed ? (tags: readonly CapabilityTag[]) => capabilitiesAllowed(allowed, tags) : undefined;
  return liveScope(id, entry.eligibility, { focusedId: null, openKeymap: id, ...(allows ? { allows } : {}) }) !== null;
}

/** Whether a primary press needs a session to reach an open keymap binding. */
export function reservesKeymapPress(
  press: InputEvent & { kind: 'pointerdown' }, ctx: DispatcherContext, binds: KeymapPasses['binds'],
): boolean {
  const open = ctx.keymaps?.innermost();
  return !!open && stillLive(open.id, ctx) && bindsSettlingPress(press, ctx, binds);
}

function bindsSettlingPress(
  press: InputEvent & { kind: 'pointerdown' }, ctx: DispatcherContext, binds: KeymapPasses['binds'],
): boolean {
  return settlesInto(press, ctx.apple).some((kind) => binds(settled(press, kind)));
}

/** The keymap pass an input was routed under, and the keymap whose bindings that pass reached: the innermost open,
 *  or none for the `'none'` pass. */
export interface KeymapRouted {
  keymapPass: DispatcherContext['keymapPass'];
  keymap: OpenKeymap | null;
}

export function keymapRoutedOf(ctx: DispatcherContext): KeymapRouted {
  return { keymapPass: ctx.keymapPass, keymap: ctx.keymapPass === 'none' ? null : ctx.keymaps?.innermost() ?? null };
}

/** `ctx` routing under `routed` again, its keymap the innermost whether it has closed or been covered since. */
export function routedAgain(ctx: DispatcherContext, routed: KeymapRouted): DispatcherContext {
  const { keymapPass, keymap } = routed;
  const keymaps = ctx.keymaps ? { ...ctx.keymaps, innermost: () => keymap } : undefined;
  return { ...ctx, ...(keymapPass ? { keymapPass } : {}), ...(keymaps ? { keymaps } : {}) };
}

/** Route `event` through the open keymaps, or `undefined` when none is open. */
export function routeThroughKeymap(
  event: InputEvent,
  ctx: DispatcherContext,
  passes: KeymapPasses,
): Outcome | undefined {
  const stack = ctx.keymaps;
  const open = stack?.innermost();
  if (!stack || !open || event.kind === 'hover') return undefined;
  const effects = passes.quiet ? NO_EFFECTS : stack;
  const isKey = event.kind === 'key' || event.kind === 'keyHeld';
  // A chord typed in a text field is never a keymap's, and closes nothing.
  if (isKey && ctx.keyReach?.field) return passes.run('none', event);
  // A key this surface hears only because the pointer is over it belongs to whoever holds the keys, and so does the
  // keymap: only the bindings outside it hear it.
  if (isKey && ctx.keyReach && !ctx.keyReach.held) return passes.run('none', event);
  if (!stillLive(open.id, ctx)) {
    effects.closeAll();
    return undefined;
  }

  // The other half of a keystroke the keymap already ruled on.
  const verdict = stack.verdict();
  if (verdict === 'taken') return 'unhandled';
  if (verdict === 'cascaded') return passes.run('none', event);

  if (isPlainEscape(event)) {
    if (passes.cancelGesture(() => { passes.run('none', event); })) {
      effects.spent();
      return 'handled';
    }
    effects.closeInnermost();
    return 'handled';
  }

  if (passes.run('only', event) === 'handled') {
    effects.inputSeen();
    return 'handled';
  }

  if (isKey) {
    const reservation = heldKeyReservation(event);
    // A held binding gets first refusal on both halves of the keystroke.
    if (event.kind === 'key' && (reservation || passes.pairedKey) && passes.fires({ ...event, kind: 'keyHeld', phase: 'down' })) {
      if (reservation && !passes.quiet) reservation.withheld = true;
      return 'unhandled';
    }
    // A bare modifier, a Ctrl or Cmd chord, and Tab go on as usual and close nothing.
    const goesOn = MODIFIER_KEYS.has(event.key) || event.ctrlKey || event.metaKey || event.key === 'Tab';
    const entry = ctx.entriesById.get(open.id)?.eligibility.keymap;
    const own = typeof entry === 'object' ? entry.unbound : undefined;
    if (!goesOn && (own ?? ctx.leaderUnbound ?? DEFAULT_KEYMAP_UNBOUND) === 'modal') {
      effects.swallowed();
      return 'handled';
    }
    if (reservation?.withheld && !passes.quiet) reservation.released = true;
    if (goesOn) return passes.run('none', event);
    passes.onCascade?.();
    effects.cascaded();
    return passes.run('none', event);
  }

  // Only the eager press can still produce a click or hold.
  if (event.kind === 'pointerdown' && event.stage === 'press' && bindsSettlingPress(event, ctx, passes.binds)) {
    return 'unhandled';
  }

  const openings = stack.openings?.();
  let outcome = passes.run('none', event);
  if (outcome === 'unhandled' && passes.claimPassed?.()) {
    if (passes.run('only', event, true) === 'handled') {
      effects.inputSeen();
      return 'handled';
    }
    outcome = passes.run('none', event, true);
  }
  const sameLevel = stack.innermost()?.id === open.id && stack.openings?.() === openings;
  const stroke = STROKES.has(event.kind) || (event.kind === 'pointerdown' && outcome === 'handled');
  // A click the keymap passes on may be the first of a double click it binds, and a long-press nothing took is
  // followed by the context menu the recognizer falls back to.
  const firstOfDouble = sameLevel && event.kind === 'click' && passes.binds(settled(event, 'doubleclick'));
  const fallsBack = sameLevel && event.kind === 'longpress' && outcome === 'unhandled'
    && passes.binds({ ...event, kind: 'contextmenu' });
  // Past the keymaps: a leader it ran opens its keymap in place of the tapped ones it went past.
  if (stroke && !firstOfDouble && !fallsBack) effects.inputSeen(true);
  return outcome;
}

/** Predict whether a keyboard channel keeps the key, cascades on it, or passes it without changing its keymap. */
export function predictKeymapKey(
  event: InputEvent & { kind: 'key' }, ctx: DispatcherContext, fires: (event: InputEvent) => boolean,
): 'keep' | 'cascade' | 'pass' {
  let passedOn = false;
  let cascade = false;
  const outcome = routeThroughKeymap(event, ctx, {
    run: (pass, ev) => {
      if (pass === 'none') passedOn = true;
      return pass === 'only' && fires(ev) ? 'handled' : 'unhandled';
    },
    binds: fires,
    fires,
    cancelGesture: () => false,
    quiet: true,
    pairedKey: true,
    onCascade: () => { cascade = true; },
  });
  if (outcome !== undefined && !passedOn) return 'keep';
  return cascade ? 'cascade' : 'pass';
}

import { isContextPress, isPrimaryPress } from '@weasel-js/gestures';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import type { ControlEdits, Edit } from '@weasel-js/ui-input';
import { markPressed } from './pressedRanges';

/** The keys a native range steps its value on. */
export const VALUE_KEYS: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);

/** What the range is as last rendered: where the native thumb draws its value, whether that value stands for one
 *  (`mixed`), whether it is held, and whether it reports edits at all. */
export interface RangeNow {
  drawn: number;
  mixed: boolean;
  held: boolean;
  reports: boolean;
}

export interface RangeSession {
  el: HTMLInputElement;
  /** Puts the session's listeners on its input, and returns their removal. */
  listen: () => () => void;
  /** Cancels an open edit and lets go of the press. */
  end: () => void;
  /** The range became held, or stopped being held. Held, a press is dead from now to its release; either way the
   *  pressed mark follows. */
  hold: (held: boolean) => void;
  /** Whether `ev`, an `input` or a `change` of the input, belongs to a canceled press, so the caller hears none of it. */
  mutes: (ev: Event) => boolean;
}

/**
 * A press, decided once when it lands and the one answer for its whole life, whatever props arrive meanwhile. `live`
 * can edit, and claims Escape. `plain` is a range with no edit callbacks, which has nothing to cancel and reports
 * through the native events alone, so callbacks that arrive mid-press open no edit. `dead` edits nothing, and reaches
 * none of the caller's input handlers, until its release: one on a held range, one the range became held under,
 * `plain` included, or one canceled while the browser drags on. `known` is whether its button is known to be down,
 * which a window blur ends.
 */
interface Press {
  kind: 'live' | 'plain' | 'dead';
  known: boolean;
  down: PointerEvent;
  session: PointerSession;
}

/** The open edit and the press of one input. */
export function createRangeSession(el: HTMLInputElement, edits: ControlEdits<number>, now: () => RangeNow): RangeSession {
  let edit: Edit<number> | null = null;
  let press: Press | null = null;
  // How the last press ended, while the `change` a browser fires after a release, with no input between, may follow:
  // that drag's echo and not an edit of its own, whatever value the input holds by then. `plain`'s reaches the
  // caller's native handlers and opens no edit.
  let echo: 'kept' | 'canceled' | 'plain' | null = null;
  const inPlace = createInPlace(el, edits, now, () => edit === null);
  const swallowed = new WeakSet<Event>();
  const swallows = (type: string) => press?.kind === 'dead' || (type === 'change' && echo === 'canceled');
  const start = () => {
    const { drawn, mixed } = now();
    return { drawn, mixed };
  };

  // The edit is let go of before the caller hears of it, so a caller that unmounts the range from its callback finds
  // nothing left to end.
  const commit = (): void => {
    const open = edit;
    edit = null;
    open?.commit();
  };
  const cancel = (): void => {
    const open = edit;
    edit = null;
    open?.cancel();
  };
  const onInput = (ev: Event): void => {
    echo = null;
    inPlace.disarm();
    if (swallows(ev.type)) { swallowed.add(ev); return; }
    if (press?.kind === 'plain') return;
    if (edit?.open === false && press === null) edit = null;
    edit ??= edits.begin(undefined, start());
    edit?.input(Number(el.value));
  };
  const onChange = (ev: Event): void => {
    if (swallows(ev.type)) { swallowed.add(ev); echo = null; return; }
    if (edit === null) {
      const was = echo;
      echo = null;
      if (was !== null || Number(el.value) === now().drawn) return;
      onInput(ev);
    } else if (!edit.open && press !== null) return;
    commit();
  };

  /** The press is over: at its release, where `kept`, or lost. */
  const letGo = (kept: boolean): void => {
    const was = press;
    press = null;
    was?.session.cancel();
    markPressed(el, false);
    if (was === null) return;
    const live = was.kind === 'live';
    if (was.kind === 'plain') echo = 'plain';
    else echo = edit !== null || was.kind === 'dead' ? (kept && live ? 'kept' : 'canceled') : null;
    if (kept && live && edit === null) inPlace.armClick();
    if (kept) commit();
    else cancel();
  };
  /** The press, which could edit, is dead from now to its release: Escape, a window blur, or a hold. It moves to its
   *  next state, session and mark, before the edit is canceled, so an unmount from `onValueCancel` tears that down. */
  const deaden = (known: boolean): void => {
    const was = press;
    if (was === null) return;
    press = null;
    was.session.cancel();
    echo = null;
    const open = edit;
    edit = null;
    track(was.down, 'dead', known);
    open?.cancel();
  };
  /** Follows the press `down` to its release, as `kind`. Uncaptured, as the browser runs the drag and holds the pointer. */
  const track = (down: PointerEvent, kind: Press['kind'], known: boolean): void => {
    const self = { kind, known, down } as Press;
    const mine = (fn: () => void) => () => { if (press === self) fn(); };
    self.session = openPointerSession(el, down, {
      onEnd: mine(() => letGo(kind === 'live')),
      onCancel: (reason) => mine(() => {
        // Its release is what makes the range live again; after a blur the button may already be up.
        if (reason === 'escape' && kind === 'live') deaden(true);
        else if (reason === 'blur' && kind !== 'plain') deaden(false);
        else letGo(false);
      })(),
    }, { capture: false, escape: kind === 'live', blur: known });
    press = self;
    mark();
  };
  /** The pressed mark: a press whose button is known to be down, on a range not held now. */
  const mark = (held = now().held): void => {
    markPressed(el, press !== null && press.known && !held);
  };

  /** A press whose button may be up, after a window blur, is let go of as canceled by the next press or value key,
   *  which then takes its normal path. A known press stays in charge. */
  const recover = (): void => {
    if (press === null || press.known) return;
    letGo(false);
    echo = null;
  };
  const onPress = (ev: PointerEvent): void => {
    // A press that opens the context menu drags nothing, and a second pointer leaves a known first in charge.
    if (!isPrimaryPress(ev) || isContextPress(ev)) return;
    recover();
    if (press !== null) return;
    inPlace.disarm();
    // The last press's canceled echo is not this one's.
    echo = null;
    const { held, reports } = now();
    track(ev, held ? 'dead' : reports ? 'live' : 'plain', true);
  };
  // Capture taken by another element ends the browser's drag; the native thumb's own, inside the input, does not.
  const onTaken = (ev: PointerEvent): void => {
    if (press?.session.pointerId === ev.pointerId && !ev.composedPath().includes(el)) letGo(false);
  };
  const onKey = (ev: KeyboardEvent): void => {
    if (!VALUE_KEYS.has(ev.key)) return;
    recover();
    if (press === null) inPlace.keyDown(ev);
    // The browser would step the value under the drag.
    else ev.preventDefault();
  };
  // A blur through a pointer drag (focus moved by a script) leaves the drag to end at its release.
  const onBlur = (): void => {
    if (press === null) commit();
  };
  const listeners = { input: onInput, change: onChange, pointerdown: onPress, click: inPlace.onClick, keydown: onKey, keyup: inPlace.onKeyUp, blur: onBlur } as const;
  const listen = () => {
    const doc = el.ownerDocument;
    for (const [type, fn] of Object.entries(listeners)) el.addEventListener(type, fn as EventListener);
    doc.addEventListener('gotpointercapture', onTaken, true);
    return () => {
      for (const [type, fn] of Object.entries(listeners)) el.removeEventListener(type, fn as EventListener);
      doc.removeEventListener('gotpointercapture', onTaken, true);
    };
  };
  const end = (): void => {
    letGo(false);
    cancel();
    inPlace.disarm();
  };
  const hold = (held: boolean): void => {
    if (held && press !== null && press.kind !== 'dead') deaden(press.known);
    mark(held);
  };
  const mutes = (ev: Event) => swallowed.has(ev) || swallows(ev.type);
  return { el, listen, end, hold, mutes };
}

/**
 * The edits an unset range makes where the thumb already sits, which the browser sends no value event for: the `click`
 * of a press released with none, and a value key that cannot move the thumb (Home at `min`), at its keyup. `idle`
 * answers whether no edit is open.
 */
function createInPlace(el: HTMLInputElement, edits: ControlEdits<number>, now: () => RangeNow, idle: () => boolean) {
  let clickCommits = false;
  let keyed: KeyboardEvent | null = null;
  const commit = (): void => {
    const { drawn, mixed, held } = now();
    if (idle() && mixed && !held) edits.begin(undefined, { drawn, mixed })?.commit(Number(el.value));
  };
  return {
    /** The press just released sent no value event, so its click commits. */
    armClick: () => { clickCommits = true; },
    /** A value event came, or a new press: nothing is pending. */
    disarm: () => { clickCommits = false; keyed = null; },
    keyDown: (ev: KeyboardEvent) => { keyed = ev; },
    onClick: (): void => {
      if (!clickCommits) return;
      clickCommits = false;
      commit();
    },
    onKeyUp: (): void => {
      const was = keyed;
      keyed = null;
      if (was !== null && !was.defaultPrevented) commit();
    },
  };
}

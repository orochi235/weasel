import { isContextPress, isPrimaryPress } from '@weasel-js/gestures';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import type { ControlEdits, Edit } from '@weasel-js/ui-input';
import { watchStyled } from '../../watchStyled';
import { markPressed } from './pressedRanges';

/** The keys a native range steps its value on. */
export const VALUE_KEYS: ReadonlySet<string> = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);

/** What the range is as last rendered: where the native thumb draws its value, whether that value stands for one
 *  (`mixed`), whether it is held, and whether it reports edits at all. */
export interface RangeNow {
  drawn: number;
  thumb: (value: number) => number;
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
  hold: () => void;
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
  startedHeld: boolean;
  sawValue: boolean;
  down: PointerEvent;
  /** The press's compatibility `mousedown`, if one came. */
  mouse: MouseEvent | null;
  session: PointerSession;
}

function vetoed(press: Pick<Press, 'down' | 'mouse'>): boolean {
  return press.down.defaultPrevented || press.mouse?.defaultPrevented === true;
}

const isShadowRoot = (node: Node): node is ShadowRoot => node.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in node;

/** The open edit and the press of one input. */
export function createRangeSession(el: HTMLInputElement, edits: ControlEdits<number>, now: () => RangeNow): RangeSession {
  let edit: Edit<number> | null = null;
  let press: Press | null = null;
  let released: Press | null = null;
  let releaseEcho = false;
  const held = () => now().held || el.matches(':disabled');
  const inPlace = createInPlace(el, edits, now, () => edit === null, held);
  const swallowed = new WeakSet<Event>();
  let stopWatching: (() => void) | undefined;
  const syncWatch = (): void => {
    if (press !== null || edit !== null || inPlace.pending()) {
      stopWatching ??= watchStyled(el, hold);
    } else {
      stopWatching?.();
      stopWatching = undefined;
    }
  };
  // The shadow hosts the range sits in, as `listen` last found them.
  const hosts = new Set<Element>();
  const swallows = (type: string) => {
    if (type === 'input' || type === 'change') {
      return held() || press?.kind === 'dead' || (releaseEcho && released?.kind === 'dead' && (type === 'change' || !released.sawValue));
    }
    return (press ?? released)?.startedHeld === true;
  };
  const start = () => {
    const { drawn, mixed } = now();
    return { drawn, mixed };
  };

  // The edit is let go of before the caller hears of it, so a caller that unmounts the range from its callback finds
  // nothing left to end.
  const commit = (): void => {
    const open = edit;
    edit = null;
    if (held()) { open?.cancel(); return; }
    if (open?.open) {
      const value = open.now();
      const final = now().thumb(value);
      if (Object.is(final, value)) open.commit();
      else open.commit(final);
    }
  };
  const cancel = (): void => {
    const open = edit;
    edit = null;
    open?.cancel();
  };
  const onInput = (ev: Event): void => {
    inPlace.disarm();
    if (swallows(ev.type)) { swallowed.add(ev); return; }
    released = null;
    if (press !== null) press.sawValue = true;
    if (press?.kind === 'plain') return;
    if (edit?.open === false && press === null) edit = null;
    edit ??= edits.begin(undefined, start());
    edit?.input(Number(el.value));
  };
  const onChange = (ev: Event): void => {
    if (swallows(ev.type)) {
      swallowed.add(ev);
      if (press === null) releaseEcho = false;
      return;
    }
    if (press !== null) {
      press.sawValue = true;
      if (press.kind === 'plain') return;
    }
    if (edit === null) {
      const echo = releaseEcho && released?.sawValue;
      releaseEcho = false;
      if (echo || Number(el.value) === now().drawn) return;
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
    kept &&= !held();
    if (!kept && live) was.kind = 'dead';
    released = was;
    releaseEcho = true;
    if (kept && live && !was.sawValue) inPlace.armClick(was.down, was.mouse);
    if (kept && was.kind === 'live') commit();
    else cancel();
    syncWatch();
  };
  /** The press, which could edit, is dead from now to its release: Escape, a window blur, or a hold. It moves to its
   *  next state, session and mark, before the edit is canceled, so an unmount from `onValueCancel` tears that down. */
  const deaden = (known: boolean): void => {
    const was = press;
    if (was === null) return;
    press = null;
    was.session.cancel();
    released = null;
    const open = edit;
    edit = null;
    track(was.down, 'dead', known, was);
    open?.cancel();
  };
  /** Follows the press `down` to its release, as `kind`. Uncaptured, as the browser runs the drag and holds the pointer. */
  const track = (down: PointerEvent, kind: Press['kind'], known: boolean, previous?: Press): void => {
    const self = {
      kind, known, down, mouse: previous?.mouse ?? null,
      startedHeld: previous?.startedHeld ?? kind === 'dead',
      sawValue: previous?.sawValue ?? false,
    } as Press;
    const mine = (fn: () => void) => () => { if (press === self) fn(); };
    self.session = openPointerSession(el, down, {
      onEnd: mine(() => letGo(kind === 'live')),
      onCancel: (reason) => mine(() => {
        // Its release is what makes the range live again; after a blur the button may already be up.
        if (reason === 'escape' && kind === 'live') deaden(true);
        else if (reason === 'blur' && kind !== 'plain') deaden(false);
        else letGo(false);
      })(),
    }, { capture: false, escape: kind === 'live' && (() => self.sawValue || !vetoed(self)), blur: known });
    press = self;
    mark();
  };
  /** The pressed mark: a press whose button is known to be down, on a range not held now. */
  const mark = (): void => {
    markPressed(el, press !== null && press.known && !held());
  };

  /** A press whose button may be up, after a window blur, is let go of as canceled by the next press or value key,
   *  which then takes its normal path. A known press stays in charge. */
  const recover = (): void => {
    if (press === null || press.known) return;
    letGo(false);
    released = null;
  };
  const onPress = (ev: PointerEvent): void => {
    // A press that opens the context menu drags nothing, and a second pointer leaves a known first in charge.
    if (!isPrimaryPress(ev) || isContextPress(ev)) return;
    recover();
    if (press !== null) return;
    inPlace.disarm();
    released = null;
    const { reports } = now();
    track(ev, held() ? 'dead' : reports ? 'live' : 'plain', true);
  };
  // Capture taken by another element ends the browser's drag; the native thumb's own, inside the input, does not. Heard
  // on every root from the range's own out to the document, since a closed shadow root hides the range from the
  // paths outside it: where the capture's target is a host the range sits in, that root cannot tell, and leaves it to
  // the roots inside unless the host itself holds the capture.
  const onTaken = (ev: PointerEvent): void => {
    if (press?.session.pointerId !== ev.pointerId || ev.composedPath().includes(el)) return;
    const at = ev.target as Element | null;
    if (at !== null && hosts.has(at) && at.hasPointerCapture?.(ev.pointerId) !== true) return;
    letGo(false);
  };
  const onKey = (ev: KeyboardEvent): void => {
    // A key after a release is not that release's click.
    inPlace.dropClick();
    if (!VALUE_KEYS.has(ev.key)) return;
    released = null;
    recover();
    if (press === null || (!press.sawValue && vetoed(press))) inPlace.keyDown(ev);
    // The browser would step the value under the drag.
    else ev.preventDefault();
  };
  const onMouseDown = (ev: MouseEvent): void => {
    if (press !== null && press.mouse === null) press.mouse = ev;
  };
  // A blur through a pointer drag (focus moved by a script) leaves the drag to end at its release; a key step
  // waiting on its keyup is left unfinished.
  const onBlur = (): void => {
    inPlace.dropKey();
    released = null;
    if (press === null) commit();
  };
  const onClick = (ev: MouseEvent): void => {
    const was = released;
    if (was !== null && ev.detail !== 0) {
      if (swallows(ev.type)) swallowed.add(ev);
      // The browser may deliver the tap's value events after its click.
      was.startedHeld = false;
    }
    inPlace.onClick(ev);
  };
  const listeners = {
    input: onInput, change: onChange, pointerdown: onPress, mousedown: onMouseDown, click: onClick, keydown: onKey,
    keyup: inPlace.onKeyUp, blur: onBlur,
  } as const;
  const listen = () => {
    // The shadow roots the range sits in, innermost first, then its document.
    const roots: Node[] = [];
    hosts.clear();
    for (let root = el.getRootNode(); isShadowRoot(root); root = root.host.getRootNode()) {
      roots.push(root);
      hosts.add(root.host);
    }
    roots.push(el.ownerDocument);
    const bound = Object.entries(listeners).map(([type, fn]) => {
      const listen: EventListener = (ev) => {
        (fn as EventListener)(ev);
        syncWatch();
      };
      el.addEventListener(type, listen);
      return { type, listen };
    });
    for (const root of roots) root.addEventListener('gotpointercapture', onTaken as EventListener, true);
    syncWatch();
    return () => {
      stopWatching?.();
      stopWatching = undefined;
      for (const { type, listen } of bound) el.removeEventListener(type, listen);
      for (const root of roots) root.removeEventListener('gotpointercapture', onTaken as EventListener, true);
    };
  };
  const end = (): void => {
    letGo(false);
    cancel();
    inPlace.disarm();
  };
  const hold = (): void => {
    if (held()) {
      inPlace.disarm();
      if (press !== null && press.kind !== 'dead') deaden(press.known);
      else cancel();
    }
    mark();
    syncWatch();
  };
  const mutes = (ev: Event) => swallowed.has(ev) || swallows(ev.type);
  return { el, listen, end, hold, mutes };
}

/**
 * The edits an unset range makes where the thumb already sits, which the browser sends no value event for: the `click`
 * of a press released with none, and a value key that cannot move the thumb (Home at `min`), at its keyup. Each is
 * pending on the input sequence that armed it, and only that sequence's own completion commits it: the click of that
 * release, unless the press was vetoed, and the keyup of that key. `idle` answers whether no edit is open.
 */
function createInPlace(el: HTMLInputElement, edits: ControlEdits<number>, now: () => RangeNow, idle: () => boolean, held: () => boolean) {
  let clicked: { down: PointerEvent; mouse: MouseEvent | null; stop: () => void } | null = null;
  const keyed = new Map<string, KeyboardEvent>();
  const keyId = (ev: KeyboardEvent) => ev.code || ev.key;
  const commit = (): void => {
    const { drawn, mixed } = now();
    if (!idle() || !mixed || held()) return;
    const edit = edits.begin(undefined, { drawn, mixed });
    if (!edit) return;
    keyed.clear();
    edit.commit(Number(el.value));
  };
  const dropClick = (): void => {
    clicked?.stop();
    clicked = null;
  };
  return {
    pending: () => clicked !== null || keyed.size > 0,
    /** The press `down` just released sent no value event, so the click of that release commits. */
    armClick: (down: PointerEvent, mouse: MouseEvent | null): void => {
      dropClick();
      // The release's click, wherever it lands, is seen first at the range's root, in capture and before a label
      // around the range forwards it as a click of its own: aimed anywhere else, it drops the arm.
      const root = el.getRootNode() as Document | ShadowRoot;
      const arm = {
        down, mouse,
        stop: () => root.removeEventListener('click', onAny, true),
      };
      function onAny(ev: Event): void {
        arm.stop();
        if (ev.target !== el && clicked === arm) clicked = null;
      }
      root.addEventListener('click', onAny, true);
      clicked = arm;
    },
    /** A value event came, or a new press: nothing is pending. */
    disarm: (): void => {
      dropClick();
      keyed.clear();
    },
    dropClick,
    /** The range lost focus: a key step waiting on its keyup is dropped. */
    dropKey: (): void => { keyed.clear(); },
    keyDown: (ev: KeyboardEvent): void => {
      dropClick();
      keyed.set(keyId(ev), ev);
    },
    onClick: (ev: MouseEvent): void => {
      const arm = clicked;
      if (arm === null) return;
      dropClick();
      // A click() from script, or one a label forwards, says nothing of a pointer.
      if (ev.detail === 0) return;
      if ('pointerId' in ev && typeof ev.pointerId === 'number' && ev.pointerId !== arm.down.pointerId) return;
      // Read now: the caller's handlers run at the root, after this element's own listener heard the press.
      if (vetoed(arm)) return;
      commit();
    },
    onKeyUp: (ev: KeyboardEvent): void => {
      const id = keyId(ev);
      const was = keyed.get(id);
      if (!was) return;
      keyed.delete(id);
      if (!was.defaultPrevented) commit();
    },
  };
}

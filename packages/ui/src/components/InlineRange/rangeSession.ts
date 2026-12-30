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
  return new NativeRangeSession(el, edits, now);
}

class NativeRangeSession implements RangeSession {
  private edit: Edit<number> | null = null;
  private press: Press | null = null;
  private released: Press | null = null;
  private releaseEcho = false;
  private readonly swallowed = new WeakSet<Event>();
  private readonly hosts = new Set<Element>();
  private stopWatching: (() => void) | undefined;
  private readonly inPlace: ReturnType<typeof createInPlace>;

  constructor(
    readonly el: HTMLInputElement,
    private readonly edits: ControlEdits<number>,
    private readonly now: () => RangeNow,
  ) {
    this.inPlace = createInPlace(el, edits, now, () => this.edit === null, () => this.held());
  }

  private held(): boolean {
    return this.now().held || this.el.matches(':disabled');
  }

  private syncWatch(): void {
    if (this.press !== null || this.edit !== null || this.inPlace.pending()) {
      this.stopWatching ??= watchStyled(this.el, () => this.hold());
    } else {
      this.stopWatching?.();
      this.stopWatching = undefined;
    }
  }
  private swallows(type: string) {
    if (type === 'input' || type === 'change') {
      return this.held() || this.press?.kind === 'dead' || (this.releaseEcho && this.released?.kind === 'dead' && (type === 'change' || !this.released.sawValue));
    }
    return (this.press ?? this.released)?.startedHeld === true;
  }
  private start() {
    const { drawn, mixed } = this.now();
    return { drawn, mixed };
  }

  // The edit is let go of before the caller hears of it, so a caller that unmounts the range from its callback finds
  // nothing left to end.
  private commit(): void {
    const open = this.edit;
    this.edit = null;
    if (this.held()) { open?.cancel(); return; }
    if (open?.open) {
      const value = open.now();
      const final = this.now().thumb(value);
      if (Object.is(final, value)) open.commit();
      else open.commit(final);
    }
  }
  private cancel(): void {
    const open = this.edit;
    this.edit = null;
    open?.cancel();
  }
  private onInput(ev: Event): void {
    this.inPlace.disarm();
    if (this.swallows(ev.type)) { this.swallowed.add(ev); return; }
    this.released = null;
    if (this.press !== null) this.press.sawValue = true;
    if (this.press?.kind === 'plain') return;
    if (this.edit?.open === false && this.press === null) this.edit = null;
    this.edit ??= this.edits.begin(undefined, this.start());
    this.edit?.input(Number(this.el.value));
  }
  private onChange(ev: Event): void {
    if (this.swallows(ev.type)) {
      this.swallowed.add(ev);
      if (this.press === null) this.releaseEcho = false;
      return;
    }
    if (this.press !== null) {
      this.press.sawValue = true;
      if (this.press.kind === 'plain') return;
    }
    if (this.edit === null) {
      const echo = this.releaseEcho && this.released?.sawValue;
      this.releaseEcho = false;
      if (echo || Number(this.el.value) === this.now().drawn) return;
      this.onInput(ev);
    } else if (!this.edit.open && this.press !== null) return;
    this.commit();
  }

  /** The press is over: at its release, where `kept`, or lost. */
  private letGo(kept: boolean): void {
    const was = this.press;
    this.press = null;
    was?.session.cancel();
    markPressed(this.el, false);
    if (was === null) return;
    const live = was.kind === 'live';
    kept &&= !this.held();
    if (!kept && live) was.kind = 'dead';
    this.released = was;
    this.releaseEcho = true;
    if (kept && live && !was.sawValue) this.inPlace.armClick(was.down, was.mouse);
    if (kept && was.kind === 'live') this.commit();
    else this.cancel();
    this.syncWatch();
  }
  /** The press, which could edit, is dead from now to its release: Escape, a window blur, or a hold. It moves to its
   *  next state, session and mark, before the edit is canceled, so an unmount from `onValueCancel` tears that down. */
  private deaden(known: boolean): void {
    const was = this.press;
    if (was === null) return;
    this.press = null;
    was.session.cancel();
    this.released = null;
    const open = this.edit;
    this.edit = null;
    this.track(was.down, 'dead', known, was);
    open?.cancel();
  }
  /** Follows the press `down` to its release, as `kind`. Uncaptured, as the browser runs the drag and holds the pointer. */
  private track(down: PointerEvent, kind: Press['kind'], known: boolean, previous?: Press): void {
    const self = {
      kind, known, down, mouse: previous?.mouse ?? null,
      startedHeld: previous?.startedHeld ?? kind === 'dead',
      sawValue: previous?.sawValue ?? false,
    } as Press;
    const mine = (fn: () => void) => () => { if (this.press === self) fn(); };
    self.session = openPointerSession(this.el, down, {
      onEnd: mine(() => this.letGo(kind === 'live')),
      onCancel: (reason) => mine(() => {
        // Its release is what makes the range live again; after a blur the button may already be up.
        if (reason === 'escape' && kind === 'live') this.deaden(true);
        else if (reason === 'blur' && kind !== 'plain') this.deaden(false);
        else this.letGo(false);
      })(),
    }, { capture: false, escape: kind === 'live' && (() => self.sawValue || !vetoed(self)), blur: known });
    this.press = self;
    this.mark();
  }
  /** The pressed mark: a press whose button is known to be down, on a range not held now. */
  private mark(): void {
    markPressed(this.el, this.press !== null && this.press.known && !this.held());
  }

  /** A press whose button may be up, after a window blur, is let go of as canceled by the next press or value key,
   *  which then takes its normal path. A known press stays in charge. */
  private recover(): void {
    if (this.press === null || this.press.known) return;
    this.letGo(false);
    this.released = null;
  }
  private onPress(ev: PointerEvent): void {
    // A press that opens the context menu drags nothing, and a second pointer leaves a known first in charge.
    if (!isPrimaryPress(ev) || isContextPress(ev)) return;
    this.recover();
    if (this.press !== null) return;
    this.inPlace.disarm();
    this.released = null;
    const { reports } = this.now();
    this.track(ev, this.held() ? 'dead' : reports ? 'live' : 'plain', true);
  }
  // Capture taken by another element ends the browser's drag; the native thumb's own, inside the input, does not. Heard
  // on every root from the range's own out to the document, since a closed shadow root hides the range from the
  // paths outside it: where the capture's target is a host the range sits in, that root cannot tell, and leaves it to
  // the roots inside unless the host itself holds the capture.
  private onTaken(ev: PointerEvent): void {
    if (this.press?.session.pointerId !== ev.pointerId || ev.composedPath().includes(this.el)) return;
    const at = ev.target as Element | null;
    if (at !== null && this.hosts.has(at) && at.hasPointerCapture?.(ev.pointerId) !== true) return;
    this.letGo(false);
  }
  private onKey(ev: KeyboardEvent): void {
    // A key after a release is not that release's click.
    this.inPlace.dropClick();
    if (!VALUE_KEYS.has(ev.key)) return;
    this.released = null;
    this.recover();
    if (this.press === null || (!this.press.sawValue && vetoed(this.press))) this.inPlace.keyDown(ev);
    // The browser would step the value under the drag.
    else ev.preventDefault();
  }
  private onMouseDown(ev: MouseEvent): void {
    if (this.press !== null && this.press.mouse === null) this.press.mouse = ev;
  }
  // A blur through a pointer drag (focus moved by a script) leaves the drag to end at its release; a key step
  // waiting on its keyup is left unfinished.
  private onBlur(): void {
    this.inPlace.dropKey();
    this.released = null;
    if (this.press === null) this.commit();
  }
  private onClick(ev: MouseEvent): void {
    const was = this.released;
    if (was !== null && ev.detail !== 0) {
      if (this.swallows(ev.type)) this.swallowed.add(ev);
      // The browser may deliver the tap's value events after its click.
      was.startedHeld = false;
    }
    this.inPlace.onClick(ev);
  }
  listen(): () => void {
    const listeners = {
      input: (ev: Event) => this.onInput(ev),
      change: (ev: Event) => this.onChange(ev),
      pointerdown: (ev: PointerEvent) => this.onPress(ev),
      mousedown: (ev: MouseEvent) => this.onMouseDown(ev),
      click: (ev: MouseEvent) => this.onClick(ev),
      keydown: (ev: KeyboardEvent) => this.onKey(ev),
      keyup: this.inPlace.onKeyUp,
      blur: () => this.onBlur(),
    } as const;
    // The shadow roots the range sits in, innermost first, then its document.
    const roots: Node[] = [];
    this.hosts.clear();
    for (let root = this.el.getRootNode(); isShadowRoot(root); root = root.host.getRootNode()) {
      roots.push(root);
      this.hosts.add(root.host);
    }
    roots.push(this.el.ownerDocument);
    const bound = Object.entries(listeners).map(([type, fn]) => {
      const listen: EventListener = (ev) => {
        (fn as EventListener)(ev);
        this.syncWatch();
      };
      this.el.addEventListener(type, listen);
      return { type, listen };
    });
    const onTaken: EventListener = (ev) => this.onTaken(ev as PointerEvent);
    for (const root of roots) root.addEventListener('gotpointercapture', onTaken, true);
    this.syncWatch();
    return () => {
      this.stopWatching?.();
      this.stopWatching = undefined;
      for (const { type, listen } of bound) this.el.removeEventListener(type, listen);
      for (const root of roots) root.removeEventListener('gotpointercapture', onTaken, true);
    };
  }
  end(): void {
    this.letGo(false);
    this.cancel();
    this.inPlace.disarm();
  }
  hold(): void {
    if (this.held()) {
      this.inPlace.disarm();
      if (this.press !== null && this.press.kind !== 'dead') this.deaden(this.press.known);
      else this.cancel();
    }
    this.mark();
    this.syncWatch();
  }
  mutes(ev: Event): boolean {
    return this.swallowed.has(ev) || this.swallows(ev.type);
  }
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

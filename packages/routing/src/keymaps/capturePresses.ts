import { pressButtonOf, type PointerButton, type PointerDownEvent } from '@weasel-js/gestures';
import { MENU_AFTER_RELEASE_MS, menuIsOf, menuPointerOf, nativeMenus } from '../interactions/dispatcher/channels/nativeMenus';
import { isMissedRelease, reportsButtons } from '../interactions/pointerSession/pointerSession';
import { viewOf } from '../interactions/pointerSession/swallowClick';
import { take } from './captureSpec';

/** What a browser follows a press with; taken too, or the page acts on a gesture already captured. */
const TRAILING = ['click', 'auxclick', 'dblclick', 'contextmenu'] as const;

/** A press a capture took, still held. */
export interface CapturedPress {
  readonly button: PointerButton;
  readonly pointerType: string;
  /** The press's `buttons`, to tell a later move that the release was missed. */
  readonly buttons: number;
  /** The press as recognized, once it became a drag. */
  drag: PointerDownEvent | null;
  /** The native menu a primary mouse press raised while held (Ctrl on a Mac), owed to it if it is released in place. */
  menu: MouseEvent | null;
}

/** A press that came up, for as long as what the browser follows it with can still arrive. */
interface Released {
  clientX: number;
  clientY: number;
  at: number;
  /** Until the task of its release ends. */
  now: boolean;
}

/** What a running capture makes of its presses' events, each already taken from the page. */
export interface PressHandlers {
  moved(e: PointerEvent): void;
  released(e: PointerEvent, press: CapturedPress): void;
  /** The press ended with no release seen: canceled, pressed again, let go unseen, or the window lost focus. */
  lost(pointerId: number): void;
  /** A native `contextmenu` of a held press, one of `pointerIds` in press order, that no secondary press answers for.
   *  Already taken: the press decides what it means. */
  pressMenu(e: MouseEvent, pointerIds: readonly number[]): void;
  /** A native `contextmenu` that belongs to no press. */
  menu(e: MouseEvent): void;
}

/** The presses a capture took, from press to the last event the browser raises for them. */
export interface CapturedPresses {
  add(e: PointerEvent, button: PointerButton): void;
  get(pointerId: number): CapturedPress | undefined;
  /** Hand nothing on from here, and stop listening once every press has ended and nothing of it can follow. */
  settle(): void;
}

/** The presses just released, and whether a trailing event is one of theirs: by the pointer it names, else within
 *  `tapPx` of a release, as `nativeMenus` matches a menu. */
function releasedPresses(tapPx: () => number, changed: () => void) {
  const marks = new Map<number, Released>();
  const drop = (id: number, mark: Released): void => {
    if (marks.get(id) !== mark) return;
    marks.delete(id);
    changed();
  };
  return {
    any: () => marks.size > 0,
    add(e: PointerEvent): void {
      const mark: Released = { clientX: e.clientX, clientY: e.clientY, at: e.timeStamp, now: true };
      marks.set(e.pointerId, mark);
      setTimeout(() => { mark.now = false; }, 0);
      // A touch tap's click is an input event of its own after the release.
      setTimeout(() => { drop(e.pointerId, mark); }, MENU_AFTER_RELEASE_MS);
    },
    forget(id: number): void {
      const mark = marks.get(id);
      if (mark) drop(id, mark);
    },
    owns(e: MouseEvent, named: number | undefined): boolean {
      if (named !== undefined) return marks.has(named);
      // From a browser that names no pointer, whose click may be rounded to whole pixels or moved onto the element
      // tapped. A click made by a key or a script counts no presses.
      return [...marks].some(([id, m]) => m.now
        || (e.detail > 0 && menuIsOf(e, id, [m], tapPx()) && e.timeStamp - m.at < MENU_AFTER_RELEASE_MS));
    },
  };
}

/** How {@link capturedPresses} reads its presses. */
export interface PressOptions {
  /** How near a press a native menu from a browser that names no pointer opens to be that press's, in CSS px. */
  tapPx: () => number;
  /** Keep the browser from panning on a touch that starts on the target, so a touch drag reaches the capture. */
  noPan: boolean;
}

/** Keep a touch on `target` from panning the page; `preventDefault` on `pointerdown` does not, and `touch-action` would
 *  be a style to restore, and none for a window or a document. Returns the undo. */
function stopPanning(target: EventTarget): () => void {
  const hold = (e: Event): void => { if (e.cancelable) e.preventDefault(); };
  const opts = { capture: true, passive: false } as const;
  target.addEventListener('touchstart', hold, opts);
  target.addEventListener('touchmove', hold, opts);
  return () => {
    target.removeEventListener('touchstart', hold, opts);
    target.removeEventListener('touchmove', hold, opts);
  };
}

/**
 * Follow the presses a capture on `target` takes. Their moves and releases are
 * heard at the window, wherever pointer capture or the release went, and a
 * press ends by the rules of `openPointerSession`. That one listens at the
 * document, too late to keep an event from a page listening above it. With
 * `noPan`, a touch on `target` pans nothing until the capture settles and no
 * press it took is held.
 */
export function capturedPresses(target: EventTarget, opts: PressOptions, on: PressHandlers): CapturedPresses {
  const view = viewOf(target);
  let panning: (() => void) | null = opts.noPan ? stopPanning(target) : null;
  const live = new Map<number, CapturedPress>();
  /** Each held press's last point, which a menu from a browser naming no pointer opens near. */
  const latest = new Map<number, { clientX: number; clientY: number }>();
  const menus = nativeMenus(latest, opts.tapPx);
  let settled = false;
  const listeners: [string, (e: Event) => void][] = [];
  const stopWhenIdle = (): void => {
    if (settled && live.size === 0) { panning?.(); panning = null; }
    if (!settled || live.size > 0 || released.any()) return;
    for (const [type, fn] of listeners) view.removeEventListener(type, fn, true);
  };
  const released = releasedPresses(opts.tapPx, stopWhenIdle);

  /** The one way a press ends; `up` is the event that showed it had come up. */
  const end = (id: number, up?: PointerEvent): CapturedPress | undefined => {
    const press = live.get(id);
    if (!press) return undefined;
    live.delete(id);
    latest.delete(id);
    menus.ended(id, up);
    if (up) released.add(up);
    return press;
  };
  const lose = (id: number, up?: PointerEvent): void => {
    if (!end(id, up)) return;
    if (!settled) on.lost(id);
    stopWhenIdle();
  };
  const listen = (type: string, fn: (e: Event) => void): void => {
    listeners.push([type, fn]);
    view.addEventListener(type, fn, true);
  };
  /** Hear a pointer event of a held press, kept from the page. */
  const listenHeld = (type: string, fn: (e: PointerEvent, press: CapturedPress) => void): void => {
    listen(type, (e) => {
      const press = live.get((e as PointerEvent).pointerId);
      if (!press) return;
      take(e);
      fn(e as PointerEvent, press);
    });
  };

  listen('pointerdown', (e) => {
    const { pointerId } = e as PointerEvent;
    released.forget(pointerId);
    menus.forget(pointerId);
    lose(pointerId);
  });
  listenHeld('pointermove', (e, press) => {
    if (reportsButtons(press) && isMissedRelease(e, press)) lose(e.pointerId, e);
    else {
      latest.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      if (!settled) on.moved(e);
    }
  });
  listenHeld('pointerup', (e, press) => {
    end(e.pointerId, e);
    if (!settled) on.released(e, press);
    stopWhenIdle();
  });
  listenHeld('pointercancel', (e) => { lose(e.pointerId); });
  // An element's own blur passes here too, on its way down.
  listen('blur', (e) => { if (e.target === view) for (const id of [...live.keys()]) lose(id); });
  for (const type of TRAILING) {
    listen(type, (event) => {
      const e = event as MouseEvent;
      if (type === 'contextmenu') {
        if (menus.take(e)) { take(e); return; }
        // Any held press's, matched by the pointer it names or, where it names none, by where it opened.
        const owners = menus.heldFor(e);
        if (owners.length > 0) {
          take(e);
          if (!settled) on.pressMenu(e, owners);
          return;
        }
        if (!settled) on.menu(e);
      }
      const named = menuPointerOf(e);
      // Back and forward are the browser's, even beside a press this holds.
      if (named === null || !pressButtonOf(e)) return;
      if ((named !== undefined && live.has(named)) || released.owns(e, named)) take(e);
    });
  }

  return {
    add: (e, button) => {
      live.set(e.pointerId, { button, pointerType: e.pointerType, buttons: e.buttons, drag: null, menu: null });
      menus.pressed(e, button === 'secondary');
    },
    get: (id) => live.get(id),
    settle: () => {
      settled = true;
      stopWhenIdle();
    },
  };
}

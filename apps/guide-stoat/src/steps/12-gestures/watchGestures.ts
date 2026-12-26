import {
  createPointerRecognizer, nativeMenus, pressButtonOf, TAP_THRESHOLD_PX, type EventModifiers, type InputEvent,
  type PointerSample, type RecognizerClock,
} from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';

/** The browser's clock. The recognizer's one timer is a long-press's hold. */
const CLOCK: RecognizerClock = {
  now: () => performance.now(),
  setTimer: (fn, ms) => after(ms, fn),
  clearTimer: (cancel) => (cancel as () => void)(),
};

/** Keys that only modify another input. They show as the `+shift` on what they modify, not as gestures. */
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta']);

const modifiersOf = (e: EventModifiers): EventModifiers => ({
  altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
});

const sampleOf = (e: PointerEvent): PointerSample => ({
  pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, target: e.target, timeStamp: e.timeStamp, ...modifiersOf(e),
});

/**
 * Hand `heard` each gesture that input on `element` adds up to, and answer what stops it. A recognizer of its own
 * turns the element's pointer events into presses, drags, clicks, and the rest; a wheel turn, a key, or a context menu
 * no press opened is already a whole gesture, so it is built here.
 */
export function watchGestures(
  element: HTMLElement,
  toWorld: (clientX: number, clientY: number) => { x: number; y: number } | null,
  heard: (event: InputEvent) => void,
): () => void {
  /** The held pointers, each with whether its press reported which buttons were down. */
  const pressed = new Map<number, boolean>();
  /** Each held pointer's last sample. */
  const latest = new Map<number, PointerSample>();
  // The canvas's own rule for which press a native `contextmenu` is for, so the log and the canvas agree on it.
  const menus = nativeMenus(latest, () => TAP_THRESHOLD_PX);
  const recognizer = createPointerRecognizer({
    clock: CLOCK,
    toWorld,
    sink: {
      dispatch: (event) => {
        if (event.kind === 'multitouch' && event.end) return 'unhandled';
        // A move, a release, or a cancel only drives a gesture already under way.
        if (event.kind !== 'pointermove' && event.kind !== 'pointerup' && event.kind !== 'pointercancel') heard(event);
        // The log handles nothing, so a long-press goes on to be a context menu, as it does on a canvas.
        return 'unhandled';
      },
      multiTouchInFlight: (fingers) => pressed.size >= fingers,
    },
  });
  // Heard on the document while capturing, ahead of the canvas, which keeps a wheel turn it handles from the rest.
  const doc = element.ownerDocument;
  const inside = (e: Event) => e.target instanceof Node && element.contains(e.target);
  const on = <K extends keyof DocumentEventMap>(
    type: K,
    fn: (e: DocumentEventMap[K]) => void,
    accepts: (e: DocumentEventMap[K]) => boolean = inside,
  ) => {
    const listener = (e: DocumentEventMap[K]) => {
      if (accepts(e)) fn(e);
    };
    doc.addEventListener(type, listener, true);
    return () => doc.removeEventListener(type, listener, true);
  };
  const isPressed = (e: PointerEvent) => pressed.has(e.pointerId);
  const drop = (pointerId: number) => {
    pressed.delete(pointerId);
    latest.delete(pointerId);
  };
  // A press whose release never arrived: its gesture ends without one.
  const lose = (pointerId: number) => {
    drop(pointerId);
    menus.ended(pointerId);
    recognizer.cancel(pointerId);
  };
  const stops = [
    on('pointerdown', (e) => {
      // A menu of this pointer from here on is this press's. A press of a pointer still thought held is the release
      // that was missed.
      menus.forget(e.pointerId);
      if (isPressed(e)) lose(e.pointerId);
      const button = pressButtonOf(e);
      const at = toWorld(e.clientX, e.clientY);
      if (button === null || !at) return;
      pressed.set(e.pointerId, !!e.buttons);
      latest.set(e.pointerId, sampleOf(e));
      menus.pressed(e, button === 'secondary');
      recognizer.press({ ...sampleOf(e), ...at, pointerType: e.pointerType, pointerButton: button });
    }),
    on('pointermove', (e) => {
      // A move with no button down is the release the document never saw. Synthesized events report no buttons, so
      // this is read only for a press that reported some.
      if (pressed.get(e.pointerId) && e.buttons === 0) {
        lose(e.pointerId);
        return;
      }
      latest.set(e.pointerId, sampleOf(e));
      recognizer.move(sampleOf(e));
    }, isPressed),
    on('pointerup', (e) => {
      drop(e.pointerId);
      menus.ended(e.pointerId, e);
      recognizer.release(sampleOf(e));
    }, isPressed),
    on('pointercancel', (e) => lose(e.pointerId), isPressed),
    on('wheel', (e) => heard({ kind: 'wheel', deltaX: e.deltaX, deltaY: e.deltaY, clientX: e.offsetX, clientY: e.offsetY, ...modifiersOf(e) })),
    on('keydown', (e) => {
      if (e.repeat || MODIFIER_KEYS.has(e.key)) return;
      heard({ kind: 'key', key: e.key, code: e.code, ...modifiersOf(e) });
    }),
    on('contextmenu', (e) => {
      const at = toWorld(e.clientX, e.clientY);
      // A secondary press's own menu, held or just let go, which opened its menu or dragged already, or the menu of a
      // finger or pen held still, whose long-press fires here if it has not yet.
      if (!at || menus.take(e) || menus.heldFor(e).some((id) => recognizer.takeHold(id))) return;
      heard({ kind: 'contextmenu', target: e.target, ...at, clientX: e.clientX, clientY: e.clientY, ...modifiersOf(e) });
    }),
  ];
  // The canvas cancels its held pointers when its window loses focus, since their releases may never arrive.
  const win = doc.defaultView;
  const letGo = () => {
    for (const id of pressed.keys()) menus.ended(id);
    pressed.clear();
    latest.clear();
    recognizer.reset();
  };
  win?.addEventListener('blur', letGo);
  return () => {
    for (const stop of stops) stop();
    win?.removeEventListener('blur', letGo);
    recognizer.reset();
  };
}

import {
  createPointerRecognizer, pressButtonOf, type EventModifiers, type InputEvent, type PointerButton, type PointerSample,
  type RecognizerClock,
} from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';

/** The browser's clock. The recognizer's one timer is a long-press's hold. */
const CLOCK: RecognizerClock = {
  now: () => performance.now(),
  setTimer: (fn, ms) => after(ms, fn),
  clearTimer: (cancel) => (cancel as () => void)(),
};

/** How long after a secondary press is let go its native `contextmenu` can still arrive. */
const MENU_AFTER_RELEASE_MS = 500;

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
  /** The held pointers, each with its button. */
  const pressed = new Map<number, PointerButton>();
  /** The last secondary press let go, whose own `contextmenu` a browser on Windows raises after the release. */
  let released: { pointerId: number; time: number } | null = null;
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
  // Whether a native `contextmenu` is the menu of a press the recognizer has: a secondary one, which opened its own menu
  // or dragged, or a finger or pen held still, whose long-press fires here if it has not yet.
  const fromPress = (e: MouseEvent): boolean => {
    const { pointerId, pointerType } = e as Partial<PointerEvent>;
    // A keyboard's menu names no pointer, and some browsers never say which one a menu is for.
    const unsaid = pointerId === undefined || pointerType === undefined;
    const isIts = (id: number) => unsaid || (pointerType !== '' && pointerId === id);
    for (const [id, button] of pressed) {
      if (isIts(id) && (button === 'secondary' || recognizer.takeHold(id))) return true;
    }
    if (!released || !isIts(released.pointerId) || e.timeStamp - released.time >= MENU_AFTER_RELEASE_MS) return false;
    released = null;
    return true;
  };
  const stops = [
    on('pointerdown', (e) => {
      const button = pressButtonOf(e);
      const at = toWorld(e.clientX, e.clientY);
      if (button === null || !at) return;
      pressed.set(e.pointerId, button);
      if (button === 'secondary') released = null;
      recognizer.press({ ...sampleOf(e), ...at, pointerType: e.pointerType, pointerButton: button });
    }),
    on('pointermove', (e) => recognizer.move(sampleOf(e)), isPressed),
    on('pointerup', (e) => {
      if (pressed.get(e.pointerId) === 'secondary') released = { pointerId: e.pointerId, time: e.timeStamp };
      pressed.delete(e.pointerId);
      recognizer.release(sampleOf(e));
    }, isPressed),
    on('pointercancel', (e) => {
      pressed.delete(e.pointerId);
      recognizer.cancel(e.pointerId);
    }, isPressed),
    on('wheel', (e) => heard({ kind: 'wheel', deltaX: e.deltaX, deltaY: e.deltaY, clientX: e.offsetX, clientY: e.offsetY, ...modifiersOf(e) })),
    on('keydown', (e) => {
      if (e.repeat || MODIFIER_KEYS.has(e.key)) return;
      heard({ kind: 'key', key: e.key, code: e.code, ...modifiersOf(e) });
    }),
    on('contextmenu', (e) => {
      const at = toWorld(e.clientX, e.clientY);
      if (!at || fromPress(e)) return;
      heard({ kind: 'contextmenu', target: e.target, ...at, clientX: e.clientX, clientY: e.clientY, ...modifiersOf(e) });
    }),
  ];
  // The canvas cancels its held pointers when its window loses focus, since their releases may never arrive.
  const win = doc.defaultView;
  const letGo = () => {
    pressed.clear();
    recognizer.reset();
  };
  win?.addEventListener('blur', letGo);
  return () => {
    for (const stop of stops) stop();
    win?.removeEventListener('blur', letGo);
    recognizer.reset();
  };
}

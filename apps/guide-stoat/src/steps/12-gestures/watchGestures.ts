import {
  createPointerRecognizer, pressButtonOf, type EventModifiers, type InputEvent, type PointerSample, type RecognizerClock,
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
 * turns the element's pointer events into presses, drags, clicks, and the rest; a wheel turn or a key is already a
 * whole gesture, so it is built here.
 */
export function watchGestures(
  element: HTMLElement,
  toWorld: (clientX: number, clientY: number) => { x: number; y: number } | null,
  heard: (event: InputEvent) => void,
): () => void {
  const pressed = new Set<number>();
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
  const stops = [
    on('pointerdown', (e) => {
      const button = pressButtonOf(e);
      const at = toWorld(e.clientX, e.clientY);
      if (button === null || !at) return;
      pressed.add(e.pointerId);
      recognizer.press({ ...sampleOf(e), ...at, pointerType: e.pointerType, pointerButton: button });
    }),
    on('pointermove', (e) => recognizer.move(sampleOf(e)), isPressed),
    on('pointerup', (e) => {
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
  ];
  return () => {
    for (const stop of stops) stop();
    recognizer.reset();
  };
}

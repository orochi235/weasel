/** The DOM listeners each enabled input channel needs: those on its surface, and those on the page the surface is in. */
import type { InputChannels, InputSources } from '../attachInput';
import { landedNestedIn, type DispatchCore } from '../dispatchCore';
import { contextMenuInput } from './contextMenu';
import type { HoverCursorInput } from './hoverCursor';
import type { ingestInput } from './ingest';
import type { RecordInputPoint } from './lastInputPoint';
import type { ListenerSet } from './listeners';
import type { PointerInput } from './pointer';
import { copiesWebkitPinch, type WebkitPinchInput } from './webkitPinch';
import { wheelInput } from './wheel';

/** The key channel's listeners: keydown where `keyboard` says, keyup on the window. */
export function listenKeys(
  listeners: ListenerSet,
  win: Window,
  keyboard: true | 'first' | 'page',
  keys: { onKeyDown: (e: KeyboardEvent) => void; onKeyUp: (e: KeyboardEvent) => void },
): void {
  // The document's bubble phase: after window capture and the focused element's own handlers, before window bubble.
  listeners.on(keyboard === 'page' ? win.document : win, 'keydown', keys.onKeyDown, keyboard === 'first');
  listeners.on(win, 'keyup', keys.onKeyUp, true);
}

/** Hear every key go down and up for the modifiers it changes, ahead of every element, so a widget that stops the key
 *  from bubbling still leaves the pointer's modifiers current. */
function listenModifiers(listeners: ListenerSet, win: Window, onKey: (e: KeyboardEvent) => void): void {
  listeners.on(win, 'keydown', onKey, true);
  listeners.on(win, 'keyup', onKey, true);
}

/** The pointer channel's listeners, and the hover cursor's beside them. */
export function listenPointer(
  listeners: ListenerSet, canvas: HTMLElement | null, pointer: PointerInput, hover: HoverCursorInput, hoverEnabled: boolean,
): void {
  if (hoverEnabled) listeners.on(canvas, 'pointermove', pointer.onHoverMove);
  listeners.on(canvas, 'pointerleave', (e: PointerEvent) => { hover.onLeave(e); });
  listeners.on(canvas, 'pointerdown', pointer.onPointerDown);
  listeners.on(canvas, 'dblclick', pointer.onNativeDoubleClick);
}

/** Hover alone, with the pointer channel off: the moves still route and paint the cursor. */
export function listenHover(
  listeners: ListenerSet,
  canvas: HTMLElement | null,
  core: DispatchCore,
  hover: HoverCursorInput,
  through: boolean,
): void {
  listeners.on(canvas, 'pointerleave', (e: PointerEvent) => { hover.onLeave(e); });
  const yieldsToNested = (e: PointerEvent) => !through && landedNestedIn(canvas, e);
  listeners.on(canvas, 'pointermove', (e: PointerEvent) => {
    if (yieldsToNested(e)) {
      hover.onLeave(e);
      return;
    }
    core.routeAt(null, e.clientX, e.clientY);
    hover.moved(e);
  });
}

/** The ingest channel's surface listeners. */
export function listenIngest(
  listeners: ListenerSet,
  canvas: HTMLElement | null,
  ingest: ReturnType<typeof ingestInput>,
): void {
  listeners.on(canvas, 'dragenter', ingest.onDragEnter);
  listeners.on(canvas, 'dragover', ingest.onDragOver);
  listeners.on(canvas, 'dragleave', ingest.onDragLeave);
  listeners.on(canvas, 'drop', ingest.onDrop);
}

export function bindAuxiliaryPointerChannels(
  listeners: ListenerSet, canvas: HTMLElement | null, document: () => Document, channels: InputChannels,
  core: DispatchCore, pinch: WebkitPinchInput, pointer: PointerInput, wheelFirst: InputSources['wheelFirst'],
  recordPoint: RecordInputPoint,
): void {
  const wheel = channels.wheel ? wheelInput(core, (e) => copiesWebkitPinch(document(), e), wheelFirst, recordPoint) : undefined;
  if (wheel) listenWheel(listeners, canvas, wheel);
  if (channels.pinch) listenPinch(listeners, canvas, pinch);
  if (channels.contextMenu) {
    listeners.on(canvas, 'contextmenu', contextMenuInput(core, pointer.takeNativeHold, pointer.takeNativeMenu));
  }
}

function listenPinch(listeners: ListenerSet, canvas: HTMLElement | null, pinch: WebkitPinchInput): void {
  listeners.on(canvas, 'gesturestart', pinch.onGestureStart);
  listeners.on(canvas, 'gesturechange', pinch.onGestureChange);
}

/** Pointer and pinch input that has to hear the whole page, ahead of its target. */
export function listenPagePointer(
  listeners: ListenerSet, page: Document | undefined, win: Window, channels: InputChannels,
  pointer: PointerInput, hover: HoverCursorInput, pinch: WebkitPinchInput,
): void {
  if (channels.hover) listenModifiers(listeners, win, hover.onKey);
  if (channels.pointer) {
    listenModifiers(listeners, win, pointer.modifiersChanged);
    listeners.on(page, 'pointerup', pointer.onHoverUp, true);
    listeners.on(page, 'pointercancel', pointer.onHoverCancel, true);
  } else if (channels.hover) {
    listeners.on(page, 'pointerup', (e: PointerEvent) => { hover.released(e); }, true);
    listeners.on(page, 'pointercancel', (e: PointerEvent) => { hover.canceled(e.pointerId); }, true);
  }
  if (channels.pinch) {
    listeners.on(page, 'gesturestart', pinch.onPageStart, true);
    listeners.on(page, 'gestureend', pinch.onPageEnd, true);
  }
}

/** Listen for the wheel in the capture phase, for one that landed here, and in the bubble phase, for one that landed in a nested surface. */
function listenWheel(listeners: ListenerSet, canvas: HTMLElement | null, wheel: ReturnType<typeof wheelInput>): void {
  listeners.on(canvas, 'wheel', wheel.capture, { passive: false, capture: true });
  listeners.on(canvas, 'wheel', wheel.bubble, { passive: false });
}

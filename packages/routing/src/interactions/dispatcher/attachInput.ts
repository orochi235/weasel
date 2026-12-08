/**
 * One listener set for `useGestureDispatcher`: builds the input channels over a
 * shared dispatch core, binds the DOM listeners the enabled channels need, and
 * returns the teardown.
 */
import { heldPointers } from '@weasel-js/gestures';
import type { CursorSink, PaintedCursorState } from '@weasel-js/cursor';
import { createDispatchCore, holdSurface, landedNestedIn, type DispatchCore, type DispatchCoreSources } from './dispatchCore';
import type { Dispatcher } from './dispatcherApi';
import type { HeldPointerFeed } from './gestureDispatcherOptions';
import { dispatcherWatch } from './dispatcherWatch';
import { carryInput } from './channels/carry';
import { contextMenuInput } from './channels/contextMenu';
import { hoverCursorInput, type HoverCursorInput } from './channels/hoverCursor';
import { ingestInput } from './channels/ingest';
import { pasteInput, pasteRelay } from './channels/paste';
import { keyboardInput } from './channels/keyboard';
import { joinSurface } from './channels/keyPeers';
import { listenerSet, type ListenerSet } from './channels/listeners';
import { pointerInput, type PointerInput, type PointerInputOptions } from './channels/pointer';
import { webkitPinchInput } from './channels/webkitPinch';
import { wheelInput } from './channels/wheel';

/** What a listener set reads. Each thunk answers for the hook's latest render. */
export interface InputSources
  extends Pick<DispatchCoreSources, 'root' | 'views' | 'clientToLocal' | 'context' | 'actions' | 'yieldKeys'>,
    Pick<PointerInputOptions, 'longPress' | 'kitSettings' | 'onClick' | 'onDoubleClick' | 'clicks' | 'controls'> {
  /** Every live dispatcher — what a cancel-everything has to reach. */
  dispatchers(): Dispatcher[];
  /** Whether a wheel that landed in a nested surface is this one's to take first. */
  wheelFirst(): boolean;
  /** Hear that `dispatchers` may answer differently. Returns the unsubscribe. */
  dispatchersChanged(listener: () => void): () => void;
  heldPointer(): ((feed: HeldPointerFeed | null) => void) | undefined;
  requestRedraw(): void;
  paintedCursor(): PaintedCursorState | undefined;
  cursorSink(): CursorSink | undefined;
}

/** Which channels bind listeners. Fixed for the life of a listener set. */
export interface InputChannels {
  keyboard: boolean | 'first' | 'page';
  pointer: boolean;
  /** Hovers alone. Read only with `pointer` off, which carries them itself. */
  hover: boolean | 'through';
  wheel: boolean;
  pinch: boolean;
  contextMenu: boolean;
  ingest: boolean;
  carry: boolean;
}

export function attachInput(
  canvas: HTMLElement | null,
  src: InputSources,
  channels: InputChannels,
): () => void {
  let disposed = false;
  let cursor: HoverCursorInput | null = null;
  const tracked = trackDispatchers(src, () => { if (!disposed) cursor?.changed(); }, () => disposed);
  const core = createDispatchCore({
    canvas,
    root: src.root,
    views: src.views,
    clientToLocal: src.clientToLocal,
    context: src.context,
    actions: src.actions,
    yieldKeys: src.yieldKeys,
    keys: channels.keyboard !== false,
    uses: tracked.uses,
    disposed: () => disposed,
  });
  const keys = keyboardInput(core, { page: channels.keyboard === 'page' });
  const pinch = webkitPinchInput(core);
  const ingest = ingestInput(core);
  const held = canvas ? heldPointers(canvas) : null;
  const hover = hoverCursorInput(core, {
    paintedCursor: src.paintedCursor, pointersHeld: () => held?.count() ?? 0, dispatchers: src.dispatchers, cursorSink: src.cursorSink,
  });
  cursor = hover;
  const pointer: PointerInput = pointerInput(core, {
    longPress: src.longPress,
    kitSettings: src.kitSettings,
    onClick: src.onClick,
    onDoubleClick: src.onDoubleClick,
    clicks: src.clicks,
    hover,
    controls: src.controls,
    secondaryDrags: channels.contextMenu,
  });

  // A window that loses focus never delivers the keyup, so without this every
  // in-flight key-held handle stays engaged until that key is pressed again.
  // Nor can a drag trust the release it may or may not see later.
  const onWindowBlur = (): void => {
    pinch.end();
    pointer.cancelHeld();
    keys.releaseAll();
    src.context().keymaps?.closeAll();
  };

  const listeners = listenerSet();
  // The canvas's own window, which an iframe or a popout's canvas does not share with this script.
  const win: Window = canvas?.ownerDocument.defaultView ?? window;
  if (channels.keyboard) listenKeys(listeners, win, channels.keyboard, keys);
  const paste = channels.ingest ? pasteInput(core) : null;
  const leaveSurfacePeers = canvas ? joinSurface(canvas, { key: channels.keyboard ? keys.take : undefined, paste: paste?.take }) : null;
  listeners.on(win, 'blur', onWindowBlur);
  // Ahead of the pointer channel's own listener, and whether or not that
  // channel is on: a press with any button makes this the scope chrome and
  // keys reach.
  listeners.on(canvas, 'pointerdown', (e: PointerEvent) => { core.activate(e); });
  // Whether or not the pointer channel is on: it is what an `over` key binding asks.
  const through = !channels.pointer && channels.hover === 'through';
  trackPointerOver(listeners, canvas, core, keys, { through, routes: !channels.pointer && !channels.hover });
  if (channels.pointer) {
    listenPointer(listeners, canvas, win, pointer, hover);
    src.heldPointer()?.({ at: pointer.heldAt, repeat: pointer.repeatHeld });
  } else if (channels.hover) {
    listenHover(listeners, canvas, win, core, hover, through);
  }
  if (channels.wheel) listenWheel(listeners, canvas, wheelInput(core, pinch.live, src.wheelFirst));
  if (channels.pinch) {
    listeners.on(canvas, 'gesturestart', pinch.onGestureStart);
    listeners.on(canvas, 'gesturechange', pinch.onGestureChange);
    listeners.on(canvas, 'gestureend', pinch.onGestureEnd);
  }
  if (channels.contextMenu) {
    listeners.on(canvas, 'contextmenu', contextMenuInput(core, pointer.takeNativeHold, pointer.takeNativeMenu));
  }
  if (paste) listenIngest(listeners, canvas, ingest, win, paste.onPaste);
  // With its own ingest off, a paste reaches the surface's other dispatchers only through the one holding the keys.
  else if (channels.keyboard) listeners.on(win, 'paste', pasteRelay(core));
  const offCarry = channels.carry ? carryInput(core) : null;
  const releaseSurface = canvas ? holdSurface(canvas, channels) : null;

  return () => {
    if (channels.pointer) src.heldPointer()?.(null);
    listeners.removeAll();
    tracked.unsubscribe();
    releaseSurface?.();
    leaveSurfacePeers?.();
    offCarry?.();
    ingest.end();
    // As though the pointer left: a hover binding's UI would otherwise stay up with no listener left to end it.
    hover.onLeave();
    // `disposed` first: the sessions' cancels must not re-enter dispatch on
    // the way out, and `cancelAll` below is what ends the gestures.
    disposed = true;
    pointer.dispose();
    held?.release();
    // UI controls' handles stay: no listener of these drives them.
    for (const d of tracked.reach()) d.cancelAll('cancel', { keepUi: true });
    tracked.stop();
    src.context().keymaps?.closeAll();
  };
}

/**
 * The dispatchers a listener set repaints for and ends at teardown: the live list, and any an event ran on that left
 * it with a gesture still held. Dispatcher-only overlays (marquee, lasso) repaint on nothing else, and the event that
 * closes a gesture still has to clear its overlay.
 */
function trackDispatchers(
  src: Pick<InputSources, 'dispatchers' | 'dispatchersChanged' | 'requestRedraw'>,
  changed: () => void,
  disposed: () => boolean,
) {
  const redraw = dispatcherWatch(() => {
    src.requestRedraw();
    changed();
  });
  redraw.sync(src.dispatchers());
  const used = new Set<Dispatcher>();
  const unsubscribe = src.dispatchersChanged(() => {
    if (disposed()) return;
    const live = src.dispatchers();
    for (const d of used) if (!live.includes(d) && d.inFlight().size === 0) used.delete(d);
    redraw.sync(live);
  });
  return {
    /** An event is about to run on `d`, which may have left the live list with a gesture still held, whose ending must repaint. */
    uses(d: Dispatcher): void {
      used.add(d);
      const live = src.dispatchers();
      redraw.sync(live.includes(d) ? live : [...live, d]);
    },
    /** Stop hearing the live list change. The watch stays, so a re-bind's cancel clears the overlay it leaves. */
    unsubscribe,
    /** Every dispatcher a cancel-everything has to reach. */
    reach: (): Set<Dispatcher> => new Set([...src.dispatchers(), ...[...used].filter((d) => d.inFlight().size > 0)]),
    stop: (): void => { redraw.stop(); },
  };
}

/** The key channel's listeners: keydown where `keyboard` says, keyup on the window. */
function listenKeys(
  listeners: ListenerSet,
  win: Window,
  keyboard: true | 'first' | 'page',
  keys: { onKeyDown: (e: KeyboardEvent) => void; onKeyUp: (e: KeyboardEvent) => void },
): void {
  // The document's bubble phase: after the focused element's own handlers, before every listener on window.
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
function listenPointer(listeners: ListenerSet, canvas: HTMLElement | null, win: Window, pointer: PointerInput, hover: HoverCursorInput): void {
  // Separate from the key channel's listeners, so the cursor also tracks
  // modifiers when `keyboard: false` turns gesture key dispatch off.
  listenModifiers(listeners, win, hover.onKey);
  listenModifiers(listeners, win, pointer.modifiersChanged);
  listeners.on(canvas, 'pointerleave', hover.onLeave);
  listeners.on(canvas, 'pointerdown', pointer.onPointerDown);
  listeners.on(canvas, 'pointermove', pointer.onHoverMove);
  listeners.on(canvas, 'pointerup', pointer.onHoverUp);
  listeners.on(canvas, 'pointercancel', pointer.onHoverCancel);
  listeners.on(canvas, 'dblclick', pointer.onNativeDoubleClick);
}

/** Hover alone, with the pointer channel off: the moves still route and paint the cursor. */
function listenHover(
  listeners: ListenerSet,
  canvas: HTMLElement | null,
  win: Window,
  core: DispatchCore,
  hover: HoverCursorInput,
  through: boolean,
): void {
  listenModifiers(listeners, win, hover.onKey);
  listeners.on(canvas, 'pointerleave', hover.onLeave);
  listeners.on(canvas, 'pointermove', (e: PointerEvent) => {
    if (!through && landedNestedIn(canvas, e)) {
      hover.onLeave();
      return;
    }
    core.routeAt(null, e.clientX, e.clientY);
    hover.moved(e);
  });
  // The pointer channel's release does this when it is on.
  listeners.on(canvas, 'pointerup', hover.released);
}

/** The ingest channel's listeners: an OS drag over the canvas, and a paste on the window. */
function listenIngest(
  listeners: ListenerSet,
  canvas: HTMLElement | null,
  ingest: ReturnType<typeof ingestInput>,
  win: Window,
  onPaste: (e: ClipboardEvent) => void,
): void {
  listeners.on(canvas, 'dragenter', ingest.onDragEnter);
  listeners.on(canvas, 'dragover', ingest.onDragOver);
  listeners.on(canvas, 'dragleave', ingest.onDragLeave);
  listeners.on(canvas, 'drop', ingest.onDrop);
  listeners.on(win, 'paste', onPaste);
}

/** Listen for the wheel in the capture phase, for one that landed here, and in the bubble phase, for one that landed in a nested surface. */
function listenWheel(listeners: ListenerSet, canvas: HTMLElement | null, wheel: ReturnType<typeof wheelInput>): void {
  listeners.on(canvas, 'wheel', wheel.capture, { passive: false, capture: true });
  listeners.on(canvas, 'wheel', wheel.bubble, { passive: false });
}

/** Whether `e` is a move of a pointer captured within `canvas` that is outside its box: capture sends a pointer's
 *  moves to its captor wherever it goes, and defers its `pointerleave` to the release. */
function capturedOutside(canvas: HTMLElement | null, e: PointerEvent): boolean {
  const captor = e.target as Partial<Element> | null;
  if (canvas === null || e.type !== 'pointermove' || captor?.hasPointerCapture?.(e.pointerId) !== true) return false;
  const r = canvas.getBoundingClientRect();
  return e.clientX < r.left || e.clientX >= r.right || e.clientY < r.top || e.clientY >= r.bottom;
}

/**
 * Keep `core`'s pointer-over flag, pressing held keys as the pointer arrives and releasing them as it leaves. With
 * `routes`, for a surface whose pointer and hover channels are off, it also routes to the view under the pointer as it
 * moves, which is where a key's `over` bindings resolve.
 */
function trackPointerOver(
  listeners: ListenerSet,
  canvas: HTMLElement | null,
  core: Pick<DispatchCore, 'pointerOver' | 'setPointerOver' | 'routeAt'>,
  keys: { arrive: (e: PointerEvent) => void; leave: () => void; at: (e: PointerEvent) => void },
  opts: { through: boolean; routes: boolean },
): void {
  const { through, routes } = opts;
  /** Each pointer over the canvas: one leaving while another stays leaves the canvas pointed at. */
  const over = new Set<number>();
  const onOut = (e: PointerEvent): void => {
    over.delete(e.pointerId);
    if (over.size > 0) return;
    core.setPointerOver(false);
    keys.leave();
  };
  const onOver = (e: PointerEvent): void => {
    // A pointer over a surface nested in this one is that surface's, and a captured one may be anywhere.
    if ((!through && landedNestedIn(canvas, e)) || capturedOutside(canvas, e)) {
      if (over.has(e.pointerId)) onOut(e);
      return;
    }
    over.add(e.pointerId);
    keys.at(e);
    if (routes) core.routeAt(null, e.clientX, e.clientY);
    if (core.pointerOver()) return;
    core.setPointerOver(true);
    keys.arrive(e);
  };
  listeners.on(canvas, 'pointerenter', onOver);
  listeners.on(canvas, 'pointermove', onOver);
  listeners.on(canvas, 'pointerleave', onOut);
}

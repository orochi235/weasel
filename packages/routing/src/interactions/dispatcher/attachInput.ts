/**
 * One listener set for `useGestureDispatcher`: builds the input channels over a
 * shared dispatch core, binds the DOM listeners the enabled channels need, and
 * returns its dispatcher reach and teardown.
 */
import type { PointerPresence, PointerReach } from './surface/pointerPresence';
import { heldPointers } from '@weasel-js/gestures';
import type { CursorSink, PaintedCursorState } from '@weasel-js/cursor';
import { createDispatchCore, holdSurface, surfaceChanges, type DispatchCore, type DispatchCoreSources } from './dispatchCore';
import type { Dispatcher } from './contract/dispatcherApi';
import type { HeldPointerFeed } from './contract/gestureDispatcherOptions';
import { acceptsSurfaceInput, registerSurfaceReset } from './surface/surfaceReplay';
import { trackDispatchers } from './surface/trackDispatchers';
import { carryInput } from './channels/carry';
import {
  bindAuxiliaryPointerChannels, listenHover, listenIngest, listenKeys, listenPagePointer, listenPointer,
} from './channels/channelListeners';
import { hoverCursorInput, type HoverCursorInput } from './channels/hoverCursor';
import { ingestInput } from './channels/ingest';
import { lastInputPoint } from './channels/lastInputPoint';
import { pasteInput, pasteRelay } from './channels/paste';
import { keyboardInput } from './channels/keyboard';
import { joinSurface } from './channels/keyPeers';
import { heldByCanvas, listKeymapHolder } from './channels/keymapHolders';
import { listenerSet, type ListenerSet } from './channels/listeners';
import { pointerInput, type PointerInput, type PointerInputOptions } from './channels/pointer';
import { webkitPinchInput } from './channels/webkitPinch';

/** What a listener set reads. Each thunk answers for the hook's latest render. */
export interface InputSources
  extends Pick<DispatchCoreSources, 'root' | 'views' | 'clientToLocal' | 'context' | 'actions'>,
    Pick<PointerInputOptions, 'longPress' | 'kitSettings' | 'onClick' | 'onDoubleClick' | 'controls' | 'presses'> {
  /** See `UseGestureDispatcherOptions.yieldKeys`. */
  yieldKeys: boolean;
  /** Every live dispatcher — what a cancel-everything has to reach. */
  dispatchers(): Dispatcher[];
  /** Whether a wheel that landed in a nested surface is this one's to take first. */
  wheelFirst(): boolean;
  /** Hear that `dispatchers` may answer differently. Returns the unsubscribe. */
  dispatchersChanged(listener: () => void): () => void;
  takeClicks(canvas: HTMLElement | null): Pick<PointerInputOptions, 'clicks' | 'doubles'>;
  heldPointer(): ((feed: HeldPointerFeed | null) => void) | undefined;
  requestRedraw(): void;
  paintedCursor(): PaintedCursorState | undefined;
  cursorSink(): CursorSink | undefined;
}

/** Which channels bind listeners. Fixed for the life of a listener set. */
export interface InputChannels {
  keyboard: boolean | 'first' | 'page';
  pointer: boolean;
  /** Hover dispatch and idle cursor prediction, independently of pointer gestures. */
  hover: boolean | 'through';
  wheel: boolean;
  pinch: boolean;
  contextMenu: boolean;
  ingest: boolean;
  carry: boolean;
}

interface AttachedInput {
  reach(): Set<Dispatcher>;
  rehome(event?: Event): void;
  detach(): void;
}

export function attachInput(
  canvas: HTMLElement | null,
  src: InputSources,
  channels: InputChannels,
  keysWindow: Window | null | undefined,
  takePresence: (canvas: HTMLElement) => PointerPresence | undefined,
  enabled: boolean,
): AttachedInput {
  if (!enabled) return { reach: () => new Set(src.dispatchers()), rehome: () => {}, detach: () => {} };
  return bindInput(canvas, src, channels, keysWindow, takePresence);
}

function bindInput(
  canvas: HTMLElement | null,
  src: InputSources,
  channels: InputChannels,
  keysWindow: Window | null | undefined,
  takePresence: (canvas: HTMLElement) => PointerPresence | undefined,
): AttachedInput {
  let page = canvas?.ownerDocument;
  let win = page?.defaultView ?? keysWindow ?? window;
  let disposed = false;
  const accepts = (event: Event) => acceptsSurfaceInput(canvas, event);
  const pageListeners = listenerSet(accepts);
  const { listeners, fallback } = watchSurface(canvas, accepts, rehome);
  let presence: PointerPresence | undefined;
  const { core, tracked, takeKeys, point, keys, pinch, ingest, held, through, hover, click, pointer } = createChannels(
    canvas, src, channels, listeners, () => win, () => disposed, () => presence?.refresh(),
  );
  // A window that loses focus never delivers the keyup, so without this every
  // in-flight key-held handle stays engaged until that key is pressed again.
  // Nor can a drag trust the release it may or may not see later.
  const onWindowBlur = (): void => {
    pinch.end();
    pointer.cancelHeld('blur');
    keys.releaseAll();
    hover.blurred();
    src.context().keymaps?.closeAll();
  };

  const unregisterReset = bindInputReset(canvas, onWindowBlur, held, () => presence);
  const paste = channels.ingest ? pasteInput(core, point.run) : null;
  const leaveSurfacePeers = canvas ? joinSurface(canvas, {
    key: channels.keyboard ? keys.take : undefined,
    keyPhase: channels.keyboard === 'first' || channels.keyboard === 'page' ? channels.keyboard : 'window',
    paste: paste?.take,
  }) : null;
  // Ahead of the pointer channel's own listener, and whether or not that
  // channel is on: a press with any button makes this the scope chrome and
  // keys reach.
  listeners.on(canvas, 'pointerdown', (e: PointerEvent) => { core.activate(e); });
  if (channels.pointer) {
    listenPointer(listeners, canvas, pointer, hover, channels.hover !== false);
    src.heldPointer()?.({ at: pointer.heldAt, repeat: pointer.repeatHeld });
  } else if (channels.hover) {
    listenHover(listeners, canvas, core, hover, through);
  }
  bindAuxiliaryPointerChannels(listeners, canvas, () => page ?? win.document, channels, core, pinch, pointer, src.wheelFirst, point.record);
  if (paste) listenIngest(listeners, canvas, ingest);
  let offCarry = channels.carry ? carryInput(core) : null;
  const releaseSurface = canvas ? holdSurface(canvas, channels, takeKeys, () => core.holdsKeys()) : null;
  let unbindPage: () => void;
  const bindPage = () => {
    presence = canvas ? takePresence(canvas) : undefined;
    const unfollow = presence?.follow(through, (sample) => followPresence(core, keys, sample, !channels.pointer && !channels.hover));
    if (channels.keyboard) listenKeys(pageListeners, win, channels.keyboard, keys);
    const leaveKeymapHolders = canvas && channels.keyboard ? listKeymapHolder({ win, actions: src.actions, offer: keys.offer }) : null;
    pageListeners.on(win, 'blur', onWindowBlur);
    listenPagePointer(pageListeners, page, win, channels, pointer, hover, pinch);
    if (paste) pageListeners.on(win, 'paste', paste.onPaste);
    // With its own ingest off, a paste reaches the surface's other dispatchers only through the one holding the keys.
    else if (channels.keyboard) pageListeners.on(win, 'paste', pasteRelay(core));
    return () => {
      unfollow?.();
      leaveKeymapHolders?.();
      pageListeners.removeAll();
    };
  };
  function rehome(event?: Event): void {
    if (!canvas || disposed || canvas.ownerDocument === page) return;
    const oldPage = page;
    page = canvas.ownerDocument;
    win = page.defaultView ?? keysWindow ?? window;
    unbindPage();
    onWindowBlur();
    keys.leave();
    core.setPointerOver(false);
    // As `detach` does, before the view it last hovered in is forgotten.
    hover.onLeave();
    hover.clear();
    core.setRoutedView(null);
    point.clear();
    pointer.dispose();
    held?.followDocument();
    click.clicks.last = null;
    click.doubles?.pressed();
    ingest.end();
    offCarry?.();
    offCarry = channels.carry ? carryInput(core) : null;
    pinch.rehome(page);
    for (const d of tracked.reach()) d.cancelAll('cancel', { keepUi: true });
    unbindPage = bindPage();
    if (oldPage) surfaceChanges.emit(oldPage);
    surfaceChanges.emit(page);
    if (event?.type === 'pointerover' || event?.type === 'pointermove') presence?.record(event as PointerEvent);
  }
  unbindPage = bindPage();

  const detach = (): void => {
    unbindPage();
    fallback.removeAll();
    if (channels.pointer) src.heldPointer()?.(null);
    listeners.removeAll();
    tracked.unsubscribe();
    releaseSurface?.();
    unregisterReset?.();
    leaveSurfacePeers?.();
    offCarry?.();
    ingest.end();
    pinch.release();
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
  return { reach: tracked.reach, detach, rehome };
}

function watchSurface(
  canvas: HTMLElement | null, accepts: (event: Event) => boolean, rehome: (event: Event) => void,
) {
  const fallback = listenerSet(accepts);
  const watched = new Set<string>();
  const surface = listenerSet(accepts);
  const listeners: ListenerSet = {
    ...surface,
    on(target, type, listener, options) {
      if (target && target === canvas && !watched.has(type)) {
        watched.add(type);
        fallback.on(canvas, type, rehome, true);
      }
      surface.on(target, type, listener, options);
    },
  };
  fallback.on(canvas, 'focusin', rehome, true);
  return { listeners, fallback };
}

function createChannels(
  canvas: HTMLElement | null, src: InputSources, channels: InputChannels, listeners: ListenerSet,
  windowNow: () => Window, isDisposed: () => boolean, refreshPresence: () => void,
) {
  let cursor: HoverCursorInput | null = null;
  const tracked = trackDispatchers(src, () => { if (!isDisposed()) cursor?.changed(); }, () => isDisposed());
  const takeKeys = channels.keyboard ? () => { src.actions().activate(); } : undefined;
  const core = createDispatchCore({
    canvas,
    root: src.root,
    views: src.views,
    clientToLocal: src.clientToLocal,
    context: src.context,
    actions: src.actions,
    yieldsKeys: () => src.yieldKeys && heldByCanvas(src.actions(), windowNow()),
    keys: channels.keyboard !== false,
    ...(takeKeys ? { takeKeys } : {}),
    uses: tracked.uses,
    disposed: isDisposed,
  });
  const point = lastInputPoint(core, listeners, { wheel: !channels.wheel, move: !channels.pointer || channels.hover === false });
  const keys = keyboardInput(core, {
    page: channels.keyboard === 'page', first: channels.keyboard === 'first',
    yieldsOn: !canvas && src.yieldKeys ? windowNow() : undefined,
  }, point.run);
  const pinch = webkitPinchInput(core, point.record);
  const ingest = ingestInput(core);
  const held = canvas ? heldPointers(canvas) : null;
  const through = !channels.pointer && channels.hover === 'through';
  const hover = hoverCursorInput(core, {
    through,
    enabled: channels.hover !== false,
    ...(channels.pointer ? { presses: src.presses } : {}),
    paintedCursor: src.paintedCursor, pointersHeld: () => held?.count() ?? 0, dispatchers: src.dispatchers, cursorSink: src.cursorSink,
  });
  cursor = hover;
  const click = src.takeClicks(canvas);
  const pointer: PointerInput = pointerInput(core, {
    longPress: src.longPress,
    kitSettings: src.kitSettings,
    onClick: src.onClick,
    onDoubleClick: src.onDoubleClick,
    ...click,
    hover,
    recordPoint: point.record,
    bulkBlur: true,
    released: refreshPresence,
    controls: src.controls,
    presses: src.presses,
    secondaryDrags: channels.contextMenu,
  });

  return { core, tracked, takeKeys, point, keys, pinch, ingest, held, through, hover, click, pointer };
}

function bindInputReset(
  canvas: HTMLElement | null, onWindowBlur: () => void,
  held: ReturnType<typeof heldPointers> | null, presence: () => PointerPresence | undefined,
): (() => void) | null {
  if (!canvas) return null;
  return registerSurfaceReset(canvas, () => {
    onWindowBlur();
    held?.clear();
    presence()?.clear();
  });
}

function followPresence(
  core: DispatchCore, keys: ReturnType<typeof keyboardInput>, sample: PointerReach | undefined, routes: boolean,
): void {
  if (!sample) {
    if (!core.pointerOver()) return;
    core.setPointerOver(false);
    keys.leave();
    return;
  }
  keys.at(sample);
  if (routes) core.routeAt(null, sample.clientX, sample.clientY);
  if (core.pointerOver()) return;
  core.setPointerOver(true);
  keys.arrive(sample);
}

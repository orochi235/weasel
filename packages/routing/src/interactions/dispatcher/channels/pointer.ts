/**
 * The pointer channel: feeds each held pointer's events to the recognizer,
 * and does for it what needs a DOM — sessions, timers, haptics.
 */
import {
  createPointerRecognizer, isInControlWithin, TAP_THRESHOLD_PX, longPressEvents, nativeMenus, pointerDownEvent, pressButtonOf,
  pressedElementOf, stylusOf,
  type ClickMemory, type HeldPress, type LongPressStore, type NativeMenus, type PointerButton, type PointerSample,
  type PressSample,
} from '@weasel-js/gestures';
import type { KitSettingsStore } from '@weasel-js/react';
import { heldWithin, openPointerSession, type PointerSession, type PointerSessionCancelReason } from '../../pointerSession';
import { landedNestedIn, pressedNestedIn, pressTakenEarly, releasedOver, type PointerDispatchCore } from '../dispatchCore';
import { pointerGestureId } from '../gestureIds';
import { LONG_PRESS_HAPTIC_MS, type LongPressOptions } from '../longPressState';
import { pressOpens } from '../pressOpens';
import { underPointer } from '../underPointer';
import { holdClock } from './holdClock';
import type { HoverCursorInput } from './hoverCursor';
import { nativeDoubleClicks } from './nativeDoubleClicks';
import { pressClaims } from './pressClaims';
import { touchView } from './touchView';
import type { InputEvent } from '../matcher';

type WorldObserver = ((world: { x: number; y: number }) => void) | undefined;

/** Read through thunks, so each answers for the hook's latest render. */
export interface PointerInputOptions {
  longPress(): LongPressOptions | undefined;
  /** The kit settings the `gestures` thresholds are read from, at each use. */
  kitSettings(): KitSettingsStore;
  onClick(): WorldObserver;
  onDoubleClick(): WorldObserver;
  /** Outlives this listener set: a re-bind between two clicks must not drop the double click. */
  clicks: ClickMemory;
  hover: Pick<HoverCursorInput, 'moved' | 'released' | 'canceled' | 'onLeave'>;
  /** See `UseGestureDispatcherOptions.controls`. */
  controls(): 'leave' | 'take';
  /** See `UseGestureDispatcherOptions.presses`. */
  presses(): 'all' | 'resolved';
  /** Whether a secondary press may drag. Only while the contextmenu channel
   *  is on: a drag has to keep the native menu from opening under it. */
  secondaryDrags: boolean;
  /** Let go at once of a press that opened no gesture as it went down, leaving it to whatever is around the surface,
   *  and capture a pointer only once it travels, or when asked to ({@link PointerInput.capture}). */
  onlyOpened?: boolean;
  /** Whether a press of this pointer is this surface's ahead of whatever is inside it: taken though it landed in a
   *  surface nested in this one, and kept though an element in this one opens a session for it later. */
  firm?(pointerId: number): boolean;
  /** Called ahead of an ending that is no plain release, with what it was: `'missed'`, a release the document never saw,
   *  read off a later move, so where it was let go is unknown, or why the pointer's session was canceled. */
  endsBy?(pointerId: number, by: 'missed' | PointerSessionCancelReason): void;
  /** Whether fingers held together make a multitouch gesture here; see `PointerRecognizerOptions.multitouch`. Default
   *  true. A surface with no multitouch, a control, offers each finger's press as its own. */
  multitouch?: boolean;
}

export interface PointerInput {
  onPointerDown(e: PointerEvent): void;
  /** The canvas's own `pointermove`, left with the unpressed half: a held
   *  pointer's moves arrive through its session, which keeps seeing them once
   *  the pointer has left the canvas. */
  onHoverMove(e: PointerEvent): void;
  /** A release anywhere on the page, left with a pointer that has no session here: one whose press an item took
   *  mid-press, or one that left the canvas held. */
  onHoverUp(e: PointerEvent): void;
  /** A cancellation of such a pointer. */
  onHoverCancel(e: PointerEvent): void;
  onNativeDoubleClick(e: MouseEvent): void;
  /** Whether the native `contextmenu` `e` stands for a touch or pen hold in progress, firing its long-press if still pending. */
  takeNativeHold(e: MouseEvent): boolean;
  /** Whether a native `contextmenu` belongs to a secondary press this channel
   *  took, which opens the menu itself if it never becomes a drag. */
  takeNativeMenu(e: MouseEvent): boolean;
  /** Cancel every held pointer, each through its session, which reports once. */
  cancelHeld(): void;
  /** Cancel one held pointer, as `cancelHeld` does. */
  cancel(pointerId: number): void;
  /** Capture a held pointer left uncaptured until it traveled. */
  capture(pointerId: number): void;
  /** Leave such a pointer uncaptured however far it travels. */
  neverCapture(pointerId: number): void;
  /** Where the pointer held longest is, in client pixels; `null` with none held. */
  heldAt(): { clientX: number; clientY: number } | null;
  /** Send every held pointer's last move again, as of now: under a view that
   *  has moved since, the same client point is a new world point. */
  repeatHeld(): void;
  /** A key changed the modifiers: send each held pointer's last move again
   *  with the new ones, so a drag answers Shift or Alt without waiting for the pointer to move. */
  modifiersChanged(e: KeyboardEvent): void;
  /** Drop every held pointer and timer without dispatching. */
  dispose(): void;
}

const sampleOf = (e: PointerEvent): PointerSample => ({
  pointerId: e.pointerId, clientX: e.clientX, clientY: e.clientY, target: e.target, timeStamp: e.timeStamp,
  altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
  ...stylusOf(e),
});

/** Publishes the press being held, with whether holding it to the end would
 *  fire anything: the two dispatches a long-press makes, predicted without invoking.
 *  The press ends in the store it was published to, though the options have named another since. */
export function holdPublisher(core: PointerDispatchCore, longPress: PointerInputOptions['longPress']) {
  let published: LongPressStore | null = null;
  return (pending: HeldPress | null): void => {
    const store = longPress()?.state ?? null;
    if (published !== null && (!pending || published !== store)) published.set(null);
    published = pending ? store : null;
    if (!store || !pending) return;
    const { press } = pending;
    const local = core.toCanvasLocal(press.clientX, press.clientY);
    if (!local) { store.set(null); return; }
    const evs = longPressEvents(press);
    const d = core.dispatcherNow();
    store.set({
      pointerId: pending.pointerId,
      pointerType: pending.pointerType,
      client: { x: press.clientX, y: press.clientY },
      local,
      world: { ...press.world },
      viewId: core.target().id,
      startedAt: pending.startedAt,
      duration: pending.duration,
      armed: d.resolveOnly(evs.longpress, core.ctxNow()) !== null
        || d.resolveOnly(evs.contextmenu, core.ctxNow()) !== null,
    });
  };
}

/** The reads of the held pointers' last samples: where the longest-held one
 *  is, and each sent again as of now through `resend`, with the modifiers as
 *  they are or as a key just changed them. */
function heldMoves(
  /** Each held pointer's last sample, in press order. */
  last: Map<number, PointerSample>,
  resend: (s: PointerSample) => void,
): Pick<PointerInput, 'heldAt' | 'repeatHeld' | 'modifiersChanged'> {
  /** Each pointer's last sample as its turn comes: what one resend runs may have let go of the rest. */
  const eachHeld = (fn: (s: PointerSample) => void): void => {
    for (const id of [...last.keys()]) {
      const s = last.get(id);
      if (s) fn(s);
    }
  };
  return {
    modifiersChanged(e) {
      eachHeld((s) => {
        if (s.altKey === e.altKey && s.ctrlKey === e.ctrlKey && s.metaKey === e.metaKey && s.shiftKey === e.shiftKey) return;
        const next = { ...s, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, timeStamp: performance.now() };
        last.set(s.pointerId, next);
        resend(next);
      });
    },
    heldAt() {
      for (const s of last.values()) return { clientX: s.clientX, clientY: s.clientY };
      return null;
    },
    repeatHeld() {
      eachHeld((s) => { resend({ ...s, timeStamp: performance.now() }); });
    },
  };
}

/** Whether the routed view's dispatcher has a gesture of this pointer's in flight. */
const opened = (core: PointerDispatchCore, pointerId: number): boolean =>
  core.dispatcherNow().inFlight().has(pointerGestureId(pointerId));

/** Whether a binding would open a gesture on `press`: a drag, or an ongoing action the press itself starts. */
function resolves(core: PointerDispatchCore, press: PressSample, button: PointerButton): boolean {
  const ev = pointerDownEvent(press);
  const d = core.dispatcherNow();
  return d.resolveOnly(ev, core.ctxNow()) !== null || (button === 'primary' && pressOpens(d, ev, core.ctxNow()) !== null);
}

/** The recognizer a pointer channel feeds: dispatching through `core` in `touch`'s view, timed by `hold`, its thresholds
 *  read from the kit settings at each use. */
function createRecognizer(
  core: PointerDispatchCore, opts: PointerInputOptions, hold: ReturnType<typeof holdClock>, touch: ReturnType<typeof touchView>,
  doubleClickObserved: () => void,
) {
  /** The pointer whose press, just dispatched, opened a keymap level: a leader, which spends its press. */
  let leaderPress: number | null = null;
  const dispatch = (ev: InputEvent): 'handled' | 'unhandled' => {
    if (hold.viewClosed()) return 'unhandled';
    if (ev.kind !== 'pointerdown' || !('stage' in ev) || ev.stage !== 'press') return touch.dispatch(ev);
    const before = core.keymaps()?.openings?.();
    const result = touch.dispatch(ev);
    leaderPress = before !== undefined && core.keymaps()?.openings?.() !== before ? (ev.pointerId ?? null) : null;
    return result;
  };
  return createPointerRecognizer({
    // A press that opened a keymap is spent like one that opened a gesture: the keymap stays open, tapped, for the
    // next input rather than taking the press's own click or drag as it.
    sink: { dispatch, multiTouchInFlight: touch.inFlight, pressInFlight: (id) => opened(core, id) || leaderPress === id },
    clock: hold.clock,
    toWorld: core.toWorld,
    toSurface: (p) => touch.within(() => core.toViewLocal(p.x, p.y)),
    longPressMs: () => opts.longPress()?.duration ?? opts.kitSettings().get('gestures.longPressMs'),
    doubleClickMs: () => opts.kitSettings().get('gestures.doubleClickMs'),
    doubleClickPx: () => opts.kitSettings().get('gestures.doubleClickPx'),
    tapPx: () => opts.kitSettings().get('gestures.tapPx'),
    dragPx: () => opts.kitSettings().get('gestures.dragPx'),
    clicks: opts.clicks,
    multitouch: opts.multitouch,
    observer: {
      click: (world) => { opts.onClick()?.(world); },
      doubleClick: (world) => {
        const observer = opts.onDoubleClick();
        if (!observer) return;
        doubleClickObserved();
        observer(world);
      },
      holdChanged: holdPublisher(core, opts.longPress),
      longPress: () => {
        if (opts.longPress()?.haptics === false) return;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(LONG_PRESS_HAPTIC_MS);
        }
      },
    },
  });
}

/** The button a press on `canvas` is taken with, and whether it landed on a
 *  control, or null when the press is not this surface's to take. */
function takesPress(
  e: PointerEvent, canvas: HTMLElement, opts: PointerInputOptions,
): { button: PointerButton; onControl: boolean } | null {
  const button = pressButtonOf(e);
  if (!button || (button === 'secondary' && !opts.secondaryDrags)) return null;
  // A button or field laid over the canvas handles its own press: opening a
  // session here would capture the pointer and retarget its click. A surface
  // that takes its controls captures only once the press becomes a drag.
  const onControl = isInControlWithin(pressedElementOf(e), canvas);
  if (onControl && opts.controls() === 'leave') return null;
  // A surface nested inside this one runs its own gestures for a press in it.
  if (opts.firm?.(e.pointerId) !== true && pressedNestedIn(canvas, pressedElementOf(e))) return null;
  // An item whose own listener ran first already took this press for a drag of its own, or another dispatcher on this
  // element opened a session for it first. A surface around may also have taken it on its way down to this one.
  if (heldWithin(e.pointerId, canvas) || pressTakenEarly(e)) return null;
  return { button, onControl };
}

/** What the recognizer is fed for the press `e`, hit-tested in the view it was just routed to; null where it maps to nothing. */
function pressSampleOf(core: PointerDispatchCore, e: PointerEvent, button: PointerButton): PressSample | null {
  const w = core.toWorld(e.clientX, e.clientY);
  if (!w) return null;
  return {
    ...sampleOf(e), x: w.x, y: w.y, pointerType: e.pointerType, ...underPointer(core.target(), e, w),
    ...(button !== 'primary' ? { pointerButton: button } : {}),
  };
}

function pointerEnding(
  core: PointerDispatchCore,
  state: {
    hover: PointerInputOptions['hover'];
    endsBy: PointerInputOptions['endsBy'];
    claims: ReturnType<typeof pressClaims>;
    drop: (id: number) => void;
    menus: NativeMenus;
    doubles: ReturnType<typeof nativeDoubleClicks>;
    recognizer: ReturnType<typeof createRecognizer>;
  },
) {
  const { routeAt, routeRelease } = core;
  const { hover, endsBy, claims, drop, menus, doubles, recognizer } = state;
  const onUp = (e: PointerEvent, session: PointerSession | undefined): void => {
    // Released before it moved, and the item's own session took the press: it clicks, not this surface.
    if (claims.yielded(e, session)) { onCancel(e.pointerId); hover.released(e); return; }
    const unseen = e.type !== 'pointerup';
    if (unseen) endsBy?.(e.pointerId, 'missed');
    routeAt(e.pointerId, e.clientX, e.clientY);
    drop(e.pointerId);
    menus.ended(e.pointerId, e);
    try {
      doubles.released(recognizer.release(unseen ? { ...sampleOf(e), unseen } : sampleOf(e)));
    } finally {
      routeRelease(e.pointerId);
    }
    hover.released(e);
  };

  // Every way a gesture ends without a release.
  const onCancel = (pointerId: number): void => {
    // On teardown every session is canceled at once, and `cancelAll` ends
    // those gestures: dispatching here would end them twice.
    if (core.disposed()) return;
    const at = recognizer.positionOf(pointerId);
    if (!at) return;
    drop(pointerId);
    menus.ended(pointerId);
    routeAt(pointerId, at.x, at.y);
    try {
      recognizer.cancel(pointerId);
    } finally {
      routeRelease(pointerId);
    }
  };

  return { onUp, onCancel };
}

export function pointerInput(core: PointerDispatchCore, opts: PointerInputOptions): PointerInput {
  const { canvas, routeAt, routeDown, routeRelease } = core;
  const sessions = new Map<number, PointerSession>();
  const lastSample = new Map<number, PointerSample>();
  const claims = pressClaims(canvas, () => opts.kitSettings().get('gestures.dragPx'), opts.firm);
  const drop = (id: number): void => { sessions.delete(id); lastSample.delete(id); claims.drop(id); };
  const doubles = nativeDoubleClicks();
  const hold = holdClock(core);
  const menus = nativeMenus(lastSample, () => opts.kitSettings().get('gestures.tapPx') ?? TAP_THRESHOLD_PX);

  const touch = touchView(core);
  const recognizer = createRecognizer(core, opts, hold, touch, doubles.observed);

  const onMove = (e: PointerEvent): void => {
    const session = sessions.get(e.pointerId);
    if (claims.yielded(e, session)) { session!.cancel(); claims.tookOnMove(e.pointerId); return; }
    routeAt(e.pointerId, e.clientX, e.clientY);
    const sample = sampleOf(e);
    if (sessions.has(e.pointerId)) lastSample.set(e.pointerId, sample);
    recognizer.move(sample);
    // Read again: what the move ran may have ended the session.
    claims.moved(e, sessions.get(e.pointerId), opened(core, e.pointerId));
    opts.hover.moved(e);
  };

  const { onUp, onCancel } = pointerEnding(core, { hover: opts.hover, endsBy: opts.endsBy, claims, drop, menus, doubles, recognizer });

  return {
    onPointerDown(e) {
      doubles.pressed();
      // A menu of this pointer from here on is this press's, whether this surface takes it or not.
      menus.forget(e.pointerId);
      claims.releasesTaken(e.pointerId);
      if (!canvas) return;
      const taken = takesPress(e, canvas, opts);
      if (!taken) return;
      const { button, onControl } = taken;
      routeDown(e.pointerId, e.clientX, e.clientY);
      const press = pressSampleOf(core, e, button);
      // A press nothing would drag stays the browser's: its autoscroll, its paste, its menu, or a primary press's click.
      if (!press || ((button !== 'primary' || opts.presses() === 'resolved') && !resolves(core, press, button))) {
        routeRelease(e.pointerId);
        return;
      }
      if (button === 'middle') e.preventDefault();
      menus.pressed(e, button === 'secondary');
      // The session owns the rest of this pointer: capture, the moves, the
      // release, and recovery from a release that never arrives. A press on a
      // pointer one is already open for cancels that stale gesture before this
      // handler runs: its `pointerdown` listener is on the document, in the
      // capture phase, ahead of this one on the canvas.
      const late = onControl || opts.onlyOpened === true;
      const session = openPointerSession(canvas, e, {
        onMove, onEnd: (up) => { onUp(up, session); }, onCancel: (why) => {
          opts.endsBy?.(e.pointerId, why);
          onCancel(e.pointerId);
          if (why === 'pointercancel') opts.hover.canceled(e.pointerId);
        },
      }, {
        capture: !late,
        missedRelease: () => {
          routeAt(e.pointerId, e.clientX, e.clientY);
          return opened(core, e.pointerId) || e.pointerType === 'touch' ? 'end' : 'cancel';
        },
      });
      sessions.set(e.pointerId, session);
      lastSample.set(e.pointerId, sampleOf(e));
      if (late) claims.uncaptured(press);
      touch.pressed();
      recognizer.press(press);
      if (opts.onlyOpened && !opened(core, e.pointerId)) session.cancel();
    },
    onHoverMove(e) {
      if (sessions.has(e.pointerId)) return;
      // A hover over a surface nested in this one is that surface's, and leaves this one.
      if (landedNestedIn(canvas, e)) opts.hover.onLeave(e);
      else onMove(e);
    },
    onHoverUp: (e) => {
      const taken = claims.releasesTaken(e.pointerId);
      if (!canvas || sessions.has(e.pointerId)) return;
      if (landedNestedIn(canvas, e)) opts.hover.onLeave(e);
      else if (taken || !releasedOver(canvas, e)) opts.hover.released(e);
    },
    onHoverCancel: (e) => {
      claims.releasesTaken(e.pointerId);
      if (!sessions.has(e.pointerId)) opts.hover.canceled(e.pointerId);
    },
    onNativeDoubleClick: doubles.take,
    takeNativeMenu: (e) => menus.take(e),
    takeNativeHold: (e) => menus.heldFor(e).some((id) => hold.inPressView(() => recognizer.takeHold(id))),
    cancelHeld() {
      claims.clearTaken();
      for (const session of [...sessions.values()]) session.cancel();
    },
    cancel: (id) => { sessions.get(id)?.cancel(); },
    capture(id) {
      claims.captured(id);
      sessions.get(id)?.capture();
    },
    neverCapture: claims.captured,
    ...heldMoves(lastSample, (s) => { routeAt(s.pointerId, s.clientX, s.clientY); recognizer.move(s); }),
    dispose() {
      claims.clearTaken();
      recognizer.reset();
      for (const [id, session] of sessions) { session.cancel(); routeRelease(id); }
      sessions.clear();
      lastSample.clear();
    },
  };
}

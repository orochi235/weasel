/**
 * The pointer channel: feeds each held pointer's events to the recognizer,
 * and does for it what needs a DOM — sessions, timers, haptics.
 */
import {
  createPointerRecognizer, isInControlWithin, TAP_THRESHOLD_PX, longPressEvents, pastDragThreshold, pointerDownEvent, pressButtonOf, pressedElementOf, stylusOf,
  type ClickMemory, type HeldPress, type LongPressStore, type PointerButton, type PointerSample, type PressSample, type RecognizerClock,
} from '@weasel-js/gestures';
import type { KitSettingsStore } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { heldWithin, openPointerSession, type PointerSession, type PointerSessionCancelReason } from '../../pointerSession';
import { landedNestedIn, pressedNestedIn, pressTakenEarly, type PointerDispatchCore } from '../dispatchCore';
import { pointerGestureId } from '../gestureIds';
import { LONG_PRESS_HAPTIC_MS, type LongPressOptions } from '../longPressState';
import { pressOpens } from '../pressOpens';
import { underPointer } from '../underPointer';
import type { HoverCursorInput } from './hoverCursor';
import { nativeDoubleClicks } from './nativeDoubleClicks';
import { menuHeldPointer, nativeMenus } from './nativeMenus';
import { touchView } from './touchView';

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
  hover: Pick<HoverCursorInput, 'moved' | 'released' | 'onLeave'>;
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
}

export interface PointerInput {
  onPointerDown(e: PointerEvent): void;
  /** The canvas's own `pointermove`, left with the unpressed half: a held
   *  pointer's moves arrive through its session, which keeps seeing them once
   *  the pointer has left the canvas. */
  onHoverMove(e: PointerEvent): void;
  /** A release on the canvas, heard for a pointer whose press an item's own session took mid-press. */
  onHoverUp(e: PointerEvent): void;
  /** A cancel on the canvas, which ends such a press with no release. */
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
    const evs = longPressEvents(press);
    const d = core.dispatcherNow();
    store.set({
      pointerId: pending.pointerId,
      pointerType: pending.pointerType,
      client: { x: press.clientX, y: press.clientY },
      local: core.toCanvasLocal(press.clientX, press.clientY),
      world: { ...press.world },
      viewId: core.target().id,
      startedAt: pending.startedAt,
      duration: pending.duration,
      armed: d.resolveOnly(evs.longpress, core.ctxNow()) !== null
        || d.resolveOnly(evs.contextmenu, core.ctxNow()) !== null,
    });
  };
}

/**
 * The recognizer's clock. Its one timer is the long-press hold, armed inside
 * `press`, and other input routes elsewhere while that press is held: the hold
 * fires on the view its press went down in.
 */
function holdClock(core: PointerDispatchCore): { clock: RecognizerClock; routeToPress(): void } {
  let holdView: { id: string | null } | null = null;
  return {
    clock: {
      now: () => performance.now(),
      setTimer: (fn, ms) => {
        const view = core.routedView();
        holdView = { id: view };
        return after(ms, () => {
          holdView = null;
          core.setRoutedView(view);
          fn();
        });
      },
      clearTimer: (cancel) => {
        holdView = null;
        (cancel as () => void)();
      },
    },
    routeToPress: () => { if (holdView) core.setRoutedView(holdView.id); },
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
  return {
    modifiersChanged(e) {
      for (const s of [...last.values()]) {
        if (s.altKey === e.altKey && s.ctrlKey === e.ctrlKey && s.metaKey === e.metaKey && s.shiftKey === e.shiftKey) continue;
        const next = { ...s, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, timeStamp: performance.now() };
        last.set(s.pointerId, next);
        resend(next);
      }
    },
    heldAt() {
      for (const s of last.values()) return { clientX: s.clientX, clientY: s.clientY };
      return null;
    },
    repeatHeld() {
      for (const s of [...last.values()]) resend({ ...s, timeStamp: performance.now() });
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

/** The recognizer a pointer channel feeds: dispatching through `core` in `touch`'s view, timed by `clock`, its thresholds
 *  read from the kit settings at each use. */
function createRecognizer(core: PointerDispatchCore, opts: PointerInputOptions, clock: RecognizerClock, touch: ReturnType<typeof touchView>) {
  return createPointerRecognizer({
    sink: { dispatch: touch.dispatch, multiTouchInFlight: touch.inFlight, pressInFlight: (id) => opened(core, id) },
    clock,
    toWorld: core.toWorld,
    toSurface: (p) => touch.within(() => core.toViewLocal(p.x, p.y)),
    longPressMs: () => opts.longPress()?.duration ?? opts.kitSettings().get('gestures.longPressMs'),
    doubleClickMs: () => opts.kitSettings().get('gestures.doubleClickMs'),
    doubleClickPx: () => opts.kitSettings().get('gestures.doubleClickPx'),
    tapPx: () => opts.kitSettings().get('gestures.tapPx'),
    dragPx: () => opts.kitSettings().get('gestures.dragPx'),
    clicks: opts.clicks,
    observer: {
      click: (world) => { opts.onClick()?.(world); },
      doubleClick: (world) => { opts.onDoubleClick()?.(world); },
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

/**
 * What decides whether this surface keeps a press it opened a session for:
 * it gives one up to an element inside it that opened a session of its own
 * (an item's drag), and captures a press on a control it takes only once the
 * press travels far enough to be a drag, so the control's click survives.
 */
function pressClaims(canvas: Element | null, dragPx: () => number | undefined, firm: PointerInputOptions['firm']) {
  const uncaptured = new Map<number, PointerSample>();
  /** Pointers whose press an item's session took on a move: their release reaches no session here. */
  const takenOnMove = new Set<number>();
  return {
    uncaptured: (press: PointerSample): void => { uncaptured.set(press.pointerId, press); },
    /** It is captured, or is not to be. */
    captured: (pointerId: number): void => { uncaptured.delete(pointerId); },
    clearTaken: (): void => { takenOnMove.clear(); },
    drop: (pointerId: number): void => { uncaptured.delete(pointerId); takenOnMove.delete(pointerId); },
    tookOnMove: (pointerId: number): void => { takenOnMove.add(pointerId); },
    /** Whether a release on `pointerId` lets go of a press an item took on a move. */
    releasesTaken: (pointerId: number): boolean => takenOnMove.delete(pointerId),
    yielded: (e: PointerEvent, session: PointerSession | undefined): boolean =>
      session !== undefined && canvas !== null && firm?.(e.pointerId) !== true && heldWithin(e.pointerId, canvas, session),
    moved(e: PointerEvent, session: PointerSession | undefined): void {
      const press = uncaptured.get(e.pointerId);
      if (!session || !press || !pastDragThreshold(press, e, dragPx())) return;
      uncaptured.delete(e.pointerId);
      session.capture();
    },
  };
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

/** What the recognizer is fed for the press `e`, hit-tested in the view it was just routed to. */
function pressSampleOf(core: PointerDispatchCore, e: PointerEvent, button: PointerButton): PressSample {
  const w = core.toWorld(e.clientX, e.clientY);
  return {
    ...sampleOf(e), x: w.x, y: w.y, pointerType: e.pointerType, ...underPointer(core.target(), e, w),
    ...(button !== 'primary' ? { pointerButton: button } : {}),
  };
}

export function pointerInput(core: PointerDispatchCore, opts: PointerInputOptions): PointerInput {
  const { canvas, routeAt, routeDown, routeRelease } = core;
  const sessions = new Map<number, PointerSession>();
  const lastSample = new Map<number, PointerSample>();
  const claims = pressClaims(canvas, () => opts.kitSettings().get('gestures.dragPx'), opts.firm);
  const drop = (id: number): void => { sessions.delete(id); lastSample.delete(id); claims.drop(id); };
  const doubles = nativeDoubleClicks(() => opts.onDoubleClick() !== undefined);
  const hold = holdClock(core);
  const menus = nativeMenus();

  const touch = touchView(core);
  const recognizer = createRecognizer(core, opts, hold.clock, touch);

  const onMove = (e: PointerEvent): void => {
    const session = sessions.get(e.pointerId);
    if (claims.yielded(e, session)) { session!.cancel(); claims.tookOnMove(e.pointerId); return; }
    claims.moved(e, session);
    routeAt(e.pointerId, e.clientX, e.clientY);
    const sample = sampleOf(e);
    if (sessions.has(e.pointerId)) lastSample.set(e.pointerId, sample);
    recognizer.move(sample);
    opts.hover.moved(e);
  };

  const onUp = (e: PointerEvent, session: PointerSession | undefined): void => {
    // Released before it moved, and the item's own session took the press: it clicks, not this surface.
    if (claims.yielded(e, session)) { onCancel(e.pointerId); opts.hover.released(e); return; }
    if (e.type !== 'pointerup') opts.endsBy?.(e.pointerId, 'missed');
    routeAt(e.pointerId, e.clientX, e.clientY);
    drop(e.pointerId);
    menus.ended(e.pointerId, e);
    try {
      doubles.released(recognizer.release(sampleOf(e)));
    } finally {
      routeRelease(e.pointerId);
    }
    opts.hover.released(e);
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

  return {
    onPointerDown(e) {
      doubles.pressed();
      claims.releasesTaken(e.pointerId);
      if (!canvas) return;
      const taken = takesPress(e, canvas, opts);
      if (!taken) return;
      const { button, onControl } = taken;
      routeDown(e.pointerId, e.clientX, e.clientY);
      const press = pressSampleOf(core, e, button);
      // A press nothing would drag stays the browser's: its autoscroll, its paste, its menu, or a primary press's click.
      if ((button !== 'primary' || opts.presses() === 'resolved') && !resolves(core, press, button)) {
        routeRelease(e.pointerId);
        return;
      }
      if (button !== 'primary') {
        if (button === 'middle') e.preventDefault();
        else menus.pressed(e.pointerId);
      }
      // The session owns the rest of this pointer: capture, the moves, the
      // release, and recovery from a release that never arrives. A press on a
      // pointer one is already open for cancels that stale gesture before this
      // handler runs: its `pointerdown` listener is on the document, in the
      // capture phase, ahead of this one on the canvas.
      const late = onControl || opts.onlyOpened === true;
      const session = openPointerSession(canvas, e, {
        onMove, onEnd: (up) => { onUp(up, session); }, onCancel: (why) => { opts.endsBy?.(e.pointerId, why); onCancel(e.pointerId); },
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
      if (claims.releasesTaken(e.pointerId) && canvas && e.composedPath().includes(canvas)) opts.hover.released(e);
    },
    onHoverCancel: (e) => { claims.releasesTaken(e.pointerId); },
    onNativeDoubleClick: doubles.take,
    takeNativeMenu: (e) => menus.take(e),
    takeNativeHold: (e) => {
      const id = menuHeldPointer(e, lastSample, opts.kitSettings().get('gestures.tapPx') ?? TAP_THRESHOLD_PX);
      if (id === null) return false;
      hold.routeToPress();
      return recognizer.takeHold(id);
    },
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

/**
 * The WebKit trackpad pinch channel: `gesturestart` / `gesturechange` / `gestureend` as `pinch` steps.
 * A gesture event a surface nested inside has taken is left to it, as a right-click is.
 */
import { eventTaken, takeEvent, type DispatchCore, type SavedRoute } from '../dispatchCore';
import type { InputEvent } from '../matcher';
import { underPointer } from '../underPointer';

// The surface that claimed the WebKit gesture in progress, which runs it to its end: surfaces nested one in another
// all hear it, and one gesture runs on one of them.
const gestureOwners = new WeakMap<Document, () => boolean>();

export const webkitPinchLive = (page: Document): boolean => gestureOwners.get(page)?.() ?? false;

/** How long after a pinch is halted, or its last change since, its ctrl-wheel copies are still held from the wheel bindings. */
const HALTED_STREAM_MS = 250;

function pinchTarget(core: DispatchCore) {
  const { canvas, routeAt, toWorld, target } = core;
  // The view under the gesture's first sample stays pinned for every step.
  let pinView: SavedRoute | undefined;
  /** One step of the pinch in the pinned view, or null once that view has closed. */
  const eventOf = (e: Event, scale: number, rotation: number): InputEvent | null => {
    const g = e as Event & {
      clientX?: number; clientY?: number;
      altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean;
    };
    // A focal point is part of the WebKit shape; the canvas center stands
    // in for an embedder that leaves it off.
    const rect = typeof g.clientX === 'number' && typeof g.clientY === 'number'
      ? undefined : canvas?.getBoundingClientRect();
    const cx = typeof g.clientX === 'number' ? g.clientX : (rect ? rect.left + rect.width / 2 : 0);
    const cy = typeof g.clientY === 'number' ? g.clientY : (rect ? rect.top + rect.height / 2 : 0);
    if (pinView === undefined) {
      routeAt(null, cx, cy);
      pinView = core.saveRoute();
    } else if (!core.restoreRoute(pinView)) {
      return null;
    }
    const local = core.toViewLocal(cx, cy);
    const hitPoint = toWorld(cx, cy);
    const mods = {
      altKey: g.altKey === true, ctrlKey: g.ctrlKey === true,
      metaKey: g.metaKey === true, shiftKey: g.shiftKey === true,
    };
    return {
      kind: 'pinch',
      scale,
      rotation,
      clientX: local.x,
      clientY: local.y,
      screen: { x: cx, y: cy },
      x: hitPoint.x,
      y: hitPoint.y,
      ...underPointer(target(), mods, hitPoint),
    };
  };

  return { eventOf, reset: () => { pinView = undefined; } };
}

export function webkitPinchInput(core: DispatchCore): {
  onGestureStart: (e: Event) => void;
  onGestureChange: (e: Event) => void;
  onGestureEnd: (e: Event) => void;
  /** End the dispatched pinch; the rest of its WebKit gesture, up to the next start, dispatches nothing. */
  end: () => void;
  /** Give up the WebKit gesture this surface claimed, as a surface going away: the surfaces around it may take the
   *  rest of it. */
  release: () => void;
} {
  const { canvas, dispatch, dispatcherNow, ctxNow } = core;
  const target = pinchTarget(core);
  const page = canvas?.ownerDocument ?? document;

  // Set on a `gesturestart` some binding claims, cleared on its end. `scale`
  // and `rotation` on a GestureEvent are cumulative from the start; these
  // hold the previous sample's so each dispatched `pinch` is a step.
  let pinchLive = false;
  let pinchScale = 1;
  let pinchRotation = 0;
  // Set by `end` mid-gesture: the stream's cumulative scale outlives the reset baseline. `heardAt` is when the halted
  // stream last sent a change, which shows it is still running: its `gestureend` may never come.
  let halted: { claimed: boolean; heardAt?: number } | null = null;

  const endPinch = (): void => {
    pinchLive = false;
    pinchScale = 1;
    pinchRotation = 0;
  };

  // A halted pinch whose stream sent a change this recently is taken to be still running.
  const haltedStreaming = (): boolean =>
    halted?.claimed === true && halted.heardAt !== undefined && performance.now() - halted.heardAt < HALTED_STREAM_MS;

  const live = (): boolean => pinchLive || haltedStreaming();

  const halt = (): void => {
    halted ??= { claimed: pinchLive, heardAt: performance.now() };
    endPinch();
  };

  const onGestureStart = (e: Event) => {
    halted = null;
    endPinch();
    target.reset();
    if (eventTaken(e)) return;
    gestureOwners.delete(page);
    // Claimed up front, with a probe at unit scale: Safari starts its own
    // page zoom from an unprevented start, before any change arrives.
    // `direction`-filtered bindings cannot match a unit step, so they are
    // resolved per change instead and do not claim the start.
    const probe = target.eventOf(e, 1, 0);
    if (probe === null || dispatcherNow().resolveOnly(probe, ctxNow()) === null) return;
    gestureOwners.set(page, live);
    pinchLive = true;
    takeEvent(e);
    e.preventDefault();
  };

  const onGestureChange = (e: Event) => {
    // Every sample moves the baseline, those another surface took included, so a step is always from the last one.
    const g = e as Event & { scale?: number; rotation?: number };
    const scale = typeof g.scale === 'number' && g.scale > 0 ? g.scale : pinchScale;
    const rotation = typeof g.rotation === 'number' ? g.rotation : pinchRotation;
    const step = scale / pinchScale;
    const turn = rotation - pinchRotation;
    pinchScale = scale;
    pinchRotation = rotation;
    if (eventTaken(e)) return;
    if (halted) {
      if (halted.claimed) {
        halted.heardAt = performance.now();
        takeEvent(e);
        e.preventDefault();
      }
      return;
    }
    const owner = gestureOwners.get(page);
    if (owner !== undefined && owner !== live) return;
    const ev = target.eventOf(e, step, turn);
    if (ev !== null && dispatch(ev) === 'handled') {
      gestureOwners.set(page, live);
      pinchLive = true;
      takeEvent(e);
      e.preventDefault();
    } else if (pinchLive) {
      // The start was claimed; letting one change through would hand the
      // rest of the pinch to Safari's page zoom mid-gesture.
      takeEvent(e);
      e.preventDefault();
    }
  };

  const onGestureEnd = (e: Event) => {
    if (pinchLive || halted?.claimed) e.preventDefault();
    if (gestureOwners.get(page) === live) gestureOwners.delete(page);
    halted = null;
    endPinch();
    target.reset();
  };

  const release = (): void => {
    if (gestureOwners.get(page) === live) gestureOwners.delete(page);
    halted = null;
    endPinch();
  };

  return { onGestureStart, onGestureChange, onGestureEnd, end: halt, release };
}

/**
 * The WebKit trackpad pinch channel: `gesturestart` / `gesturechange` / `gestureend` as `pinch` steps.
 * A gesture event a surface nested inside has taken, or a widget has prevented, is left to it, as a wheel is.
 */
import { isElement, pressedElementOf } from '@weasel-js/gestures';
import { containsComposed } from '../../elementAt';
import { eventTaken, takeEvent, type DispatchCore, type SavedRoute } from '../dispatchCore';
import type { InputEvent } from '../matcher';
import { underPointer } from '../underPointer';

/** The surface that claimed the WebKit gesture in progress, which runs it to its end: surfaces nested one in another
 *  all hear it, and one gesture runs on one of them. */
interface PinchOwner {
  surface: Element;
  /** Its dispatched pinch was ended early; the rest of the gesture is held from the page and dispatches nothing. */
  halted: boolean;
  /** When it last heard the gesture. */
  heardAt: number;
}

const owners = new WeakMap<Document, PinchOwner>();

/** How long after a pinch was last heard it is taken to be still running: its `gestureend` may never come. */
const STREAM_MS = 250;

const streaming = (owner: PinchOwner): boolean => performance.now() - owner.heardAt < STREAM_MS;

/** Whether the ctrl-wheel `e` is Safari's copy of a claimed pinch in progress on `page`: it lands where the pinch is. */
export function copiesWebkitPinch(page: Document, e: WheelEvent): boolean {
  const owner = owners.get(page);
  if (!e.ctrlKey || !owner || !streaming(owner)) return false;
  const landed = pressedElementOf(e);
  return isElement(landed) && containsComposed(owner.surface, landed);
}

// Events a surface prevented only to keep the page from zooming, which any surface may still take.
const HELD_FROM_PAGE = new WeakSet<Event>();

function holdFromPage(e: Event): void {
  HELD_FROM_PAGE.add(e);
  e.preventDefault();
}

/** Whether a surface nested inside took `e`, or a widget handling the pinch itself prevented it. */
const takenElsewhere = (e: Event): boolean => eventTaken(e) || (e.defaultPrevented && !HELD_FROM_PAGE.has(e));

/** A step just out and one just in, which a binding of that `direction` matches. */
const EITHER_WAY = [1.01, 0.99];

interface PinchSample { scale: number; rotation: number }

/** The cumulative scale and rotation `e` carries, or `from`'s for one it leaves off. */
function sampleOf(e: Event, from: PinchSample | null): PinchSample {
  const { scale, rotation } = e as Event & Partial<PinchSample>;
  return {
    scale: typeof scale === 'number' && scale > 0 ? scale : from?.scale ?? 1,
    rotation: typeof rotation === 'number' ? rotation : from?.rotation ?? 0,
  };
}

function pinchTarget(core: DispatchCore) {
  const { canvas, routeAt, toWorld, target } = core;
  // The view under the gesture's first sample stays pinned for every step.
  let pinView: SavedRoute | undefined;
  /** One step of the pinch in the pinned view, or null once that view has closed or where the point maps to nothing. */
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
    if (!local || !hitPoint) return null;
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

  return { eventOf, pin: (e: Event): void => { eventOf(e, 1, 0); }, reset: () => { pinView = undefined; } };
}

export interface WebkitPinchInput {
  onGestureStart(e: Event): void;
  onGestureChange(e: Event): void;
  onGestureEnd(e: Event): void;
  /** A gesture started or ended anywhere in the page, heard ahead of every element, which may keep it from bubbling. */
  onPageStart(): void;
  onPageEnd(e: Event): void;
  /** End the dispatched pinch; the rest of its WebKit gesture, up to the next start, dispatches nothing. */
  end(): void;
  /** Give up the WebKit gesture this surface claimed, as a surface going away: the surfaces around it may take the
   *  rest of it. */
  release(): void;
}

export function webkitPinchInput(core: DispatchCore): WebkitPinchInput {
  const { canvas, dispatch, dispatcherNow, ctxNow } = core;
  const target = pinchTarget(core);
  const page = canvas?.ownerDocument ?? document;

  // `scale` and `rotation` on a GestureEvent are cumulative from the start; this
  // is the previous sample's, so each dispatched `pinch` is a step. Null until the
  // gesture is first heard here, which may be partway through it.
  let last: PinchSample | null = null;
  /** This surface's claim on the gesture. */
  let own: PinchOwner | null = null;
  /** Whether a binding here takes the gesture in one direction only, so the page must not zoom before it is known. */
  let oneWay = false;
  /** Whether `end` was called during the gesture, claimed or not. */
  let halted = false;
  let released = false;
  /** The `gestureend` of a gesture this surface had claimed or held from the page. */
  let ending: Event | null = null;

  const forget = (): void => {
    if (own && owners.get(page) === own) owners.delete(page);
    own = null;
    last = null;
    halted = false;
    oneWay = false;
    target.reset();
  };

  // What the gesture runs may halt it or take this surface away, so a claim made after is as that left it.
  const claim = (): void => {
    if (released || own || !canvas) return;
    own = { surface: canvas, halted, heardAt: performance.now() };
    owners.set(page, own);
  };

  const take = (e: Event): void => {
    takeEvent(e);
    e.preventDefault();
  };

  const binds = (e: Event, scale: number): boolean => {
    const probe = target.eventOf(e, scale, 0);
    return probe !== null && dispatcherNow().resolveOnly(probe, ctxNow()) !== null;
  };

  /** Whether another surface runs the gesture. One halted and since silent no longer does. */
  const elsewhere = (): boolean => {
    const owner = owners.get(page);
    return owner !== undefined && owner !== own && (!owner.halted || streaming(owner));
  };

  return {
    onPageStart() {
      forget();
      owners.delete(page);
    },
    onGestureStart(e) {
      last = { scale: 1, rotation: 0 };
      if (takenElsewhere(e)) return;
      // Decided up front: Safari starts its own page zoom from an unprevented
      // start, before any change arrives. `direction`-filtered bindings cannot
      // match a unit step, so they hold the start from the page unclaimed, and
      // the first change one takes claims the rest.
      if (binds(e, 1)) {
        claim();
        take(e);
      } else if (EITHER_WAY.some((scale) => binds(e, scale))) {
        oneWay = true;
        holdFromPage(e);
      }
    },
    onGestureChange(e) {
      // Every sample moves the baseline, those another surface took included, so a step is always from the last one.
      const from = last;
      last = sampleOf(e, from);
      if (own) own.heardAt = performance.now();
      if (takenElsewhere(e)) return;
      if (oneWay) holdFromPage(e);
      if (halted) {
        if (own) take(e);
        return;
      }
      if (elsewhere()) return;
      if (!from) {
        target.pin(e);
        return;
      }
      // One change of a claimed pinch let through would hand the rest of it to Safari's page zoom.
      const claimed = own !== null;
      const ev = target.eventOf(e, last.scale / from.scale, last.rotation - from.rotation);
      const handled = ev !== null && dispatch(ev) === 'handled';
      if (handled) claim();
      if (handled || claimed) take(e);
    },
    onPageEnd(e) {
      ending = own || oneWay ? e : null;
      forget();
      owners.delete(page);
    },
    onGestureEnd(e) {
      if (ending === e) e.preventDefault();
      ending = null;
    },
    end() {
      // A surface that has heard none of the gesture has nothing in it to halt.
      if (last === null) return;
      halted = true;
      if (own) own.halted = true;
    },
    release() {
      released = true;
      forget();
    },
  };
}

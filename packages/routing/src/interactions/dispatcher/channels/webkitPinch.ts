/**
 * The WebKit trackpad pinch channel: `gesturestart` / `gesturechange` / `gestureend` as `pinch` steps.
 * A gesture event a surface nested inside has taken, or a widget has prevented, is left to it, as a wheel is.
 */
import { isElement, pressedElementOf } from '@weasel-js/gestures';
import { containsComposed } from '../../elementAt';
import { eventTaken, landedNestedIn, takeEvent, type DispatchCore, type SavedRoute } from '../dispatchCore';
import type { RecordInputPoint } from './lastInputPoint';
import type { InputEvent } from '../routes/matcher';
import { underPointer } from '../surface/underPointer';

interface PinchSurface {
  element: Element;
  last: PinchSample | null;
  holdsPage: boolean;
  haltedAt?: number;
  heardAt: number;
}

interface PinchStream {
  surfaces: Map<object, PinchSurface>;
  owner?: PinchSurface;
}

const streams = new WeakMap<Document, PinchStream>();

/** How long after a pinch was last heard it is taken to be still running: its `gestureend` may never come. */
const STREAM_MS = 250;

const haltPending = (surface: PinchSurface): boolean =>
  surface.haltedAt !== undefined && performance.now() - surface.haltedAt < STREAM_MS;

const streaming = (surface: PinchSurface): boolean => performance.now() - surface.heardAt < STREAM_MS;

/** Whether `e` is Safari's ctrl-wheel copy of a pinch the canvas has held from the page. */
export function copiesWebkitPinch(page: Document, e: WheelEvent): boolean {
  const stream = streams.get(page);
  if (!e.ctrlKey || !stream) return false;
  const landed = pressedElementOf(e);
  if (!isElement(landed)) return false;
  const surfaces = stream.owner ? [stream.owner] : stream.surfaces.values();
  for (const surface of surfaces) {
    if (surface.holdsPage && streaming(surface) && containsComposed(surface.element, landed)) return true;
  }
  return false;
}

// Events a surface prevented only to keep the page from zooming, which any surface may still take.
const HELD_FROM_PAGE = new WeakMap<Event, Event['preventDefault']>();

function preventByWidget(this: Event): void {
  const prevent = HELD_FROM_PAGE.get(this);
  if (!prevent) return;
  HELD_FROM_PAGE.delete(this);
  this.preventDefault = prevent;
  prevent.call(this);
}

function holdFromPage(e: Event): void {
  if (e.defaultPrevented || !e.cancelable) return;
  const prevent = e.preventDefault;
  prevent.call(e);
  HELD_FROM_PAGE.set(e, prevent);
  e.preventDefault = preventByWidget;
}

/** Whether a surface nested inside took `e`, or a widget handling the pinch itself prevented it. */
const takenElsewhere = (e: Event): boolean => eventTaken(e) || (e.defaultPrevented && !HELD_FROM_PAGE.has(e));

/** A step just out and one just in, which a binding of that `direction` matches. */
const EITHER_WAY = [1.01, 0.99];

interface PinchSample { scale: number; rotation: number }

type PinchStep = Extract<InputEvent, { kind: 'pinch' }> & { screen: { x: number; y: number } };

/** The cumulative scale and rotation `e` carries, or `from`'s for one it leaves off. */
function sampleOf(e: Event, from: PinchSample | null): PinchSample {
  const { scale, rotation } = e as Event & Partial<PinchSample>;
  return {
    scale: typeof scale === 'number' && scale > 0 ? scale : from?.scale ?? 1,
    rotation: typeof rotation === 'number' ? rotation : from?.rotation ?? 0,
  };
}

function pinchTarget(core: DispatchCore, halt: () => void) {
  const { canvas, routeAt, toWorld, target } = core;
  // The view under the gesture's first sample stays pinned for every step.
  let pinView: SavedRoute | undefined;
  /** One step of the pinch in the pinned view, or null once that view has closed or where the point maps to nothing. */
  const eventOf = (e: Event, scale: number, rotation: number): PinchStep | null => {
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
      halt();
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
  /** A gesture started or ended anywhere in the page, heard ahead of every element, which may keep it from bubbling. */
  onPageStart(): void;
  onPageEnd(e: Event): void;
  /** End the dispatched pinch; the rest of its WebKit gesture, up to the next start, dispatches nothing. */
  end(): void;
  /** Give up the WebKit gesture this surface claimed, as a surface going away: the surfaces around it may take the
   *  rest of it. */
  release(): void;
  rehome(page: Document): void;
}

export function webkitPinchInput(core: DispatchCore, record: RecordInputPoint): WebkitPinchInput {
  const { canvas, dispatch, dispatcherNow, ctxNow } = core;
  let page = canvas?.ownerDocument ?? document;

  const channel = {};
  let released = false;

  const end = (): void => {
    const surface = streams.get(page)?.surfaces.get(channel);
    if (surface) surface.haltedAt ??= performance.now();
  };
  const target = pinchTarget(core, end);

  const hear = (): { stream: PinchStream; surface: PinchSurface } | undefined => {
    if (!canvas || released) return;
    let stream = streams.get(page);
    if (!stream) {
      stream = { surfaces: new Map() };
      streams.set(page, stream);
    }
    let surface = stream.surfaces.get(channel);
    if (!surface) {
      surface = { element: canvas, last: null, holdsPage: false, heardAt: 0 };
      stream.surfaces.set(channel, surface);
    }
    surface.heardAt = performance.now();
    return { stream, surface };
  };

  const forget = (): void => {
    const stream = streams.get(page);
    if (!stream) return;
    if (stream.owner === stream.surfaces.get(channel)) delete stream.owner;
    stream.surfaces.delete(channel);
  };

  const binds = (e: Event, scale: number): boolean => {
    const probe = target.eventOf(e, scale, 0);
    if (!probe) return false;
    if (!landedNestedIn(canvas, e)) record(probe.screen.x, probe.screen.y);
    return dispatcherNow().resolveOnly(probe, ctxNow()) !== null;
  };

  return {
    onPageStart() {
      streams.delete(page);
      target.reset();
    },
    onGestureStart(e) {
      const heard = hear();
      if (!heard) return;
      const { surface } = heard;
      surface.last = { scale: 1, rotation: 0 };
      if (takenElsewhere(e)) return;
      // Safari starts page zoom on an unprevented start, before direction is known.
      if (!binds(e, 1) && !EITHER_WAY.some((scale) => binds(e, scale))) return;
      surface.holdsPage = true;
      holdFromPage(e);
    },
    onGestureChange(e) {
      const heard = hear();
      if (!heard) return;
      const { stream, surface } = heard;
      const from = surface.last;
      const sample = sampleOf(e, from);
      surface.last = sample;
      if (takenElsewhere(e)) return;
      const owner = stream.owner;
      if (owner === surface || (!owner && surface.holdsPage)) holdFromPage(e);
      if (owner && owner !== surface && (owner.haltedAt === undefined || haltPending(owner))) return;
      if (surface.haltedAt !== undefined) {
        if (owner === surface && haltPending(surface)) takeEvent(e);
        return;
      }
      // A blur before the first handled change keeps a suppressed gesture quiet until the halt expires.
      if (!owner && [...stream.surfaces.values()].some((other) => other.holdsPage && haltPending(other))) return;
      if (!from) {
        target.pin(e);
        return;
      }
      const ev = target.eventOf(e, sample.scale / from.scale, sample.rotation - from.rotation);
      if (surface.haltedAt !== undefined) {
        if (owner === surface) takeEvent(e);
        return;
      }
      const route = ev && core.saveRoute();
      const nested = landedNestedIn(canvas, e);
      if (ev && !nested) record(ev.screen.x, ev.screen.y, route ?? undefined);
      const handled = ev !== null && dispatch(ev) === 'handled';
      if (handled && nested && ev) record(ev.screen.x, ev.screen.y, route ?? undefined);
      if (handled && stream.surfaces.get(channel) === surface && streams.get(page) === stream) {
        if (owner && owner !== surface) owner.holdsPage = false;
        stream.owner = surface;
        surface.holdsPage = true;
      }
      if (handled || owner === surface) {
        takeEvent(e);
        e.preventDefault();
      }
    },
    onPageEnd(e) {
      const stream = streams.get(page);
      if (stream && [...stream.surfaces.values()].some((surface) => surface.holdsPage)) e.preventDefault();
      streams.delete(page);
      target.reset();
    },
    end,
    release() {
      released = true;
      forget();
    },
    rehome(next) {
      forget();
      target.reset();
      page = next;
    },
  };
}

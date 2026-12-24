/**
 * The routing core every input channel of `useGestureDispatcher` shares: which
 * view an event belongs to, that view's dispatcher and context, and the one
 * `dispatch` every channel sends through.
 */
import type { DepName, DepSchema } from '../../index';
import { getOwn } from '@weasel-js/registry';
import { isElement, pressedElementOf } from '@weasel-js/gestures';
import { flatParentOf } from '../elementAt';
import { releasedFromCapture } from '../pointerSession';
import { clientToCanvas } from '../../viewport/clientToCanvas';
import type { DepRegistry } from '../actions/depRegistry';
import type { ActionsRegistry } from '../actions/registry';
import type { Dispatcher, DispatcherContext, KeyReach } from './dispatcherApi';
import type { DispatcherViewTarget, UseGestureDispatcherOptions, ViewIdResolver } from './gestureDispatcherOptions';
import type { InputEvent } from './matcher';
import { isMultiTouchGestureId, isPointerGestureId } from './gestureIds';
import type { KeymapStack } from '../../keymaps/keymapStack';

/** A view to route to later, and the dispatcher it ran: a view that closes can leave its id to another. */
export interface SavedRoute {
  readonly id: string | null;
  readonly dispatcher: Dispatcher;
}

/** Whether `a` and `b` are one view, not two that had the same id. */
export const sameRoute = (a: SavedRoute, b: SavedRoute): boolean => a.id === b.id && a.dispatcher === b.dispatcher;

/** What a channel reads and calls. Every member is a closure over the
 *  hook's effect, so a channel may destructure it. */
export interface DispatchCore {
  readonly canvas: HTMLElement | null;
  /** The dispatch record for the routed view. */
  target(): DispatcherViewTarget;
  /** Route an event with coordinates. `pointerId` is `null` for input with
   *  nothing to capture: wheel, hover, contextmenu, drop. */
  routeAt(pointerId: number | null, clientX: number, clientY: number): void;
  /** Route to the view whose dispatcher runs a held pointer's or a hand's
   *  gesture, when the routed one runs none: input with no pointer of its own
   *  (a wheel) goes where a live drag is pinned. */
  routeToHeld(): void;
  /** The routed view's id, and a way to put one back before the event at hand is done with. What outlives it goes
   *  through `saveRoute`. */
  routedView(): string | null;
  setRoutedView(id: string | null): void;
  /** The routed view, for an event that dispatches later to run on the view it landed in. */
  saveRoute(): SavedRoute;
  /** Route to a saved view. False, and the routing left as it was, once that view has closed, though another has
   *  its id; the root is always there. */
  restoreRoute(route: SavedRoute): boolean;
  dispatcherNow(): Dispatcher;
  ctxNow(): DispatcherContext;
  /** Client point to the routed view's world point, or null where it maps to nothing, as on a flattened canvas. */
  toWorld(clientX: number, clientY: number): { x: number; y: number } | null;
  /** Client point to CSS pixels from the canvas's top-left, the space `zoomAt`
   *  anchors in and a `space: 'screen'` layer draws in. Unchanged with no canvas; null as for `toWorld`. */
  toCanvasLocal(clientX: number, clientY: number): { x: number; y: number } | null;
  /** Client point to CSS pixels from the routed view's top-left, the space its
   *  camera anchors in; the canvas-local point for a view that names none. */
  toViewLocal(clientX: number, clientY: number): { x: number; y: number } | null;
  /** Dispatch on the routed view's dispatcher, or on `on` for an event that
   *  belongs to the one an earlier event ran on. `refused` hears a key the actions it reached all refused. */
  dispatch(ev: InputEvent, on?: Dispatcher, reach?: KeyReach, refused?: DispatcherContext['refused']): 'handled' | 'unhandled';
  /** Run `fn`'s dispatches as one raw input — the `key` and `keyHeld` forms
   *  of one keystroke — so a keymap rules on them together. */
  batch<T>(fn: () => T): T;
  /** The keymaps open on this surface, if it has any. */
  keymaps(): KeymapStack | undefined;
  /** Whether a key or a paste that reached the page is this dispatcher's to
   *  handle: its canvas was the last one pressed or scrolled in, or it has no
   *  canvas and its input scope is the active one (and, under `yieldKeys`,
   *  no canvas on that scope holds them). */
  holdsKeys(): boolean;
  /** Whether the pointer is over the canvas, as its enter, move and leave
   *  report it. Always false with no canvas. */
  pointerOver(): boolean;
  setPointerOver(over: boolean): void;
  /** Make this canvas's input scope the active one for the press, wheel or
   *  menu `event`, unless another dispatcher's surface nested inside this one
   *  handles it, or another dispatcher on this surface activated for it first:
   *  the scope is the innermost surface's that runs the event's channel (or,
   *  with none, the innermost it landed in), and of two on one surface, the
   *  first attached, though one with its keyboard off leaves the keys to the
   *  other. With no event, activate unconditionally. A wheel's channel asks before it dispatches, so a wheel
   *  nobody handles activates by where it landed; {@link activateHandled} then corrects it. */
  activate(event?: Event): void;
  /** Make this canvas's input scope the active one for `event`, which a dispatcher on it handled, though it landed in
   *  a surface nested inside. The keys go to the surface's first attached dispatcher with its keyboard on, and stay
   *  where they are when it has none. */
  activateHandled(event: Event): void;
  /** Whether the hook's effect has been torn down. */
  disposed(): boolean;
}

/** The pointer channel's core: a pointer stays pinned to the view it went down in. */
export interface PointerDispatchCore extends DispatchCore {
  /** Route a pointerdown, pinning the pointer to the view it landed in. */
  routeDown(pointerId: number, clientX: number, clientY: number): void;
  /** Unpin a pointer whose release or cancel has been dispatched in full. */
  routeRelease(pointerId: number): void;
}

/** What a core reads. Each is a thunk over the hook's latest render, except
 *  `canvas`, which is fixed for the life of a listener set. */
export interface DispatchCoreSources {
  canvas: HTMLElement | null;
  /** The record the hook's flat options describe: view zero. */
  root(): DispatcherViewTarget;
  views(): UseGestureDispatcherOptions['views'];
  /** The host's client-to-canvas-local mapping, if it supplies one. */
  clientToLocal(): UseGestureDispatcherOptions['clientToLocal'];
  /** The dispatcher context, less the parts that depend on the routed view. */
  context(): DispatcherContext;
  actions(): Pick<ActionsRegistry, 'activate' | 'isActive' | 'holdsKeys'>;
  /** With no canvas: whether to stand aside now, for a canvas that hears the same keys and holds them. */
  yieldsKeys?(): boolean;
  /** Whether the keyboard channel is on; with it off, activating leaves the keys where they are. */
  keys?: boolean;
  /** Told of the dispatcher each event is about to run on. A view's appears
   *  with no render of the hook, so this is where one is first seen. */
  uses(dispatcher: Dispatcher): void;
  disposed(): boolean;
}

// Every element a dispatcher listens on, counted, so an event finds the innermost surface it landed in.
const SURFACES = new WeakMap<Element, number>();
/** The channels whose events activate a scope, and so ask which surface they landed in. */
export type SurfaceChannel = 'pointer' | 'wheel' | 'contextMenu';
// Those of them whose dispatcher runs each channel's input.
const CHANNEL_SURFACES: Record<SurfaceChannel, WeakMap<Element, number>> = {
  pointer: new WeakMap(), wheel: new WeakMap(), contextMenu: new WeakMap(),
};
const CHANNEL_OF: ReadonlyMap<string, SurfaceChannel> = new Map([['pointerdown', 'pointer'], ['wheel', 'wheel'], ['contextmenu', 'contextMenu']]);
// The surface each event has activated a scope on, and the one it gave the keys to, so a second dispatcher there leaves them.
const CLAIMED = new WeakMap<Event, Element | null>();
const KEYED = new WeakMap<Event, Element | null>();
// What gives the keys to each keyboard-on dispatcher on a surface, in the order they attached.
const KEY_TAKERS = new WeakMap<Element, ReadonlyArray<() => void>>();

function counted(map: WeakMap<Element, number>, el: Element): () => void {
  map.set(el, (map.get(el) ?? 0) + 1);
  return () => {
    const n = (map.get(el) ?? 1) - 1;
    if (n > 0) map.set(el, n);
    // eslint-disable-next-line weasel/release-own-hold -- counted here because createHolds would keep the element alive
    else map.delete(el);
  };
}

/** Count `el` as a dispatcher's surface until the returned release runs, and as one running each channel `channels` turns
 *  on. `takeKeys` gives that dispatcher the keys; leave it out for one with its keyboard off. */
export function holdSurface(
  el: Element, channels: Readonly<Partial<Record<SurfaceChannel, boolean>>>, takeKeys?: () => void,
): () => void {
  const releases = [counted(SURFACES, el)];
  for (const channel of Object.keys(CHANNEL_SURFACES) as SurfaceChannel[]) {
    if (channels[channel]) releases.push(counted(CHANNEL_SURFACES[channel], el));
  }
  if (takeKeys) {
    const taker = () => { takeKeys(); };
    KEY_TAKERS.set(el, [...(KEY_TAKERS.get(el) ?? []), taker]);
    releases.push(() => { KEY_TAKERS.set(el, (KEY_TAKERS.get(el) ?? []).filter((t) => t !== taker)); });
  }
  return () => { for (const release of releases) release(); };
}

/** Whether a press on `target` went down in a surface nested inside `surface` that runs pointer gestures of its own.
 *  Pass the press's own element (`pressedElementOf`): a shadow root's host counts as around what it holds. */
export function pressedNestedIn(surface: Element, target: EventTarget | null): boolean {
  for (let el = isElement(target) ? target : null; el !== null && el !== surface; el = flatParentOf(el)) {
    if (CHANNEL_SURFACES.pointer.has(el)) return true;
  }
  return false;
}

export { eventTaken, takeEvent } from '@weasel-js/gestures';

/** Whether `event` landed in another dispatcher's surface nested inside `surface`. */
export function landedNestedIn(surface: Element | null, event: Event): boolean {
  const landed = innermostSurface(pressedElementOf(event), SURFACES);
  return landed !== null && landed !== surface;
}

// Presses a surface took as they went down to what they landed on, ahead of every surface inside it.
const TAKEN_EARLY = new WeakSet<Event>();

/** Note that a surface took the press `event` in its capture phase, so the surfaces inside it leave it. */
export function takePressEarly(event: Event): void { TAKEN_EARLY.add(event); }

/** Whether a surface around took the press `event` in its capture phase. */
export function pressTakenEarly(event: Event): boolean { return TAKEN_EARLY.has(event); }

/** Where a move of a pointer captured within `canvas` went, inside its box or out, or null for any other event:
 *  capture sends a pointer's moves to its captor wherever it goes, and defers its `pointerleave` to the release. */
export function capturedMoveOf(canvas: HTMLElement | null, e: PointerEvent): 'inside' | 'outside' | null {
  if (canvas === null || e.type !== 'pointermove' || !capturedBy(pressedElementOf(e), e)) return null;
  return inBox(canvas, e) ? 'inside' : 'outside';
}

/** Whether the release `e` let go over `canvas`. Captured, it lands on its captor wherever it was, so the
 *  canvas's box decides; otherwise it landed on what was under it. */
export function releasedOver(canvas: HTMLElement, e: PointerEvent): boolean {
  if (!e.composedPath().includes(canvas)) return false;
  const on = pressedElementOf(e);
  const captured = capturedBy(on, e) || (on !== null && releasedFromCapture(on, e));
  return !captured || inBox(canvas, e);
}

const capturedBy = (el: Partial<Element> | null, e: PointerEvent): boolean => el?.hasPointerCapture?.(e.pointerId) === true;

function inBox(el: Element, e: PointerEvent): boolean {
  const r = el.getBoundingClientRect();
  return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
}

/** The innermost of `surfaces` holding `target`, or null. */
function innermostSurface(target: EventTarget | null, surfaces: WeakMap<Element, number>): Element | null {
  for (let el = isElement(target) ? target : null; el !== null; el = flatParentOf(el)) {
    if (surfaces.has(el)) return el;
  }
  return null;
}

/** The surface whose scope `event` activates by where it landed: the innermost one running its channel, or with none,
 *  the innermost it landed in. */
function activatingSurface(event: Event): Element | null {
  const channel = CHANNEL_OF.get(event.type);
  const target = pressedElementOf(event);
  return (channel ? innermostSurface(target, CHANNEL_SURFACES[channel]) : null)
    ?? innermostSurface(target, SURFACES);
}

function holdsPointer(d: Dispatcher): boolean {
  for (const id of d.inFlight().keys()) if (isPointerGestureId(id) || isMultiTouchGestureId(id)) return true;
  return false;
}

export function createDispatchCore(src: DispatchCoreSources): PointerDispatchCore {
  const { canvas } = src;
  // An id rather than a record: the record is rebuilt every render, so holding
  // one across events would dispatch through last render's lookups.
  let routedId: string | null = null;
  let over = false;
  // What routes each pressed pointer until its release, whatever the host does to its views meanwhile: the resolver it
  // was pinned by, or `null` for the root, where it went down with no views.
  const pinnedBy = new Map<number, ViewIdResolver | null>();
  const resolverFor = (pointerId: number | null): ViewIdResolver | null => {
    const pin = pointerId !== null ? pinnedBy.get(pointerId) : undefined;
    return pin !== undefined ? pin : src.views()?.resolver ?? null;
  };

  const targetOf = (id: string | null): DispatcherViewTarget => {
    if (id === null) return src.root();
    // A resolved id with no live record falls back to the root.
    return src.views()?.targets().find((t) => t.id === id) ?? src.root();
  };
  const target = (): DispatcherViewTarget => targetOf(routedId);
  const dispatcherNow = (): Dispatcher => target().dispatcher;
  const toCanvasLocal = (cx: number, cy: number): { x: number; y: number } | null => {
    const own = src.clientToLocal();
    if (own) return own(cx, cy);
    if (!canvas) return { x: cx, y: cy };
    const at = clientToCanvas(canvas, cx, cy);
    return at && { x: at[0], y: at[1] };
  };
  const batch = <T,>(fn: () => T): T => {
    const keymaps = src.context().keymaps;
    return keymaps ? keymaps.batch(fn) : fn();
  };
  // Only a host's own mapping can scale: the element rect alone shifts a point and leaves a delta be.
  // The view is the one routed now, so a dispatch an action makes into another view leaves this one's deps and rules.
  const ctxNow = (): DispatcherContext => {
    const toLocal = src.clientToLocal();
    const id = routedId;
    return contextForView(src.context, () => targetOf(id), canvas, toLocal);
  };

  return {
    canvas,
    target,
    routeAt: (pointerId, clientX, clientY) => {
      routedId = resolverFor(pointerId)?.at(pointerId, clientX, clientY).id ?? null;
    },
    routeDown: (pointerId, clientX, clientY) => {
      const resolver = src.views()?.resolver ?? null;
      pinnedBy.set(pointerId, resolver);
      routedId = resolver?.begin(pointerId, clientX, clientY).id ?? null;
    },
    routeToHeld: () => {
      if (holdsPointer(dispatcherNow())) return;
      if (holdsPointer(src.root().dispatcher)) { routedId = null; return; }
      const view = src.views()?.targets().find((t) => holdsPointer(t.dispatcher));
      if (view) routedId = view.id;
    },
    routeRelease: (pointerId) => {
      resolverFor(pointerId)?.end(pointerId);
      pinnedBy.delete(pointerId);
    },
    routedView: () => routedId,
    setRoutedView: (id) => { routedId = id; },
    saveRoute: () => {
      const { id, dispatcher } = target();
      return { id, dispatcher };
    },
    restoreRoute: (route) => {
      if (route.id !== null && !src.views()?.targets().some((t) => sameRoute(t, route))) return false;
      routedId = route.id;
      return true;
    },
    dispatcherNow,
    ctxNow,
    toWorld: (cx, cy) => {
      const fn = target().clientToWorld;
      return fn ? fn(cx, cy) : { x: cx, y: cy };
    },
    toCanvasLocal,
    toViewLocal: (cx, cy) => {
      const fn = target().clientToLocal;
      return fn ? fn(cx, cy) : toCanvasLocal(cx, cy);
    },
    dispatch: (ev, on, reach, refused) => batch(() => {
      const d = on ?? dispatcherNow();
      src.uses(d);
      return d.handleInput(ev, { ...ctxNow(), ...(reach ? { keyReach: reach } : {}), ...(refused ? { refused } : {}) });
    }),
    batch,
    keymaps: () => src.context().keymaps,
    holdsKeys: () => {
      const a = src.actions();
      return canvas ? a.holdsKeys() : a.isActive() && src.yieldsKeys?.() !== true;
    },
    pointerOver: () => over,
    setPointerOver: (next) => { over = canvas !== null && next; },
    activate: (event) => {
      // The wheel listens in the capture phase, so an outer surface can hear an event before
      // the one it landed in: decide by where it landed, not by who heard it first.
      const keys = src.keys !== false;
      if (event !== undefined) {
        const landed = activatingSurface(event);
        if (landed !== null && landed !== canvas) return;
        // Two dispatchers can share one surface: a trial's camera listens on the pane its instrument
        // dispatches on. The first to activate keeps the event, and an instrument attaches first;
        // one with its keyboard off leaves the keys to the next.
        if (KEYED.has(event) || (!keys && CLAIMED.has(event))) return;
        CLAIMED.set(event, canvas);
        if (keys) KEYED.set(event, canvas);
      }
      src.actions().activate({ keys });
    },
    activateHandled: (event) => {
      if (canvas === null || KEYED.get(event) === canvas) return;
      const takeKeys = KEY_TAKERS.get(canvas)?.[0];
      if (takeKeys) {
        KEYED.set(event, canvas);
        takeKeys();
      } else if (CLAIMED.get(event) !== canvas) {
        src.actions().activate({ keys: false });
      }
      CLAIMED.set(event, canvas);
    },
    disposed: src.disposed,
  };
}

/** The dispatch context for a surface, with its live view-specific deps and rules. */
export function contextForView(
  base: () => DispatcherContext,
  target: () => DispatcherViewTarget,
  canvas: HTMLElement | null,
  toLocal: DispatcherContext['toLocal'],
): DispatcherContext {
  return {
    ...base(),
    depRegistry: withViewDeps(() => base().depRegistry, () => target().deps?.(), canvas),
    getRuleCtx: () => target().getRuleCtx?.(),
    viewId: target().id,
    ...(toLocal ? { toLocal } : {}),
  };
}

/**
 * The dispatch surface and the routed view's live deps, over the shared registry.
 */
export function withViewDeps(
  base: () => DepRegistry,
  overlay: () => Partial<DepSchema> | undefined,
  canvas: HTMLElement | null = null,
): DepRegistry {
  return {
    register: (name, source, options) => base().register(name, source, options),
    get: <K extends DepName>(name: K): DepSchema[K] | undefined => {
      if (name === 'inputSurface' && canvas) return canvas as DepSchema[K];
      const own = getOwn(overlay(), name);
      if (own !== undefined) return own as DepSchema[K];
      return base().get(name);
    },
  };
}

/**
 * The hover half of the pointer channel: a `hover` event for each move of the
 * pointer, marked `held` while a button is down, and the cursor shown for what
 * a press there would do.
 */
import { createCursorSink, resolveCursor, type CursorSink, type CursorSpec, type PaintedCursorState } from '@weasel-js/cursor';
import { actionCursor } from '../../actions/action';
import { capturedMoveOf, type DispatchCore } from '../dispatchCore';
import type { Dispatcher, ResolveOnlyResult } from '../dispatcherApi';
import { immediateRunParams } from '../inputFacts';
import type { InputEvent } from '../matcher';
import { pressOpens } from '../pressOpens';
import { underPointer, type UnderPointer } from '../underPointer';
import { anyBinding } from '../walk';
import { hoverReports, type Hover } from './hoverFacts';

type Mods = Pick<Hover, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;
const NO_MODS: Mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

const hoverOf = (e: Hover): Hover => ({
  clientX: e.clientX, clientY: e.clientY,
  altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
});

export interface HoverCursorInput {
  /** A pointer moved, and its move has been dispatched. */
  moved(e: PointerEvent): void;
  /** A pointer was released: re-resolve where it let go. */
  released(e: PointerEvent): void;
  /** The pointer left, or `e`'s did: a pointer other than the one hovering leaves the hover as it is. */
  onLeave(e?: PointerEvent): void;
  /** A modifier or hotkey changed, which re-routes the predicted drag with no pointer movement. */
  onKey(e: KeyboardEvent): void;
  /** The window lost focus, which hears no keyup or release from then on: the hover reads every modifier and button as
   *  let go. */
  blurred(): void;
  /** A dispatcher changed: a gesture in flight may show another cursor with no input to carry it, as a
   *  dwell elapsing under a held pointer does. */
  changed(): void;
  /** Withdraw everything shown for the pointer: the cursor, its painted position, and the trace's live prediction. */
  clear(): void;
}

/** Where the hover cursor writes: the surface's own sink, else one on `canvas`. A sink another channel shares keeps
 *  that channel's override until this one writes one of its own: only an override written here is cleared. */
function cursorOverride(
  canvas: HTMLElement | null,
  paintedCursor: () => PaintedCursorState | undefined,
  cursorSink: () => CursorSink | undefined,
): { apply(spec: CursorSpec | null): void; clear(): void } {
  const ownSink = createCursorSink({ element: () => canvas, painted: paintedCursor });
  // The sink showing this channel's override, null while it shows none.
  let wrote: CursorSink | null = null;
  const clear = (): void => {
    wrote?.setOverride(null);
    wrote = null;
  };
  return {
    apply: (spec) => {
      // The surface's sink can arrive after the first write, which must not stay on the sink it left.
      const next = cursorSink() ?? ownSink;
      if (wrote !== next) clear();
      if (spec === null) return clear();
      next.setOverride(resolveCursor(spec));
      wrote = next;
    },
    clear,
  };
}

/**
 * Idle, the cursor is the first of: an affordance hit's `cursor`; the
 * `Action.cursor` of the action a drag from here would route to; that of the
 * action a click here would route to; no override. Mid-gesture it is the
 * in-flight action's `activeCursor`.
 */
/**
 * Whether a binding hears a hover now: always with no pointer held, and with one held only when a binding in the
 * routed view hears held moves, so a drag nothing listens to is not hit-tested on every move. Asked on every move,
 * as a held shortcut can switch mid-press to a tool whose bindings do.
 */
function hoverHeard(pointersHeld: () => number, ctxNow: DispatchCore['ctxNow']): () => boolean {
  return () => pointersHeld() === 0 || anyBinding(ctxNow(), (s) => s.kind === 'hover' && s.held !== undefined);
}

/** `at`, routed to the view under it when no pointer is held: the route may still be a released drag's. A held pointer keeps the view it is pinned to. */
function routeIdle(core: Pick<DispatchCore, 'routeAt'>, pointersHeld: () => number, at: Hover): Hover {
  if (pointersHeld() === 0) core.routeAt(null, at.clientX, at.clientY);
  return at;
}

/** The cursor an idle pointer at `h` shows, `whereAt` answering what the last hover found there, with the trace
 *  offered what a press there would do. */
function idleCursor(
  core: Pick<DispatchCore, 'routeAt' | 'toWorld' | 'target' | 'dispatcherNow' | 'ctxNow'>,
  h: Hover,
  whereAt?: (h: Hover) => UnderPointer | undefined,
): CursorSpec | null {
  // Only idle: mid-gesture the cursor is the in-flight action's, so a pinned
  // pointer is never unpinned by a hover refresh.
  core.routeAt(null, h.clientX, h.clientY);
  const w = core.toWorld(h.clientX, h.clientY);
  const where = whereAt?.(h) ?? underPointer(core.target(), h, w);
  const ctx = core.ctxNow();
  const d = core.dispatcherNow();
  const press: InputEvent & { kind: 'pointerdown' } = { kind: 'pointerdown', x: w.x, y: w.y, clientX: h.clientX, clientY: h.clientY, ...where };
  if (ctx.trace?.recording()) ctx.trace.setLive(() => d.explain(pressOpens(d, press, ctx) ? { ...press, stage: 'press' } : press, ctx));
  if (where.affordance?.cursor) return where.affordance.cursor;
  const click: InputEvent = { ...press, kind: 'click', pressX: w.x, pressY: w.y };
  const cursorOf = (r: ResolveOnlyResult | null) => (r ? actionCursor(r.action, r.params) : undefined);
  const dragCursor = cursorOf(pressOpens(d, press, ctx) ?? d.resolveOnly(press, ctx));
  if (dragCursor !== undefined) return dragCursor;
  const hit = d.resolveOnly(click, ctx);
  if (!hit) return null;
  const params = immediateRunParams(click, hit.params, { ...hit, viewId: ctx.viewId, apple: ctx.apple });
  return actionCursor(hit.action, params) ?? null;
}

export interface HoverCursorSources {
  paintedCursor: () => PaintedCursorState | undefined;
  /** Pointers down on the canvas with any button, `heldPointers`' count. */
  pointersHeld: () => number;
  /** Every live dispatcher on the surface: a gesture in flight on any of them owns the cursor. */
  dispatchers: () => readonly Dispatcher[];
  /** The surface's own sink, which also holds its tool cursor. Without one
   *  the override is written to the canvas and removed when it clears. */
  cursorSink?: () => CursorSink | undefined;
}

/** The dispatcher a gesture is in flight on, the routed view's first. */
function flyingOn(core: Pick<DispatchCore, 'dispatcherNow'>, dispatchers: () => readonly Dispatcher[]): Dispatcher | null {
  const routed = core.dispatcherNow();
  if (routed.inFlight().size > 0) return routed;
  return dispatchers().find((d) => d.inFlight().size > 0) ?? null;
}

export function hoverCursorInput(core: DispatchCore, src: HoverCursorSources): HoverCursorInput {
  const { paintedCursor, pointersHeld } = src;
  const { canvas, dispatcherNow, ctxNow } = core;
  const override = cursorOverride(canvas, paintedCursor, src.cursorSink ?? (() => undefined));
  let last: Hover | null = null;
  let lastPointer: number | null = null;
  const over = new Map<number, Hover>();
  /** Whether a gesture was in flight at the last notify. */
  let flying = false;
  const outside = new Set<number>();
  /** What the last move found under the pointer, so its hover and its cursor hit-test once. */
  const reports = hoverReports(core, pointersHeld);
  const heard = hoverHeard(pointersHeld, ctxNow);

  /** Mid-gesture, the in-flight action's cursor, and no prediction of what a press would do. */
  const showFlying = (on: Dispatcher): void => {
    ctxNow().trace?.setLive(null);
    override.apply(on.inFlightCursor());
  };

  const resolve = (reuseHit: boolean): void => {
    if (!canvas || !last) return;
    const on = flyingOn(core, src.dispatchers);
    if (pointersHeld() > 0 || on) {
      showFlying(on ?? dispatcherNow());
      return;
    }
    override.apply(idleCursor(core, last, reuseHit ? reports.whereAt : undefined));
  };

  /** Place a painted cursor at the pointer, after the cursor is chosen: a position written ahead of the choice that
   *  first selects a painted cursor is discarded. Guarded on `active()`, so a CSS cursor costs no layout read. */
  const placePainted = (): void => {
    const painted = paintedCursor();
    if (!painted?.active() || !canvas || !last) return;
    const local = core.toCanvasLocal(last.clientX, last.clientY);
    painted.setPointer(local.x, local.y);
  };

  const refresh = (reuseHit = false): void => {
    resolve(reuseHit);
    placePainted();
  };
  // A tick later, so state the event changed (hotkey stack, active tool,
  // selection) has committed before the prediction reruns.
  const refreshSoon = (): void => {
    setTimeout(() => { if (!core.disposed()) refresh(); }, 0);
  };

  const clear = (): void => {
    if (last) {
      ctxNow().trace?.setLive(null);
      paintedCursor()?.clearPointer();
    }
    reports.forget();
    last = null;
    lastPointer = null;
    over.clear();
    outside.clear();
    override.clear();
  };

  /** The resting pointer's modifiers are now `m`. */
  const remod = (m: Mods): void => {
    if (!last) return;
    const prev = last;
    for (const [id, at] of over) over.set(id, { ...at, altKey: m.altKey, ctrlKey: m.ctrlKey, metaKey: m.metaKey, shiftKey: m.shiftKey });
    last = lastPointer === null ? null : over.get(lastPointer) ?? null;
    if (!last) return;
    const changed = prev.altKey !== last.altKey || prev.ctrlKey !== last.ctrlKey
      || prev.metaKey !== last.metaKey || prev.shiftKey !== last.shiftKey;
    // A modifier changing over a resting pointer is a hover with new modifiers.
    if (changed && heard()) reports.hover(routeIdle(core, pointersHeld, last));
    refreshSoon();
  };

  const reportMove = (at: Hover): void => {
    if (heard()) reports.hover(at);
    else reports.unheard();
    refresh(true);
  };

  const leave = (e?: PointerEvent): void => {
    if (e) {
      over.delete(e.pointerId);
      if (e.pointerId !== lastPointer) return;
    }
    reports.leave(last);
    const next = e ? [...over.entries()].at(-1) : undefined;
    if (!next) {
      clear();
      return;
    }
    [lastPointer, last] = next;
    core.routeAt(lastPointer, last.clientX, last.clientY);
    reportMove(last);
  };

  return {
    moved(e) {
      if (capturedMoveOf(canvas, e) === 'outside') {
        leave(e);
        outside.add(e.pointerId);
        return;
      }
      outside.delete(e.pointerId);
      last = hoverOf(e);
      lastPointer = e.pointerId;
      over.delete(lastPointer);
      over.set(lastPointer, last);
      reportMove(last);
    },
    released(e) {
      if (outside.delete(e.pointerId)) return;
      const at = hoverOf(e);
      if (e.pointerId !== lastPointer && lastPointer !== null) {
        if (over.has(e.pointerId)) over.set(e.pointerId, at);
        refreshSoon();
        return;
      }
      last = at;
      lastPointer = e.pointerId;
      over.set(lastPointer, at);
      reports.released(routeIdle(core, pointersHeld, at));
      refreshSoon();
    },
    onLeave: leave,
    onKey: remod,
    blurred: () => { remod(NO_MODS); },
    changed() {
      const was = flying;
      const on = flyingOn(core, src.dispatchers);
      flying = on !== null;
      if (!canvas || !last) return;
      if (on) {
        showFlying(on);
        placePainted();
      }
      // The last gesture ended with no release or keyup over the pointer to resolve the idle cursor.
      else if (was) refreshSoon();
    },
    clear,
  };
}

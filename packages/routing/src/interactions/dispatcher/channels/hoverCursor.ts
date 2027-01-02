/**
 * The hover half of the pointer channel: a `hover` event for each move of the
 * pointer, marked `held` while a button is down, and the cursor shown for what
 * a press there would do.
 */
import { createCursorSink, resolveCursor, type CursorSink, type CursorSpec, type PaintedCursorState } from '@weasel-js/cursor';
import { reportsButtons } from '@weasel-js/gestures';
import { actionCursor } from '../../actions/action';
import type { DispatchCore } from '../dispatchCore';
import { capturedHoverOver, capturedMoveOf, releasedOver } from '../surface/pointerHit';
import type { Dispatcher, ResolveOnlyResult } from '../contract/dispatcherApi';
import { immediateRunParams } from '../surface/inputFacts';
import type { InputEvent } from '../routes/matcher';
import { admitsResolvedPress, pressOpens, resolvePress } from '../records/pressOpens';
import { underPointer, type UnderPointer } from '../surface/underPointer';
import { anyBinding } from '../routes/walk';
import { hoverReports, type Hover } from './hoverFacts';

type Mods = Pick<Hover, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;
const NO_MODS: Mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

type PointerHover = Hover & Pick<PointerEvent, 'pointerType'>;

const hoverOf = (e: PointerEvent): PointerHover => ({
  pointerType: e.pointerType,
  clientX: e.clientX, clientY: e.clientY,
  altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
});

export interface HoverCursorInput {
  /** A press admitted by this surface establishes its position without reporting a hover. */
  pressed(e: PointerEvent): void;
  /** A pointer moved, and its move has been dispatched. */
  moved(e: PointerEvent): void;
  /** A pointer was released: re-resolve where it let go, or off the canvas, leave as it does. */
  released(e: PointerEvent): void;
  /** The browser canceled a pointer: it leaves, wherever it was. */
  canceled(pointerId: number): void;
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

/** Each channel owns its own entry, including on a sink shared with other channels. */
function cursorOverride(
  canvas: HTMLElement | null,
  paintedCursor: () => PaintedCursorState | undefined,
  cursorSink: () => CursorSink | undefined,
  disposed: () => boolean,
): { apply(spec: CursorSpec | null): void; clear(): void } {
  const ownSink = createCursorSink({ element: () => canvas, painted: paintedCursor });
  const owner = {};
  let wrote: CursorSink | null = null;
  const clear = (): void => {
    wrote?.setOverride(null, owner);
    wrote = null;
  };
  return {
    apply: (spec) => {
      if (disposed()) return;
      // The surface's sink can arrive after the first write, which must not stay on the sink it left.
      const next = cursorSink() ?? ownSink;
      if (wrote !== next) clear();
      if (spec === null) return clear();
      next.setOverride(resolveCursor(spec), owner);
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

/** The cursor an idle pointer at `h` shows, `whereAt` answering what the last hover found there, with the trace
 *  offered what a press there would do; null where `h` maps to nothing. */
function idleCursor(
  core: Pick<DispatchCore, 'routeAt' | 'toWorld' | 'target' | 'dispatcherNow' | 'ctxNow'>,
  h: Hover,
  presses: 'all' | 'resolved',
  whereAt?: (h: Hover) => UnderPointer | undefined,
): CursorSpec | null {
  // Only idle: mid-gesture the cursor is the in-flight action's, so a pinned
  // pointer is never unpinned by a hover refresh.
  core.routeAt(null, h.clientX, h.clientY);
  const w = core.toWorld(h.clientX, h.clientY);
  if (!w) {
    core.ctxNow().trace?.setLive(null);
    return null;
  }
  const where = whereAt?.(h) ?? underPointer(core.target(), h, w);
  const ctx = core.ctxNow();
  const d = core.dispatcherNow();
  const press: InputEvent & { kind: 'pointerdown' } = { kind: 'pointerdown', x: w.x, y: w.y, clientX: h.clientX, clientY: h.clientY, ...where };
  if (ctx.trace?.recording()) ctx.trace.setLive(() => d.explain(pressOpens(d, press, ctx) ? { ...press, stage: 'press' } : press, ctx));
  if (where.affordance?.cursor) return where.affordance.cursor;
  const click: InputEvent = { ...press, kind: 'click', pressX: w.x, pressY: w.y };
  const cursorOf = (r: ResolveOnlyResult | null) => (r ? actionCursor(r.action, r.params) : undefined);
  const resolved = resolvePress(d, press, ctx);
  const dragCursor = cursorOf(resolved);
  if (dragCursor !== undefined) return dragCursor;
  if (presses === 'resolved' && !admitsResolvedPress(press, ctx, resolved)) return null;
  const hit = d.resolveOnly(click, ctx);
  if (!hit) return null;
  const params = immediateRunParams(click, hit.params, { ...hit, viewId: ctx.viewId, apple: ctx.apple });
  return actionCursor(hit.action, params) ?? null;
}

export interface HoverCursorSources {
  through?: boolean;
  enabled?: boolean;
  presses?: () => 'all' | 'resolved';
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

function hoverPainting(
  core: DispatchCore,
  src: HoverCursorSources,
  point: () => Hover | null,
  whereAt: (at: Hover) => UnderPointer | undefined,
) {
  const { canvas, ctxNow, dispatcherNow } = core;
  const { paintedCursor, pointersHeld } = src;
  const override = cursorOverride(canvas, paintedCursor, src.cursorSink ?? (() => undefined), core.disposed);

  const restingLocal = () => {
    const at = point();
    return at && core.toCanvasLocal(at.clientX, at.clientY);
  };
  const place = (at: Hover): void => {
    const painted = paintedCursor();
    if (!painted || !canvas || core.disposed()) return;
    // Measuring the canvas on every move is worth it only for a cursor drawn there; one shown later, with the pointer
    // still at rest, measures then.
    if (!painted.active()) {
      painted.setPointerFrom(restingLocal);
      return;
    }
    const local = core.toCanvasLocal(at.clientX, at.clientY);
    if (local) painted.setPointer(local.x, local.y);
    else painted.clearPointer();
  };

  const showFlying = (on: Dispatcher): void => {
    ctxNow().trace?.setLive(null);
    override.apply(on.inFlightCursor());
  };

  const refresh = (reuseHit = false): void => {
    const at = point();
    if (!canvas || !at || core.disposed()) return;
    const on = flyingOn(core, src.dispatchers);
    if (pointersHeld() > 0 || on) showFlying(on ?? dispatcherNow());
    else if (src.enabled !== false) override.apply(idleCursor(core, at, src.presses?.() ?? 'all', reuseHit ? whereAt : undefined));
    else override.clear();
    place(at);
  };

  // Wait for changes the input made to commit before rerunning prediction.
  const refreshSoon = (): void => {
    if (!core.disposed()) setTimeout(refresh, 0);
  };

  let flying = false;
  return {
    refresh, refreshSoon,
    changed() {
      const was = flying;
      const on = flyingOn(core, src.dispatchers);
      flying = on !== null;
      const at = point();
      if (!canvas || !at || core.disposed()) return;
      if (on) {
        showFlying(on);
        place(at);
      } else if (was) refreshSoon();
    },
    clear() {
      if (point()) {
        ctxNow().trace?.setLive(null);
        paintedCursor()?.clearPointer();
      }
      override.clear();
    },
  };
}

function reportLeave(core: DispatchCore, reports: ReturnType<typeof hoverReports>, last: Hover | null, id: number | null): void {
  const routed = core.saveRoute();
  try {
    if (last) core.routeAt(id, last.clientX, last.clientY);
    reports.leave(last);
  } finally {
    core.restoreRoute(routed, true);
  }
}

/** Reports a move, or the hover's exit where a captured pointer is over something that covers the canvas. */
function moveReporter(
  core: DispatchCore, through: boolean | undefined, heard: () => boolean,
  reports: ReturnType<typeof hoverReports>, paint: ReturnType<typeof hoverPainting>,
): (at: Hover, captured?: PointerEvent) => void {
  return (at, captured) => {
    const hearsMove = heard();
    if (captured && core.canvas && (hearsMove || reports.owesExit()) && !capturedHoverOver(core.canvas, captured, through)) {
      reports.leave(null);
      paint.refresh();
      return;
    }
    if (!hearsMove) {
      reports.unheard(at);
      paint.refresh(true);
      return;
    }
    paint.refresh(!reports.hover(at));
  };
}

export function hoverCursorInput(core: DispatchCore, src: HoverCursorSources): HoverCursorInput {
  const { pointersHeld } = src;
  let last: PointerHover | null = null;
  let lastPointer: number | null = null;
  const over = new Map<number, PointerHover>();
  /** Held pointers that left the canvas: what one does outside shows nothing until it is back. */
  const outside = new Set<number>();
  const reports = hoverReports(core, pointersHeld);
  const heard = src.enabled === false ? () => false : hoverHeard(pointersHeld, core.ctxNow);
  const paint = hoverPainting(core, src, () => last, reports.whereAt);
  const reportMove = moveReporter(core, src.through, heard, reports, paint);

  const clear = (): void => {
    paint.clear();
    reports.forget();
    last = null;
    lastPointer = null;
    over.clear();
  };

  const updateMods = (m: Mods): void => {
    const mods = { altKey: m.altKey, ctrlKey: m.ctrlKey, metaKey: m.metaKey, shiftKey: m.shiftKey };
    for (const [id, at] of over) over.set(id, { ...at, ...mods });
    if (last) last = { ...last, ...mods };
  };

  const remod = (m: Mods): void => {
    if (core.disposed() || !last || lastPointer === null) return;
    const changed = last.altKey !== m.altKey || last.ctrlKey !== m.ctrlKey
      || last.metaKey !== m.metaKey || last.shiftKey !== m.shiftKey;
    updateMods(m);
    const next = last!;
    if (changed) {
      core.routeAt(lastPointer, next.clientX, next.clientY);
      if (heard()) reports.hover(next);
    }
    paint.refreshSoon();
  };

  const leave = (pointerId?: number, mods?: Mods): void => {
    if (core.disposed()) return;
    if (mods) updateMods(mods);
    if (pointerId !== undefined) {
      over.delete(pointerId);
      if (pointerId !== lastPointer) return;
    }
    const next = pointerId !== undefined ? [...over.entries()].at(-1) : undefined;
    if (!next) {
      reportLeave(core, reports, last, lastPointer);
      clear();
      return;
    }
    [lastPointer, last] = next;
    core.routeAt(lastPointer, last.clientX, last.clientY);
    reportMove(last);
  };

  /** The pointer is gone, or let go off the canvas: whatever it still showed there leaves with it. */
  const gone = (pointerId: number, mods?: Mods): void => {
    outside.delete(pointerId);
    leave(pointerId, mods);
  };

  /** Whether `e` is a held pointer's move somewhere off the canvas it left. */
  const stillOutside = (e: PointerEvent): boolean => outside.has(e.pointerId) && core.canvas !== null
    && capturedMoveOf(core.canvas, e) === null && !e.composedPath().includes(core.canvas);

  const remember = (e: PointerEvent): PointerHover => {
    outside.delete(e.pointerId);
    last = hoverOf(e);
    lastPointer = e.pointerId;
    over.delete(lastPointer);
    over.set(lastPointer, last);
    return last;
  };

  return {
    pressed: remember,
    moved(e) {
      if (core.disposed() || stillOutside(e)) return;
      const captured = capturedMoveOf(core.canvas, e);
      if (reportsButtons(e) && pointersHeld() === 0) {
        leave(e.pointerId, e);
        return;
      }
      if (captured === 'outside') {
        leave(e.pointerId, e);
        outside.add(e.pointerId);
        return;
      }
      reportMove(remember(e), captured === 'inside' ? e : undefined);
    },
    released(e) {
      if (core.disposed()) return;
      if (!core.canvas || !releasedOver(core.canvas, e, src.through)) return gone(e.pointerId, e);
      outside.delete(e.pointerId);
      const at = hoverOf(e);
      if (e.pointerId !== lastPointer && lastPointer !== null) {
        if (over.has(e.pointerId)) over.set(e.pointerId, at);
        paint.refreshSoon();
        return;
      }
      last = at;
      lastPointer = e.pointerId;
      over.set(lastPointer, at);
      core.routeAt(e.pointerId, at.clientX, at.clientY);
      reports.released(at);
      paint.refreshSoon();
    },
    canceled: gone,
    onLeave(e) {
      if (e && e.buttons !== 0) outside.add(e.pointerId);
      leave(e?.pointerId, e);
    },
    onKey: remod,
    blurred() {
      for (const [id, at] of over) {
        if (at.pointerType !== 'touch' || id === lastPointer) continue;
        over.delete(id);
        outside.delete(id);
      }
      if (last?.pointerType === 'touch' && lastPointer !== null) gone(lastPointer, NO_MODS);
      else remod(NO_MODS);
    },
    changed: paint.changed,
    clear() {
      if (core.disposed()) return;
      outside.clear();
      clear();
    },
  };
}

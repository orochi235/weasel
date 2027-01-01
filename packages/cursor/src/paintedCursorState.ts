/**
 * The painted cursor a surface is currently showing, shared between whoever
 * decides it and the layer that draws it.
 *
 * Two slots rather than one, mirroring the precedence the cursor pipeline
 * already has: `<Canvas>` writes the active tool's cursor to `base` from
 * render, and the hover pump writes an affordance's or an action's cursor to
 * `override` imperatively. The override wins while it is set, and clearing it
 * restores the base without a React commit — the same reason the pump uses an
 * inline style for the CSS tier.
 */

import { createEmitter } from '@weasel-js/registry';
import type { ResolvedCursor } from './resolve';

/** The painted arm of `ResolvedCursor` — what this module stores. */
export type PaintedCursor = Extract<ResolvedCursor, { kind: 'painted' }>;

/** One frame's worth of painted cursor: which glyph, and where. */
export interface PaintedCursorFrame {
  readonly cursor: PaintedCursor;
  /** Pointer position in the layer's own space: canvas-local CSS px. */
  readonly at: { readonly x: number; readonly y: number };
}

/** What an override holds: a cursor to paint, or `'none'` for a CSS cursor showing, which paints nothing. */
export type PaintedOverride = PaintedCursor | 'none';

/** A surface's painted cursor, in two slots: a base and an override that wins while set. */
export interface PaintedCursorState {
  /** The active tool's cursor. The store copies it, so one edited in place shows once it is set again. */
  setBase(cursor: PaintedCursor | null): void;
  /**
   * An affordance's or action's cursor; wins over the base while set. `'none'` is a CSS cursor showing: nothing is
   * painted, the base included. A cursor is copied, as `setBase` copies its own.
   *
   * Each writer holds its own entry, named by `owner`, any object; without one, the write is the anonymous writer's.
   * The entry written last among those set shows, and null withdraws only `owner`'s, so clearing one writer's override
   * shows the one written before it and never a withdrawn one.
   */
  setOverride(cursor: PaintedOverride | null, owner?: object): void;
  /** Withdraws every writer's override. */
  clearOverrides(): void;
  /** The override showing, or with `owner`, that writer's own entry: the cursor, `'none'`, or null. */
  getOverride(owner?: object): PaintedOverride | null;
  /** Canvas-local CSS px. */
  setPointer(x: number, y: number): void;
  /** Says how to find the pointer, for a pointer path that measures nothing while nothing is painted: `read` runs
   *  only when `current()` has a cursor to draw, and answers null where the pointer maps to nowhere. It holds until
   *  next pointer update. If the read changes the cursor or clears or sets the pointer, the frame uses that state.
   *  A replacement reader runs on the next frame. Each call is a possible move, including with the same reader,
   *  so it notifies while a cursor is painted. Changes made by a reader notify after the current frame. */
  setPointerFrom(read: () => PaintedCursorFrame['at'] | null): void;
  /** Pointer left the surface: nothing to draw until it returns. */
  clearPointer(): void;
  /**
   * Whether a painted cursor is set at all, regardless of where the pointer is.
   *
   * Lets the pointer path skip measuring the canvas rect on every move in the
   * overwhelmingly common case where the compositor is drawing the cursor and
   * nothing here needs its position: it leaves a `setPointerFrom` instead.
   */
  active(): boolean;
  /** What the layer should draw this frame, or null for none. */
  current(): PaintedCursorFrame | null;
  /** Run `fn` when what `current()` draws may have changed: glyph, mark, angle, size, world radius, or position.
   *  Notifications caused by a pointer reader are deferred until after the current frame.
   *  A fallback-only change is stored without a call. Read `current()` afresh when you need the fallback. */
  subscribe(fn: () => void): () => void;
}

/** `===`, but `NaN` is itself: a write of the same `NaN` changes nothing drawn. */
const sameNumber = (a: number | undefined, b: number | undefined): boolean => a === b || (a !== a && b !== b);

/**
 * Whether two cursors draw the same: structural, not `Object.is`, and blind to
 * `fallback`, which draws nothing. Both writers rebuild their cursor object from a
 * spec every time they run — the pump on every pointermove, `<Canvas>` on
 * every render — so identity comparison would report a change constantly and
 * drive a repaint per pointer event.
 */
function same(a: PaintedOverride | null, b: PaintedOverride | null): boolean {
  if (a === b) return true;
  if (!a || !b || a === 'none' || b === 'none') return false;
  return (
    a.glyph === b.glyph &&
    a.mark === b.mark &&
    sameNumber(a.angle, b.angle) &&
    sameNumber(a.size, b.size) &&
    sameNumber(a.worldRadius, b.worldRadius)
  );
}

/** The owner a write without one is held under. */
const ANONYMOUS = {};

/** An empty store: no cursor set, pointer outside the surface. */
export function createPaintedCursorState(): PaintedCursorState {
  let base: PaintedCursor | null = null;
  /** Each writer's override, oldest write first. */
  const overrides = new Map<object, PaintedOverride>();
  let override: PaintedOverride | null = null;
  let at: PaintedCursorFrame['at'] | (() => PaintedCursorFrame['at'] | null) | null = null;
  const changed = createEmitter();
  let measuring = 0;
  let owed = false;
  let scheduled = false;
  const notify = (): void => {
    if (measuring) owed = true;
    else changed.emit();
  };
  const measure = (read: () => PaintedCursorFrame['at'] | null): PaintedCursorFrame['at'] | null => {
    ++measuring;
    try {
      return read();
    } finally {
      if (--measuring === 0 && owed && !scheduled) {
        scheduled = true;
        setTimeout(() => {
          scheduled = false;
          owed = false;
          changed.emit();
        }, 0);
      }
    }
  };
  const shown = (): PaintedCursor | null => (override === 'none' ? null : override ?? base);
  /** Shows the entry written last, notifying where that changes what is drawn. */
  const reshow = (): void => {
    let last: PaintedOverride | null = null;
    for (const entry of overrides.values()) last = entry;
    const drawn = same(override, last);
    override = last;
    if (!drawn) notify();
  };

  return {
    setBase(cursor) {
      const drawn = same(base, cursor);
      base = cursor && { ...cursor };
      if (!drawn) notify();
    },
    setOverride(cursor, owner = ANONYMOUS) {
      overrides.delete(owner);
      if (cursor !== null) overrides.set(owner, cursor === 'none' ? cursor : { ...cursor });
      reshow();
    },
    clearOverrides() {
      overrides.clear();
      reshow();
    },
    getOverride(owner) {
      return owner === undefined ? override : overrides.get(owner) ?? null;
    },
    setPointer(x, y) {
      // A moved pointer only matters while something is being painted; a
      // notify per pointermove otherwise would request a redraw per event
      // for a cursor the compositor is drawing itself.
      if (at && typeof at !== 'function' && sameNumber(at.x, x) && sameNumber(at.y, y)) return;
      at = { x, y };
      if (shown()) notify();
    },
    setPointerFrom(read) {
      // Every call may mean a move, the same reader included: a host's reader of its latest point answers anew.
      at = read;
      if (shown()) notify();
    },
    clearPointer() {
      if (at === null) return;
      at = null;
      notify();
    },
    active() {
      return shown() !== null;
    },
    current() {
      let cursor = shown();
      if (!cursor) return null;
      let point = at;
      if (typeof point === 'function') {
        const measured = measure(point);
        cursor = shown();
        point = typeof at === 'function' ? measured : at;
      }
      return cursor && point ? { cursor, at: point } : null;
    },
    subscribe: changed.subscribe,
  };
}

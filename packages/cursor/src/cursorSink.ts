/**
 * Where a surface's cursor is written: the `cursor` style of its element, and
 * the painted-cursor state its layer draws from.
 *
 * Two slots, as `PaintedCursorState` has: a base (the active tool's cursor)
 * and an override (an affordance's or action's) that wins while it is set.
 * One writer owns the element's style, so clearing the override puts the base
 * back; two writers sharing that one inline property cannot.
 */

import type { PaintedCursorState } from './paintedCursorState';

type PaintedOverride = ReturnType<PaintedCursorState['getOverride']>;
import type { ResolvedCursor } from './resolve';

/** The one writer of a surface's cursor: a base slot and an override slot that wins while set. */
export interface CursorSink {
  /** The cursor shown while nothing overrides it, or null for none. `rest`
   *  is the CSS value shown then, the element's own cursor where it has one. */
  setBase(cursor: ResolvedCursor | null, rest?: string): void;
  /** A cursor that wins over the base while set. Null clears it. */
  setOverride(cursor: ResolvedCursor | null): void;
  /** Gives up the base: the element gets back the cursor it showed before the sink wrote one, and the painted base
   *  clears. An override still set keeps showing until it clears. */
  release?(): void;
}

/** What a {@link CursorSink} writes to: an element's `cursor` style and the painted-cursor state. */
export interface CursorSinkTarget {
  /** The element whose `cursor` style is written, read at each write. */
  element: () => { style: {
    cursor: string;
    getPropertyPriority?(name: string): string;
    setProperty?(name: string, value: string, priority: string): void;
  } } | null | undefined;
  /** The painted tier's state, read at each write. Without one, a painted cursor shows its fallback. */
  painted: () => PaintedCursorState | undefined;
}

/** A painted cursor is two writes: the native one gets out of the way, and
 *  the layer is told what to draw. With no layer, its fallback shows instead. */
const cssOf = (cursor: ResolvedCursor, layer = true): string =>
  (cursor.kind === 'css' ? cursor.css : layer ? 'none' : cursor.fallback ?? 'default');

const shown = (cursor: ResolvedCursor | null): ResolvedCursor | null =>
  (cursor !== null && cssOf(cursor) !== '' ? cursor : null);

/**
 * A sink over `target`. Until `setBase` is called it owns only what it wrote:
 * an override is written and later removed, putting back the cursor it replaced
 * unless other code has written one since, and a cursor some other code put on
 * the element or the painted state is otherwise left alone. When `element()`
 * starts answering another element, the one it wrote to is given back what it
 * showed before the sink wrote there; when `painted()` starts answering another state, the slots it
 * set on the old one are cleared.
 */
export function createCursorSink(target: CursorSinkTarget): CursorSink {
  type El = NonNullable<ReturnType<CursorSinkTarget['element']>>;
  type Declaration = { css: string; priority: string };
  const read = (el: El): Declaration => ({
    css: el.style.cursor,
    priority: el.style.getPropertyPriority?.('cursor') ?? '',
  });
  const matches = (a: Declaration, b: Declaration): boolean => a.css === b.css && a.priority === b.priority;
  let base: ResolvedCursor | null = null;
  let rest = '';
  let override: ResolvedCursor | null = null;
  let ownsBase = false;
  /** The painted override the sink last wrote, and the one it replaced, which clearing puts back unless other code
   *  has written one since. */
  let paintedOverride: { wrote: PaintedOverride; prior: PaintedOverride } | null = null;
  /** The element the sink last wrote, what it showed before, and what the sink wrote there. */
  let written: { el: El; prior: Declaration; wrote: Declaration } | null = null;
  let paintedTo: PaintedCursorState | undefined;

  const giveBack = (): void => {
    if (!written) return;
    const { el, prior, wrote } = written;
    written = null;
    if (!matches(read(el), wrote)) return;
    if (prior.priority && el.style.setProperty) el.style.setProperty('cursor', prior.css, prior.priority);
    else el.style.cursor = prior.css;
  };

  const dropOverride = (painted: PaintedCursorState): void => {
    const owned = paintedOverride;
    paintedOverride = null;
    if (ownsBase) painted.setOverride(null);
    else if (owned && painted.getOverride() === owned.wrote) painted.setOverride(owned.prior);
  };

  const writePainted = (): void => {
    const painted = target.painted();
    if (paintedTo && paintedTo !== painted) {
      if (ownsBase) paintedTo.setBase(null);
      if (ownsBase || paintedOverride) dropOverride(paintedTo);
    }
    paintedTo = painted;
    if (!painted) return;
    if (ownsBase) painted.setBase(base?.kind === 'painted' ? base : null);
    if (override !== null) {
      const now = painted.getOverride();
      const prior = ownsBase ? null : paintedOverride && now === paintedOverride.wrote ? paintedOverride.prior : now;
      // A CSS override silences the layer too, or a painted base keeps drawing
      // under the native cursor.
      const wrote = override.kind === 'painted' ? override : 'none';
      paintedOverride = { wrote, prior };
      painted.setOverride(wrote);
    } else if (ownsBase || paintedOverride) {
      dropOverride(painted);
    }
  };

  const write = (): void => {
    writePainted();
    const el = target.element();
    if (written && written.el !== el) giveBack();
    if (!el) return;
    const layer = paintedTo !== undefined;
    const css = override ? cssOf(override, layer) : ownsBase ? (base ? cssOf(base, layer) : rest) : null;
    if (css === null) {
      giveBack();
      return;
    }
    // Other code wrote over the sink's cursor since: that is what to put back now.
    const current = read(el);
    const prior = written && matches(current, written.wrote) ? written.prior : current;
    el.style.cursor = css;
    // The style hands back its own serialization (`'Grab '` reads `'grab'`), which is what later reads compare.
    written = { el, prior, wrote: read(el) };
  };

  return {
    setBase(cursor, restCss = '') {
      base = shown(cursor);
      rest = restCss;
      ownsBase = true;
      write();
    },
    setOverride(cursor) {
      override = shown(cursor);
      write();
    },
    release() {
      if (!ownsBase) return;
      ownsBase = false;
      base = null;
      rest = '';
      paintedTo?.setBase(null);
      write();
    },
  };
}

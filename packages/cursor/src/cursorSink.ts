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

import type { ResolvedCursor } from './resolve';

type PaintedOverride = ReturnType<PaintedCursorState['getOverride']>;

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

/** What a sink has written to one painted state. */
interface Attachment {
  /** Whether the base there is the sink's, which makes the override slot its own too. */
  base: boolean;
  /** The override the sink last wrote, and the one it replaced, which clearing puts back unless other code has
   *  written one since. */
  override: { readonly wrote: PaintedOverride; readonly prior: PaintedOverride } | null;
}

/** What a sink wants a painted state to show. */
interface PaintedWant {
  readonly ownsBase: boolean;
  readonly base: ResolvedCursor | null;
  readonly override: ResolvedCursor | null;
}

/**
 * Brings painted states to what a sink wants: `painted` to `want`, and every other it wrote to back to what it held.
 * A state's subscribers run on each write and may write the sink again. The records are therefore updated before each
 * write, so the nested call finishes the whole job from them, and this one stops as soon as one has run. Answers
 * whether none did.
 */
function paintedWriter(): (painted: PaintedCursorState | undefined, want: PaintedWant) => boolean {
  const attachments = new Map<PaintedCursorState, Attachment>();
  let writes = 0;

  const clearOverride = (store: PaintedCursorState, at: Attachment): void => {
    const owned = at.override;
    at.override = null;
    if (at.base) store.setOverride(null);
    else if (owned && store.getOverride() === owned.wrote) store.setOverride(owned.prior);
  };
  const clearBase = (store: PaintedCursorState, at: Attachment): void => {
    if (!at.base) return;
    at.base = false;
    store.setBase(null);
  };
  const writeOverride = (store: PaintedCursorState, at: Attachment, cursor: ResolvedCursor): void => {
    const now = store.getOverride();
    const prior = at.base ? null : at.override && now === at.override.wrote ? at.override.prior : now;
    // A CSS override silences the layer too, or a painted base keeps drawing
    // under the native cursor.
    const wrote = cursor.kind === 'painted' ? cursor : 'none';
    at.override = { wrote, prior };
    store.setOverride(wrote);
  };

  return (painted, want) => {
    const write = ++writes;
    const superseded = (): boolean => write !== writes;
    for (const [store, at] of attachments) {
      if (store === painted) continue;
      clearOverride(store, at);
      if (superseded()) return false;
      clearBase(store, at);
      if (superseded()) return false;
      attachments.delete(store);
    }
    if (!painted) return true;
    const at = attachments.get(painted) ?? { base: false, override: null };
    attachments.set(painted, at);
    if (want.ownsBase) {
      at.base = true;
      painted.setBase(want.base?.kind === 'painted' ? want.base : null);
    } else clearBase(painted, at);
    if (superseded()) return false;
    if (want.override) writeOverride(painted, at, want.override);
    else clearOverride(painted, at);
    if (superseded()) return false;
    // Holding neither slot, the sink has nothing there to give back, and must not keep the state alive.
    if (!at.base && !at.override && attachments.get(painted) === at) attachments.delete(painted);
    return true;
  };
}

/** A painted cursor is two writes: the native one gets out of the way, and
 *  the layer is told what to draw. With no layer, its fallback shows instead. */
const cssOf = (cursor: ResolvedCursor, layer = true): string =>
  (cursor.kind === 'css' ? cursor.css : layer ? 'none' : cursor.fallback ?? 'default');

const shown = (cursor: ResolvedCursor | null): ResolvedCursor | null =>
  (cursor !== null && cssOf(cursor) !== '' ? cursor : null);

/** How many CSS strings a sink remembers the element's verdict on. The hover pump writes on every move, mostly the
 *  same few strings; a brush resized continuously bakes a new one each step. */
const VERDICTS = 64;

/**
 * A sink over `target`. Until `setBase` is called it owns only what it wrote:
 * an override is written and later removed, putting back the cursor it replaced
 * unless other code has written one since, and a cursor some other code put on
 * the element or the painted state is otherwise left alone. When `element()`
 * starts answering another element, the one it wrote to is given back what it
 * showed before the sink wrote there; when `painted()` starts answering another state, the slots it
 * set on the old one are cleared. A CSS cursor the element refuses counts as none, on both tiers: a refused override
 * shows the base, and a refused base shows `rest`.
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
  /** The element the sink last wrote, what it showed before, and what the sink wrote there. */
  let written: { el: El; prior: Declaration; wrote: Declaration } | null = null;
  const writePainted = paintedWriter();

  const restore = (el: El, to: Declaration): void => {
    if (to.priority && el.style.setProperty) el.style.setProperty('cursor', to.css, to.priority);
    else el.style.cursor = to.css;
  };
  const giveBack = (): void => {
    if (!written) return;
    const { el, prior, wrote } = written;
    written = null;
    if (matches(read(el), wrote)) restore(el, prior);
  };

  const verdicts = new Map<string, boolean>();
  /** Whether the element takes `css` as its cursor. A refused assignment and an unchanged value look alike, so the
   *  value is cleared first, and what the element showed is put back after. With no element, every value is taken. */
  const takes = (el: El | null | undefined, css: string): boolean => {
    if (!el) return true;
    const known = verdicts.get(css);
    if (known !== undefined) return known;
    const before = read(el);
    el.style.cursor = '';
    el.style.cursor = css;
    const taken = el.style.cursor !== '';
    restore(el, before);
    if (verdicts.size >= VERDICTS) verdicts.delete(verdicts.keys().next().value!);
    verdicts.set(css, taken);
    return taken;
  };

  const write = (): void => {
    const painted = target.painted();
    const el = target.element();
    const layer = painted !== undefined;
    // A cursor the element refuses is no cursor, as an empty one is: a refused override falls through to the base, a
    // refused base to `rest`. Decided before either tier is written, so both follow it.
    const taken = (cursor: ResolvedCursor | null): ResolvedCursor | null =>
      (cursor && takes(el, cssOf(cursor, layer)) ? cursor : null);
    const over = taken(override);
    const under = taken(base);
    if (!writePainted(painted, { ownsBase, base: under, override: over })) return;
    if (written && written.el !== el) giveBack();
    if (!el) return;
    const css = over ? cssOf(over, layer) : ownsBase ? (under ? cssOf(under, layer) : rest) : null;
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
      write();
    },
  };
}

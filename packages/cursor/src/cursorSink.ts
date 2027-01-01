/**
 * Where a surface's cursor is written: the `cursor` style of its element, and
 * the painted-cursor state its layer draws from.
 *
 * Two slots, as `PaintedCursorState` has: a base (the active tool's cursor)
 * and an override (an affordance's or action's) that wins while it is set.
 * One writer owns the element's style, so clearing the override puts the base
 * back; two writers sharing that one inline property cannot.
 */

import { NONE, answererOf, elementWriter, type Taken } from './cursorStyle';
import type { PaintedCursorState, PaintedOverride } from './paintedCursorState';

import type { ResolvedCursor } from './resolve';

/** The one writer of a surface's cursor: a base slot and an override slot that wins while set. */
export interface CursorSink {
  /** The cursor shown while nothing overrides it, or null for none. `rest`
   *  is the CSS value shown then, the element's own cursor where it has one. */
  setBase(cursor: ResolvedCursor | null, rest?: string): void;
  /** The most recent writer’s override wins. Null withdraws only the entry for `owner`, or the anonymous entry. */
  setOverride(cursor: ResolvedCursor | null, owner?: object): void;
  /** Gives up the base: the element gets back the cursor it showed before the sink wrote one, and the painted base
   *  clears. An override still set keeps showing until it clears. */
  release?(): void;
}

/** What a {@link CursorSink} writes to: an element's `cursor` style and the painted-cursor state. */
export interface CursorSinkTarget {
  /** The element whose `cursor` style is written, read at each write. Keep the same style object for the same
   *  target. Styles that expose priority must also set it. */
  element: () => { style: { cursor: string } & (
    | { getPropertyPriority(name: string): string; setProperty(name: string, value: string, priority: string): void }
    | { getPropertyPriority?: undefined; setProperty?: undefined }
  ) } | null | undefined;
  /** The painted tier's state, read at each write. Without one, a painted cursor shows its fallback. */
  painted: () => PaintedCursorState | undefined;
}

/** What a sink has written to one painted state. */
interface Attachment {
  /** Whether the base there is the sink's. */
  base: boolean;
  /** The override the sink wrote there, or null for none. */
  override: ResolvedCursor | null;
  effective: PaintedOverride | null;
  off: () => void;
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
function paintedWriter(onChange: () => void) {
  const attachments = new Map<PaintedCursorState, Attachment>();
  /** The sink's name for its own entry in each state's overrides. */
  const owner = {};
  let writes = 0;
  let publishing = 0;

  const withdrew = (store: PaintedCursorState | undefined): ResolvedCursor | null => {
    const at = store && attachments.get(store);
    if (!at?.override || store!.getOverride(owner) !== null) return null;
    const withdrawn = at.override;
    at.override = null;
    return withdrawn;
  };

  const attach = (store: PaintedCursorState): Attachment => {
    const at: Attachment = {
      base: false, override: null, effective: store.getOverride(),
      off: store.subscribe(() => {
        if (publishing) return;
        const effective = store.getOverride();
        if (at.effective !== effective || (at.override && store.getOverride(owner) === null)) {
          at.effective = effective;
          onChange();
        }
      }),
    };
    attachments.set(store, at);
    return at;
  };

  const detach = (store: PaintedCursorState, at: Attachment): void => {
    at.off();
    attachments.delete(store);
  };

  const clearOverride = (store: PaintedCursorState, at: Attachment): void => {
    const owned = at.override;
    at.override = null;
    if (owned) store.setOverride(null, owner);
  };
  const clearBase = (store: PaintedCursorState, at: Attachment): void => {
    if (!at.base) return;
    at.base = false;
    store.setBase(null);
  };
  const writeOverride = (store: PaintedCursorState, at: Attachment, cursor: ResolvedCursor): void => {
    // Written again, an entry would move ahead of one another writer wrote since. Each `setOverride` hands in a new
    // object, so only a write that is not about the override stops here.
    if (at.override === cursor) return;
    at.override = cursor;
    // A CSS override silences the layer too, or a painted base keeps drawing
    // under the native cursor.
    store.setOverride(cursor.kind === 'painted' ? cursor : 'none', owner);
  };

  const publish = (painted: PaintedCursorState | undefined, want: PaintedWant): boolean => {
    const write = ++writes;
    const superseded = (): boolean => write !== writes;
    for (const [store, at] of attachments) {
      if (store === painted) continue;
      clearOverride(store, at);
      if (superseded()) return false;
      clearBase(store, at);
      if (superseded()) return false;
      detach(store, at);
    }
    if (!painted) return true;
    const at = attachments.get(painted) ?? (want.ownsBase || want.override ? attach(painted) : undefined);
    if (!at) return true;
    if (want.ownsBase) {
      at.base = true;
      painted.setBase(want.base?.kind === 'painted' ? want.base : null);
    } else clearBase(painted, at);
    if (superseded()) return false;
    if (want.override) writeOverride(painted, at, want.override);
    else clearOverride(painted, at);
    if (superseded()) return false;
    // Holding neither slot, the sink has nothing there to give back, and must not keep the state alive.
    at.effective = painted.getOverride();
    if (!at.base && !at.override) detach(painted, at);
    return true;
  };
  return {
    withdrew,
    write(painted: PaintedCursorState | undefined, want: PaintedWant): boolean {
      publishing++;
      try {
        return publish(painted, want);
      } finally {
        publishing--;
      }
    },
  };
}

/** A painted cursor is two writes: the native one gets out of the way, and
 *  the layer is told what to draw. With no layer, its fallback shows instead. */
const cssOf = (cursor: ResolvedCursor, layer = true): string =>
  (cursor.kind === 'css' ? cursor.css : layer ? 'none' : cursor.fallback ?? 'default');

/** The sink's own copy of a cursor to show, or null for none. */
const shown = (cursor: ResolvedCursor | null): ResolvedCursor | null =>
  (cursor !== null && cssOf(cursor) !== '' ? { ...cursor } : null);

/**
 * A sink over `target`. Until `setBase` is called it owns only what it wrote:
 * an override is written and later removed, putting back the cursor it replaced
 * unless other code has written one since, and a cursor some other code put on
 * the element or the painted state is otherwise left alone. When `element()`
 * starts answering another element, the one it wrote to is given back what it
 * showed before the sink wrote there; when `painted()` starts answering another state, the slots it
 * set on the old one are cleared. A CSS cursor the element refuses counts as none, on both tiers: a refused override
 * shows the base, a refused base shows `rest`, and a refused `rest` shows nothing of the sink's.
 */
export function createCursorSink(target: CursorSinkTarget): CursorSink {
  let base: ResolvedCursor | null = null;
  let rest = '';
  let override: ResolvedCursor | null = null;
  let activeOwner: object | undefined;
  const anonymous = {};
  const overrides = new Map<object, ResolvedCursor>();
  const clearOverrides = (): void => {
    overrides.clear();
    override = null;
    activeOwner = undefined;
  };
  let ownsBase = false;
  const writer = paintedWriter(() => write());
  const elements = elementWriter();

  const write = (): void => {
    const stale = elements.begin();
    const painted = target.painted();
    const targetElement = target.element();
    const style = targetElement?.style;
    const answerer = style && answererOf(style, targetElement);
    // A resolver is host code too, and one that wrote the sink may have answered for the old surface.
    if (stale()) return;
    const withdrawn = writer.withdrew(painted);
    if (withdrawn && withdrawn === override) clearOverrides();
    const layer = painted !== undefined;
    // A cursor the element refuses is no cursor, as an empty one is: a refused override falls through to the base, a
    // refused base to `rest`. Decided before either tier is written, so both follow it.
    const taken = (cursor: ResolvedCursor | null): (Taken & { cursor: ResolvedCursor }) | null | undefined => {
      if (!cursor) return null;
      const css = cssOf(cursor, layer);
      const wrote = elements.ask(answerer, css, stale);
      return wrote && { cursor, css, wrote };
    };
    const over = taken(override);
    if (over === undefined) return;
    const under = taken(base);
    if (under === undefined) return;
    const want = { ownsBase, base: under && under.cursor, override: over && over.cursor };
    if (!writer.write(painted, want) || stale()) return;
    const removed = writer.withdrew(painted);
    if (removed && removed === override) {
      clearOverrides();
      write();
      return;
    }
    const effective = painted?.getOverride();
    let show: Taken | null = over ?? (ownsBase ? under : null);
    if (effective && effective !== 'none' && show?.css !== 'none') {
      const wrote = elements.ask(answerer, 'none', stale);
      if (wrote === undefined) return;
      show = wrote ? { css: 'none', wrote } : show;
    }
    if (!show && ownsBase) {
      // Asked only when it would show. Refused, it is none, and '' clears what the sink showed before.
      const wrote = rest === '' ? null : elements.ask(answerer, rest, stale);
      if (wrote === undefined) return;
      show = wrote ? { css: rest, wrote } : NONE;
    }
    elements.show(style, show, stale);
  };

  return {
    setBase(cursor, restCss = '') {
      base = shown(cursor);
      rest = restCss;
      ownsBase = true;
      write();
    },
    setOverride(cursor, owner = anonymous) {
      if (owner === activeOwner && cursor?.kind === 'css' && override?.kind === 'css'
        && cursor.css === override.css && elements.beforeStore()) return;
      const next = shown(cursor);
      if (next) {
        overrides.delete(owner);
        overrides.set(owner, next);
        activeOwner = owner;
        override = next;
      } else if (overrides.delete(owner) && owner === activeOwner) {
        activeOwner = undefined;
        override = null;
        for (const [remainingOwner, remaining] of overrides) {
          activeOwner = remainingOwner;
          override = remaining;
        }
      }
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

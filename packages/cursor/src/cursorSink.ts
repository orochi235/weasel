/**
 * Where a surface's cursor is written: the `cursor` style of its element, and
 * the painted-cursor state its layer draws from.
 *
 * Two slots, as `PaintedCursorState` has: a base (the active tool's cursor)
 * and an override (an affordance's or action's) that wins while it is set.
 * One writer owns the element's style, so clearing the override puts the base
 * back; two writers sharing that one inline property cannot.
 */

import { createPart } from '@weasel-js/registry';
import type { PaintedCursorState } from './paintedCursorState';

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

/** What a sink has written to one painted state. */
interface Attachment {
  /** Whether the base there is the sink's, which makes the override slot its own too. */
  base: boolean;
  /** The override the sink wrote there, or null for none. */
  override: ResolvedCursor | null;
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
  /** The sink's name for its own entry in each state's overrides. */
  const owner = {};
  let writes = 0;

  const clearOverride = (store: PaintedCursorState, at: Attachment): void => {
    const owned = at.override;
    at.override = null;
    if (at.base) store.clearOverrides();
    else if (owned) store.setOverride(null, owner);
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

/** The sink's own copy of a cursor to show, or null for none. */
const shown = (cursor: ResolvedCursor | null): ResolvedCursor | null =>
  (cursor !== null && cssOf(cursor) !== '' ? { ...cursor } : null);

/** How many CSS strings a sink remembers an element's verdict on. The hover pump writes on every move, mostly the
 *  same few strings; a brush resized continuously bakes a new one each step. */
const VERDICTS = 64;

type StyleTarget = NonNullable<ReturnType<CursorSinkTarget['element']>>;
type Declaration = { readonly css: string; readonly priority: string };

/** Whether a later write has started since this one did. */
type Stale = () => boolean;

/**
 * The one code that touches an element's `cursor` style. Any assignment there can run host code at once (a custom
 * element observing its `style` attribute, an adapter's setter) that writes the sink again, so each write runs under
 * a generation: `begin` starts one, and every step after an assignment stops once a later one has begun.
 */
function elementWriter() {
  let writes = 0;
  /** The element the sink last wrote, what it showed before, and what the sink wrote there: null while that write's
   *  assignment is still running, so a write nested in it counts the declaration as the sink's own. */
  let written: { el: StyleTarget; prior: Declaration; wrote: Declaration | null } | null = null;
  /** The element a verdict is being asked of, and the declaration it held before the question. */
  let probing: { el: StyleTarget; before: Declaration } | null = null;
  const verdictsOf = createPart<StyleTarget, Map<string, boolean>>(() => new Map());

  const read = (el: StyleTarget): Declaration => ({
    css: el.style.cursor,
    priority: el.style.getPropertyPriority?.('cursor') ?? '',
  });
  const matches = (a: Declaration, b: Declaration): boolean => a.css === b.css && a.priority === b.priority;
  const restore = (el: StyleTarget, to: Declaration): void => {
    if (to.priority && el.style.setProperty) el.style.setProperty('cursor', to.css, to.priority);
    else el.style.cursor = to.css;
  };
  const giveBack = (): void => {
    if (!written) return;
    const { el, prior, wrote } = written;
    written = null;
    if (!wrote || matches(read(el), wrote)) restore(el, prior);
  };

  return {
    /** Starts a write. A question a nested write cuts short is put back first: the write that asked it stops, and the
     *  value it was trying is nobody's cursor. */
    begin(): Stale {
      const write = ++writes;
      if (probing) {
        const { el, before } = probing;
        probing = null;
        restore(el, before);
      }
      return () => write !== writes;
    },
    /**
     * Whether `el` takes `css` as its cursor, or undefined when a later write began while it was asked. A refused
     * assignment and an unchanged value look alike, so the value is cleared first, and what the element showed is put
     * back after. Each element is asked afresh; with no element, every value is taken.
     */
    takes(el: StyleTarget | null | undefined, css: string, stale: Stale): boolean | undefined {
      if (!el) return true;
      const verdicts = verdictsOf(el);
      const known = verdicts.get(css);
      if (known !== undefined) return known;
      const before = read(el);
      probing = { el, before };
      el.style.cursor = '';
      if (stale()) return undefined;
      el.style.cursor = css;
      if (stale()) return undefined;
      const taken = el.style.cursor !== '';
      if (verdicts.size >= VERDICTS) verdicts.delete(verdicts.keys().next().value!);
      verdicts.set(css, taken);
      probing = null;
      restore(el, before);
      return stale() ? undefined : taken;
    },
    /** Shows `css` on `el`, or gives the element back what it showed before the sink wrote there for null. An element
     *  the sink wrote before and no longer answers is given back too. */
    show(el: StyleTarget | null | undefined, css: string | null, stale: Stale): void {
      if (written && written.el !== el) {
        giveBack();
        if (stale()) return;
      }
      if (!el) return;
      if (css === null) {
        giveBack();
        return;
      }
      // Other code wrote over the sink's cursor since: that is what to put back now.
      const current = read(el);
      const prior = written && (!written.wrote || matches(current, written.wrote)) ? written.prior : current;
      const writing = { el, prior, wrote: null as Declaration | null };
      written = writing;
      el.style.cursor = css;
      // The style hands back its own serialization (`'Grab '` reads `'grab'`), which is what later reads compare.
      if (!stale() && written === writing) writing.wrote = read(el);
    },
  };
}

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
  let ownsBase = false;
  const writePainted = paintedWriter();
  const elements = elementWriter();

  const write = (): void => {
    const stale = elements.begin();
    if (stale()) return;
    const painted = target.painted();
    const el = target.element();
    // A resolver is host code too, and one that wrote the sink may have answered for the old surface.
    if (stale()) return;
    const layer = painted !== undefined;
    // A cursor the element refuses is no cursor, as an empty one is: a refused override falls through to the base, a
    // refused base to `rest`. Decided before either tier is written, so both follow it.
    const taken = (cursor: ResolvedCursor | null): ResolvedCursor | null | undefined => {
      if (!cursor) return null;
      const ok = elements.takes(el, cssOf(cursor, layer), stale);
      return ok === undefined ? undefined : ok ? cursor : null;
    };
    const over = taken(override);
    if (over === undefined) return;
    const under = taken(base);
    if (under === undefined) return;
    if (!writePainted(painted, { ownsBase, base: under, override: over }) || stale()) return;
    let css: string | null = null;
    if (over) css = cssOf(over, layer);
    else if (ownsBase && under) css = cssOf(under, layer);
    else if (ownsBase) {
      // Asked only when it would show. Refused, it is none, and '' clears what the sink showed before.
      const ok = rest === '' || elements.takes(el, rest, stale);
      if (ok === undefined) return;
      css = ok ? rest : '';
    }
    elements.show(el, css, stale);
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

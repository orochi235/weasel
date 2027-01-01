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
import type { PaintedCursorState, PaintedOverride } from './paintedCursorState';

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

/** How many CSS strings a sink remembers an element's verdict on. The hover pump writes on every move, mostly the
 *  same few strings; a brush resized continuously bakes a new one each step. */
const VERDICTS = 64;

type StyleTarget = NonNullable<ReturnType<CursorSinkTarget['element']>>;
type Style = StyleTarget['style'];
type Declaration = { readonly css: string; readonly priority: string };
/** A `cursor` value to assign, and the declaration an element reads back for it. */
type Taken = { readonly css: string; readonly wrote: Declaration };

/** The value that clears a cursor. */
const NONE: Taken = { css: '', wrote: { css: '', priority: '' } };

/** Whether a later write has started since this one did. */
type Stale = () => boolean;

/** The part of a `Document` the probe needs, by shape: the package typechecks without the DOM's types. */
interface ProbeDocument {
  createElementNS(namespace: 'http://www.w3.org/1999/xhtml', name: 'div'): StyleTarget;
}

/** A detached style from each document answers without notifying observers of the target. */
const probeOf = createPart((doc: ProbeDocument): Style =>
  doc.createElementNS('http://www.w3.org/1999/xhtml', 'div').style);

const platformStyles = new WeakMap<Style, boolean>();

function askedOf(style: Style, doc: ProbeDocument | null | undefined): Style {
  if (!doc) return style;
  const probe = probeOf(doc);
  let platform = platformStyles.get(style);
  if (platform === undefined) {
    const priority = probe.getPropertyPriority;
    try {
      platform = priority !== undefined && typeof priority.call(style, 'cursor') === 'string';
    } catch {
      platform = false;
    }
    platformStyles.set(style, platform);
  }
  return platform ? probe : style;
}

const read = (style: Style): Declaration => ({
  css: style.cursor,
  priority: style.getPropertyPriority?.('cursor') ?? '',
});
const matches = (a: Declaration, b: Declaration): boolean => a.css === b.css && a.priority === b.priority;
const restore = (style: Style, to: Declaration): void => {
  if (to.priority && style.setProperty) style.setProperty('cursor', to.css, to.priority);
  else style.cursor = to.css;
};

/** The declarations a setter can still store after a nested sink write returns. */
function styleAssignments() {
  interface Pending {
    style: Style;
    wrote: Declaration;
    prior: Declaration;
    latest: Taken | undefined;
  }
  const pending: Pending[] = [];
  const assign = (style: Style, css: string, wrote: Declaration, skipUnchanged = false): void => {
    const prior = read(style);
    const parent = pending.findLast((entry) => entry.style === style);
    if (parent) parent.latest = { css, wrote };
    if (skipUnchanged && matches(prior, wrote)) return;
    const entry: Pending = { style, wrote, prior, latest: undefined };
    pending.push(entry);
    try {
      if (skipUnchanged) restore(style, wrote);
      else style.cursor = css;
    } finally {
      pending.pop();
    }
    const latest = entry.latest;
    if (latest) {
      if (matches(read(style), wrote) && !matches(wrote, latest.wrote)) {
        assign(style, latest.css, latest.wrote, latest.css === latest.wrote.css);
      } else if (parent) parent.latest = latest;
    }
  };
  return {
    assign,
    restore: (style: Style, to: Declaration): void => assign(style, to.css, to, true),
    beforeStore: (): boolean => {
      const entry = pending.at(-1);
      return entry !== undefined && !matches(entry.wrote, entry.prior) && matches(read(entry.style), entry.prior);
    },
  };
}

/**
 * What elements read back for a CSS string, or null for one they refuse. An adapter is asked by trying the string on
 * it, which can run host code that writes the sink again, so a question can be left open partway. A write that asks the
 * same one takes it over, and any other puts back what the element held first.
 */
function cursorQuestions(assignments: ReturnType<typeof styleAssignments>) {
  const answersOf = createPart<Style, Map<string, Declaration | null>>(() => new Map());
  /** The open question, what the element held before it, and how often the string has been assigned. */
  let open: { readonly el: Style; readonly css: string; before: Declaration; tries: number } | null = null;

  const close = (): void => {
    if (!open) return;
    const { el, before, tries } = open;
    open = null;
    const current = read(el);
    assignments.restore(el, tries === 0 && current.css !== '' ? current : before);
  };

  return {
    /** Puts back what an open question tried, so what the element holds can be read. */
    close,
    /** What `el` reads back for `css`, null when it refuses it, or undefined when a later write began while it was
     *  asked. A refused assignment and an unchanged value look alike, so the value is cleared first. Each element's
     *  answers are its own; with no element, every value is taken. */
    ask(on: Style | undefined, css: string, stale: Stale): Declaration | null | undefined {
      if (!on) return { css, priority: '' };
      const answers = answersOf(on);
      const known = answers.get(css);
      if (known !== undefined) return known;
      let question = open;
      const takenOver = question?.el === on && question.css === css;
      if (!question || !takenOver) {
        close();
        if (stale()) return undefined;
        question = open = { el: on, css, before: read(on), tries: 0 };
        assignments.assign(on, '', NONE.wrote);
        if (stale()) return undefined;
        const cleared = read(on);
        if (cleared.css !== '') question.before = cleared;
      }
      // Taken over from inside an assignment, a value means it was taken. An empty one is tried once more, in case the
      // host cleared it, and then stands: an adapter that reports a refused assignment too would ask without end.
      if (question.tries === 0 || (takenOver && question.tries === 1 && on.cursor === '')) {
        question.tries++;
        assignments.assign(on, css, { css, priority: '' });
        if (stale()) return undefined;
      }
      const wrote = read(on);
      const answer = wrote.css === '' ? null : wrote;
      if (answers.size >= VERDICTS) answers.delete(answers.keys().next().value!);
      answers.set(css, answer);
      close();
      return stale() ? undefined : answer;
    },
  };
}

/**
 * The one code that touches an element's `cursor` style. Any assignment there can run host code at once (a custom
 * element observing its `style` attribute, an adapter's setter) that writes the sink again, so each write runs under
 * a generation: `begin` starts one, and every step after an assignment stops once a later one has begun.
 */
function elementWriter() {
  let writes = 0;
  /** The element the sink last wrote, what it showed before, and the declaration the sink wrote there. `running` while
   *  that assignment is, so host code it runs can tell. */
  let written: { el: Style; prior: Declaration; wrote: Declaration; running: boolean } | null = null;
  const assignments = styleAssignments();
  const questions = cursorQuestions(assignments);

  const giveBack = (): void => {
    if (!written) return;
    const { el, prior, wrote, running } = written;
    written = null;
    const current = read(el);
    if (matches(current, wrote) || running) {
      assignments.restore(el, matches(current, wrote) || matches(current, prior) ? prior : current);
    }
  };

  return {
    /** Starts a write, and answers whether a later one has started since. */
    begin(): Stale {
      const write = ++writes;
      return () => write !== writes;
    },
    ask: questions.ask,
    beforeStore: assignments.beforeStore,
    /** Shows `taken` on `el`, or gives the element back what it showed before the sink wrote there for null. An element
     *  the sink wrote before and no longer answers is given back too. */
    show(el: Style | undefined, taken: Taken | null, stale: Stale): void {
      questions.close();
      if (stale()) return;
      if (written && written.el !== el) {
        giveBack();
        if (stale()) return;
      }
      if (!el) return;
      if (!taken) {
        giveBack();
        return;
      }
      const { css, wrote } = taken;
      const current = read(el);
      const ours = written !== null && (matches(current, written.wrote) ||
        (written.running && matches(current, written.prior)));
      // The assignment this one is nested in already shows it; an observer told of every assignment would nest forever.
      if (ours && written!.running && matches(wrote, written!.wrote)) return;
      // Other code wrote over the sink's cursor since: that is what to put back now. `wrote` is what the element was
      // seen to read back, not what it reads after this assignment, which host code may have replaced by then.
      const writing = { el, prior: ours ? written!.prior : current, wrote, running: true };
      written = writing;
      try {
        assignments.assign(el, css, wrote);
      } finally {
        writing.running = false;
      }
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
  const writer = paintedWriter(() => write());
  const elements = elementWriter();

  const write = (): void => {
    const stale = elements.begin();
    const painted = target.painted();
    const targetElement: (StyleTarget & { readonly ownerDocument?: ProbeDocument | null }) | null | undefined =
      target.element();
    const style = targetElement?.style;
    const answerer = style && askedOf(style, targetElement?.ownerDocument);
    // A resolver is host code too, and one that wrote the sink may have answered for the old surface.
    if (stale()) return;
    const withdrawn = writer.withdrew(painted);
    if (withdrawn && withdrawn === override) override = null;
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
      override = null;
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
    setOverride(cursor) {
      if (cursor?.kind === 'css' && override?.kind === 'css' && cursor.css === override.css && elements.beforeStore()) return;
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

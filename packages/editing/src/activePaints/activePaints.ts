/**
 * The active fill and stroke: what the next shape is painted with, and which of the two a color pick, the
 * none toggle or an alpha slider edits. The paints are the shape tools' shared `fill` and `stroke` options, held
 * in a `ToolOptionValues`, so a swatch pick is what every shape tool draws with next; only the focus is held here.
 */
import {
  DEFAULT_FILL_COLOR, DEFAULT_STROKE_COLOR, paintAlpha, paintWithAlpha, paintWithColor, type Paint, type PaintSlot,
} from '@weasel-js/paint';
import { batchToolOptions, createToolOptionValues, SHARED_TOOL_OPTIONS, type ToolOptionValues } from '@weasel-js/routing';
import { createEmitter, getOwn, setOwn, type Emitter } from '@weasel-js/registry';
import { toolOptionPaint } from '../tools/shared/styleOptions';

/** A paint a new shape takes, as a node holds one: `null` is none. */
export type ActivePaint = Paint | null;

/** An active fill and stroke. */
export interface ActivePaintPair {
  fill: ActivePaint;
  stroke: ActivePaint;
}

/** The active paints now, and which has focus. The same object until one of them changes. */
export interface ActivePaintsState extends ActivePaintPair {
  focused: PaintSlot;
  /** The focused paint's alpha, from 0 to 1; 1 for none. */
  focusedAlpha: number;
}

/** What `reset` sets, and what the none toggle restores to a paint that was none before it: a white fill and a
 *  black stroke. */
export const DEFAULT_ACTIVE_PAINTS: Readonly<ActivePaintPair> = Object.freeze({
  fill: toolOptionPaint({ kind: 'solid', color: DEFAULT_FILL_COLOR }),
  stroke: toolOptionPaint({ kind: 'solid', color: DEFAULT_STROKE_COLOR }),
});

/** The active paints, and every edit made to them: the `activePaints` dep the color actions read. Each edit
 *  that sets a paint returns what it set, for the caller to paint the selection with. */
export interface ActivePaints {
  get(): ActivePaintsState;
  subscribe(listener: () => void): () => void;
  setFill(paint: ActivePaint): void;
  setStroke(paint: ActivePaint): void;
  /** Sets the focused slot's paint. */
  setFocused(paint: ActivePaint): void;
  setFocus(slot: PaintSlot): void;
  setFillColor(color: string): ActivePaint;
  setStrokeColor(color: string): ActivePaint;
  /** Recolors the focused slot: a 6-digit color keeps the alpha the paint has, an 8-digit one states its own. */
  setFocusedColor(color: string): ActivePaint;
  /** Sets the focused paint's alpha; none stays none. */
  setFocusedAlpha(alpha01: number): void;
  /** Exchanges the fill and stroke. */
  swap(): ActivePaintPair;
  /** Moves focus to the other slot. */
  swapFocus(): void;
  /** Sets `slot` to none, or when it already is none to `restore`, else to the paint this toggle took from it,
   *  else to its default. */
  toggleNone(slot: PaintSlot, restore?: ActivePaint): ActivePaint;
  /** `toggleNone` on the focused slot. */
  toggleFocusedNone(restore?: ActivePaint): { slot: PaintSlot; paint: ActivePaint };
  /** Sets the fill and stroke `to` names, each missing one to its default. */
  reset(to?: Partial<ActivePaintPair>): ActivePaintPair;
  /** Writes the starting paints into each slot `values` holds none of. Done when made, unless `seed` is false. */
  seed(): void;
  /** Resumes tracking external paint writes after a release. */
  connect(): void;
  /** Stops tracking external paint writes until the next connection. */
  release(): void;
}

/** Options for {@link createActivePaints}. */
export interface CreateActivePaintsOptions {
  /** Where the fill and stroke are kept, as the shared `fill` and `stroke` tool options. Default: a store of its
   *  own. */
  values?: ToolOptionValues;
  /** The paints a slot `values` holds none of starts at, written there so the shape tools draw with them.
   *  Default: `defaults`. */
  initial?: Partial<ActivePaintPair>;
  /** What `reset` sets, and the none toggle restores where it took no paint. Default {@link DEFAULT_ACTIVE_PAINTS}.
   *  A function is read each time, so a changed default reaches the next reset or toggle. */
  defaults?: Partial<ActivePaintPair> | (() => Partial<ActivePaintPair> | undefined);
  /** Default `'fill'`. */
  focus?: PaintSlot;
  /** Write `initial` into `values` when made. Default true; false leaves that to {@link ActivePaints.seed}, for a
   *  caller such as a render that may be thrown away. */
  seed?: boolean;
}

const spelled = (paint: ActivePaint): ActivePaint => toolOptionPaint(paint);
const heldOr = (held: unknown, fallback: ActivePaint): ActivePaint => (held === undefined ? fallback : (held as ActivePaint));
const other = (slot: PaintSlot): PaintSlot => (slot === 'fill' ? 'stroke' : 'fill');
/** `pair`'s paint for `slot`, none included, else `fallback`. */
const slotOr = (pair: Partial<ActivePaintPair> | undefined, slot: PaintSlot, fallback: ActivePaint): ActivePaint => {
  const paint = pair && Object.hasOwn(pair, slot) ? pair[slot] : undefined;
  return paint === undefined ? fallback : paint;
};

/** The paints `values` holds, falling back to where they start, the defaults, and the seed that writes the start. */
function slotSources(values: ToolOptionValues, options: CreateActivePaintsOptions) {
  const given = options.defaults;
  const defaults = (): ActivePaintPair => {
    const pair = typeof given === 'function' ? given() : given;
    return {
      fill: spelled(slotOr(pair, 'fill', DEFAULT_ACTIVE_PAINTS.fill)),
      stroke: spelled(slotOr(pair, 'stroke', DEFAULT_ACTIVE_PAINTS.stroke)),
    };
  };
  const first = defaults();
  const start: ActivePaintPair = {
    fill: spelled(slotOr(options.initial, 'fill', first.fill)),
    stroke: spelled(slotOr(options.initial, 'stroke', first.stroke)),
  };
  // The shape tools read their paints from `values`, so a slot it holds none of starts there, or the first shape
  // would take the tool's own default while the swatch shows `start`.
  const seed = (): void => {
    const held = values.get(SHARED_TOOL_OPTIONS);
    batchToolOptions(values, () => {
      if (held.fill === undefined) values.set(SHARED_TOOL_OPTIONS, 'fill', start.fill);
      if (held.stroke === undefined) values.set(SHARED_TOOL_OPTIONS, 'stroke', start.stroke);
    });
  };
  const paints = (): ActivePaintPair => {
    const held = values.get(SHARED_TOOL_OPTIONS);
    return { fill: heldOr(held.fill, start.fill), stroke: heldOr(held.stroke, start.stroke) };
  };
  return { defaults, seed, paints };
}

/** A subscription to `values` and the focus that tells `listener` of a write of both paints once, after it ends. */
function subscribeTo(
  values: ToolOptionValues,
  events: { wrote: Emitter; focusChanged: Emitter },
  writing: () => boolean,
  listener: () => void,
): () => void {
  let missed = false;
  const offValues = values.subscribe(() => {
    if (writing()) missed = true;
    else listener();
  });
  const offWrote = events.wrote.subscribe(() => {
    if (!missed) return;
    missed = false;
    listener();
  });
  const offFocus = events.focusChanged.subscribe(listener);
  return () => { offValues(); offWrote(); offFocus(); };
}

type SavedPair = Partial<ActivePaintPair>;

function savedPaints(values: ToolOptionValues, writing: () => boolean) {
  const entries = new Map<ToolOptionValues, { pair: SavedPair; off?: () => void }>();
  let connected = true;
  let offLayer: (() => void) | undefined;
  const backing = () => values.backingFor?.(SHARED_TOOL_OPTIONS);
  const forgetPainted = (store: ToolOptionValues, pair: SavedPair): void => {
    const held = store.get(SHARED_TOOL_OPTIONS);
    if (held.fill !== null) delete pair.fill;
    if (held.stroke !== null) delete pair.stroke;
  };
  const update = (): void => {
    const layer = backing();
    for (const [store, entry] of entries) {
      const { pair } = entry;
      const expired = layer && store !== layer.current && store !== layer.base;
      const empty = pair.fill === undefined && pair.stroke === undefined;
      if (!connected || expired || empty) {
        entry.off?.();
        delete entry.off;
        if (expired || empty) entries.delete(store);
      } else {
        entry.off ??= store.subscribe(() => {
          if (!writing()) forgetPainted(store, pair);
          update();
        });
      }
    }
    if (layer && connected && entries.size) offLayer ??= values.subscribe(update);
    else {
      offLayer?.();
      offLayer = undefined;
    }
  };
  return {
    current(): SavedPair {
      const store = backing()?.current ?? values;
      const found = entries.get(store);
      if (found) return found.pair;
      const pair: SavedPair = {};
      entries.set(store, { pair });
      return pair;
    },
    update,
    connect() {
      connected = true;
      for (const [store, { pair }] of entries) forgetPainted(store, pair);
      update();
    },
    release() {
      connected = false;
      update();
    },
  };
}

/** Active paints over `values`' shared `fill` and `stroke`, with the focus held beside them. */
export function createActivePaints(options: CreateActivePaintsOptions = {}): ActivePaints {
  const values = options.values ?? createToolOptionValues();
  const { defaults, seed, paints } = slotSources(values, options);
  if (options.seed !== false) seed();
  let focused: PaintSlot = options.focus ?? 'fill';
  const focusChanged = createEmitter();

  // A write of both paints is two sets, which a store with no `batch` tells of each; a subscriber here hears it
  // once, after the second.
  let writing = false;
  const wrote = createEmitter();
  const saved = savedPaints(values, () => writing);
  const savedPaintsForWrite = (slots: readonly PaintSlot[], paint: ActivePaint | undefined): void => {
    const pair = saved.current();
    for (const slot of slots) {
      if (paint === undefined) delete pair[slot];
      else setOwn(pair, slot, paint);
    }
    saved.update();
  };
  const BOTH: readonly PaintSlot[] = ['fill', 'stroke'];
  const write = (next: ActivePaintPair, slots = BOTH, savedPaint?: ActivePaint): ActivePaintPair => {
    const cur = paints();
    savedPaintsForWrite(slots, savedPaint);
    writing = true;
    try {
      batchToolOptions(values, () => {
        if (next.fill !== cur.fill) values.set(SHARED_TOOL_OPTIONS, 'fill', next.fill);
        if (next.stroke !== cur.stroke) values.set(SHARED_TOOL_OPTIONS, 'stroke', next.stroke);
      });
    } finally {
      writing = false;
    }
    wrote.emit();
    return next;
  };
  const setSlot = (slot: PaintSlot, paint: ActivePaint): ActivePaint => {
    write({ ...paints(), [slot]: paint }, [slot]);
    return paint;
  };
  const recolor = (slot: PaintSlot, color: string): ActivePaint =>
    setSlot(slot, spelled(paintWithColor(spelled(paints()[slot]) ?? undefined, color)));
  const toggleNone = (slot: PaintSlot, restore?: ActivePaint): ActivePaint => {
    const now = paints()[slot];
    if (now !== null) {
      write({ ...paints(), [slot]: null }, [slot], now);
      return null;
    }
    const back = restore !== undefined ? restore : getOwn(saved.current(), slot) ?? defaults()[slot];
    return setSlot(slot, spelled(back));
  };
  let last: ActivePaintsState | null = null;
  const get = (): ActivePaintsState => {
    const { fill, stroke } = paints();
    if (last && last.fill === fill && last.stroke === stroke && last.focused === focused) return last;
    const focusedPaint = focused === 'fill' ? fill : stroke;
    last = { fill, stroke, focused, focusedAlpha: paintAlpha(spelled(focusedPaint) ?? undefined) };
    return last;
  };

  const setFocus = (slot: PaintSlot): void => {
    if (slot === focused) return;
    focused = slot;
    focusChanged.emit();
  };

  return {
    connect: saved.connect,
    release: saved.release,
    get,
    subscribe: (listener) => subscribeTo(values, { wrote, focusChanged }, () => writing, listener),
    setFill: (paint) => { setSlot('fill', spelled(paint)); },
    setStroke: (paint) => { setSlot('stroke', spelled(paint)); },
    setFocused: (paint) => { setSlot(focused, spelled(paint)); },
    setFocus,
    setFillColor: (color) => recolor('fill', color),
    setStrokeColor: (color) => recolor('stroke', color),
    setFocusedColor: (color) => recolor(focused, color),
    setFocusedAlpha(alpha01) {
      const paint = spelled(paints()[focused]);
      if (paint !== null) setSlot(focused, spelled(paintWithAlpha(paint, alpha01)));
    },
    swap: () => {
      const { fill, stroke } = paints();
      return write({ fill: stroke, stroke: fill });
    },
    swapFocus: () => setFocus(other(focused)),
    toggleNone,
    toggleFocusedNone: (restore) => ({ slot: focused, paint: toggleNone(focused, restore) }),
    reset: (to) => {
      const fallback = defaults();
      return write({
        fill: spelled(slotOr(to, 'fill', fallback.fill)),
        stroke: spelled(slotOr(to, 'stroke', fallback.stroke)),
      });
    },
    seed,
  };
}

import { createHistory } from '@weasel-js/core';
import { createSwapOp, type SerializedHistory, type SwapArgs } from '@weasel-js/history';
import { type KeptValues, type TokenScale, useKeptValues } from '@weasel-js/labkit';
import { createEmitter, createHolds, createKeyedEmitter, createPart, deepEqual } from '@weasel-js/registry';
import { useState } from 'react';
import { type CssOverrides, OVERRIDES_VALUE } from './overrides';
import { liveScales } from './themeScales';
import { mergeChanges, type VarsChange, type VarsState, withChange, writesSame } from './varsState';

/** The trial's record of its scale edits. */
const SCALES_VALUE = 'fg-css-vars-scales';
const HISTORY_VALUE = 'fg-css-vars-history';

const NO_OVERRIDES: CssOverrides = {};
const NO_SCALES: Readonly<Record<string, TokenScale>> = {};

const SWAP = 'fg.vars.swap';
/** The history is kept with the trial, so it is held to a count. */
const LIMIT = 100;

/** A mounted reader of a session that edits through it, and owns the previews it makes. */
export interface VarsView {
  /** How close together commits sharing a key are one step. */
  coalesceMs(): number;
}

/** What a session shows, the same object until any of it changes. */
export interface VarsShown {
  /** The committed state with every view's previews over it, which the trial renders. */
  readonly state: VarsState;
  /** What the trial's records hold: every edit but the previews. */
  readonly committed: VarsState;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

/**
 * One trial's CSS variable edits, shared by every view of the trial on the page. The records hold the committed state
 * and its history, and every action starts from them as they stand. A preview is held here alone, as a change over the
 * committed state, so nothing takes one for an edit and a reload forgets it.
 */
export interface VarsSession {
  subscribe(listener: () => void): () => void;
  shown(): VarsShown;
  committed(): VarsState;
  /** Counts `view` as mounted until the returned call, which lets go of its previews. */
  attach(view: VarsView): () => void;
  commit(view: VarsView, change: VarsChange, key: string): void;
  /** Does nothing for a view that is not mounted, which could not let go of it. */
  preview(view: VarsView, change: VarsChange): void;
  cancel(view: VarsView): void;
  step(view: VarsView, to: 'undo' | 'redo'): void;
  settle(before: VarsState, clean: (state: VarsState) => VarsState): void;
}

/** The state without a scale edit no step shows any more. */
const live = (state: VarsState): VarsState => ({ ...state, scales: liveScales(state.scales, state.overrides) });

/** The previews open over a trial's committed state, each view's as one change. */
function createPreviews(onChange: () => void) {
  let open: ReadonlyMap<VarsView, VarsChange> = new Map();
  return {
    /** Another map after every change. */
    all: () => open,
    of: (view: VarsView) => open.get(view),
    add(view: VarsView, change: VarsChange) {
      const was = open.get(view);
      open = new Map(open).set(view, was ? mergeChanges(was, change) : change);
      onChange();
    },
    drop(view: VarsView) {
      if (!open.has(view)) return;
      open = new Map([...open].filter(([of]) => of !== view));
      onChange();
    },
  };
}

/** The trial's undo history over its record in `kept`, each step putting a whole state in force with `write`. */
function createVarsHistory(kept: KeptValues, write: (to: VarsState) => void) {
  // A commit after its tick's first merges into it whatever the window is, so it takes the first one's key.
  let tick: string | null = null;
  let windowMs = 0;
  // The state the step on top of the history began from.
  let began: VarsState | null = null;
  const swap = (before: VarsState, after: VarsState, coalesceKey?: string) =>
    createSwapOp({ name: SWAP, label: 'edit vars', before, after, emit: write, ...(coalesceKey !== undefined ? { coalesceKey } : {}) });
  const restored = (from: SerializedHistory | null) => {
    const history = createHistory(null, {
      coalesceWindowMs: () => windowMs,
      historyLimit: LIMIT,
      rebuildOp: (name, args) => {
        const { before, after } = args as SwapArgs<VarsState>;
        return name === SWAP ? swap(before, after) : null;
      },
    });
    if (from) history.restore(from);
    return history;
  };
  const stored = () => kept.read<SerializedHistory | null>(HISTORY_VALUE) ?? null;
  let from = stored();
  let history = restored(from);
  /** The history, taken up again where something else, as another tab, wrote its record. */
  const current = () => {
    const now = stored();
    if (now !== from) {
      from = now;
      history = restored(now);
    }
    return history;
  };
  const keep = () => {
    // Before the write, whose listeners read the history.
    from = history.canUndo() || history.canRedo() ? history.serialize() : null;
    kept.set(HISTORY_VALUE, from);
  };
  return {
    stored,
    can: (to: 'undo' | 'redo') => (to === 'undo' ? current().canUndo() : current().canRedo()),
    /** Records and writes the step from `before` to `after`, leaving none where the commits merged into it end where it began. */
    record(before: VarsState, after: VarsState, key: string, coalesceMs: number) {
      current();
      windowMs = tick === null ? coalesceMs : Number.POSITIVE_INFINITY;
      if (tick === null) {
        tick = key;
        queueMicrotask(() => {
          tick = null;
        });
      }
      history.applyOps([swap(before, after, tick)], 'edit vars');
      if (history.entries().undo.at(-1)?.pushes === 1) began = before;
      if (began !== null && deepEqual(began, after)) {
        history.undo();
        history.dropRedo();
      }
      keep();
    },
    step(to: 'undo' | 'redo') {
      current()[to]();
      keep();
    },
    /** Forgets every step but the one from `before` to `after`, where they differ, and writes `after`. */
    restart(before: VarsState, after: VarsState) {
      current().clear();
      if (deepEqual(before, after)) write(after);
      else history.applyOps([swap(before, after)], 'edit vars');
      keep();
    },
  };
}

/** The session over the records in `kept`. */
export function createVarsSession(kept: KeptValues): VarsSession {
  const changed = createEmitter();
  const previews = createPreviews(changed.emit);
  const views = createHolds<VarsView>((view) => () => previews.drop(view));
  // Whether the trial has had an overrides record, whose absence then says it was closed.
  let recorded = false;
  let held: VarsState = { overrides: NO_OVERRIDES, scales: NO_SCALES };
  /** The same object until a record changes. */
  const committed = (): VarsState => {
    const overrides = kept.read<CssOverrides>(OVERRIDES_VALUE);
    if (overrides !== undefined) recorded = true;
    const next: VarsState = { overrides: overrides ?? NO_OVERRIDES, scales: kept.read<VarsState['scales']>(SCALES_VALUE) ?? NO_SCALES };
    if (next.overrides !== held.overrides || next.scales !== held.scales) held = next;
    return held;
  };
  const closed = () => {
    committed();
    return recorded && kept.read(OVERRIDES_VALUE) === undefined;
  };
  const history = createVarsHistory(kept, (to) => {
    kept.set(OVERRIDES_VALUE, to.overrides);
    kept.set(SCALES_VALUE, to.scales);
  });

  let last: { readonly from: readonly unknown[]; readonly shown: VarsShown } | null = null;
  return {
    subscribe(listener) {
      const stops = [changed.subscribe(listener), ...[OVERRIDES_VALUE, SCALES_VALUE, HISTORY_VALUE].map((name) => kept.subscribe(name, listener))];
      return () => {
        for (const stop of stops) stop();
      };
    },
    shown() {
      const from = [committed(), previews.all(), history.stored()];
      if (last && from.every((part, i) => part === last?.from[i])) return last.shown;
      const state = [...previews.all().values()].reduce(withChange, committed());
      last = { from, shown: { state, committed: committed(), canUndo: history.can('undo'), canRedo: history.can('redo') } };
      return last.shown;
    },
    committed,
    attach(view) {
      // An id a closed trial had can be another trial's by the time a view of it mounts.
      if (views.size === 0) recorded = false;
      return views.hold(view);
    },
    commit(view, change, key) {
      if (closed()) return;
      const before = committed();
      const open = previews.of(view);
      const releases = open !== undefined && writesSame(open, change);
      const after = live(withChange(releases ? withChange(before, open) : before, change));
      if (!deepEqual(before, after)) history.record(before, after, key, view.coalesceMs());
      if (releases) previews.drop(view);
    },
    preview(view, change) {
      if (views.has(view)) previews.add(view, change);
    },
    cancel: previews.drop,
    step(view, to) {
      if (closed() || !history.can(to)) return;
      history.step(to);
      previews.drop(view);
    },
    settle(before, clean) {
      if (!closed()) history.restart(live(clean(before)), live(clean(committed())));
    },
  };
}

/** Values kept in memory, for a view with nothing above it to keep them. */
function createLocalValues(): KeptValues {
  const values = new Map<string, unknown>();
  const changed = createKeyedEmitter<string>();
  const read = <T>(name: string) => values.get(name) as T | undefined;
  const set = <T>(name: string, value: T) => {
    values.set(name, value);
    changed.emit(name);
  };
  return {
    read,
    set,
    update<T>(name: string, next: (value: T) => T) {
      if (!values.has(name)) return false;
      set(name, next(values.get(name) as T));
      return true;
    },
    subscribe: changed.subscribe,
  };
}

const sessionOf = createPart(createVarsSession);

/** The session of the trial this is rendered inside, or one of its own where nothing keeps the trial's values. */
export function useVarsSession(): VarsSession {
  const kept = useKeptValues({ scope: 'trial' });
  const [local] = useState(createLocalValues);
  return sessionOf(kept ?? local);
}

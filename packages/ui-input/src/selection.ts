/**
 * Selection: which of a run of items are on. One spec answers what each item
 * shows, what a click on it does, what the arrow keys do, and how a sweep
 * sets several at once, so a component taking it cannot get one of them
 * wrong. Build a model with {@link createSelectionModel} (one value, or a list of them)
 * or {@link createEachSelectionModel} (items that each own a boolean); {@link selectionKeys}
 * says what the keyboard does with it.
 */

import { getOwn } from '@weasel-js/registry';
import { soloChanges } from './solo';

/** An item's state: on, off, or mixed, where the sources it aggregates disagree. */
export type SelectState = 'off' | 'on' | 'mixed';

/** At most one item on, held as its value or `null`. A press, a key and a solo are each an edit of their own and
 *  report through `onChange` alone; a sweep reports through all three edit callbacks (docs/conventions.md, "Edit
 *  callbacks"). */
export interface SingleSelection<V> {
  mode?: 'single';
  value: V | null;
  /** The edit is finished: once per edit, with its final value; never for a canceled edit, nor one that changed nothing. */
  onChange: (next: V | null) => void;
  /** A value to preview while a sweep runs. Given it, the caller owns the preview and the control draws `value`;
   *  without it, the control draws the sweep itself and reports only its release. */
  onInput?: (next: V | null) => void;
  /** A sweep was abandoned. A caller that took `onInput` has already been sent the value the sweep began from,
   *  unless an item was mixed then, when there is no one value to go back to and this comes alone. */
  onCancel?: () => void;
  /** A click on the item that is on turns it off. Default false. */
  allowDeselect?: boolean;
  /** Values drawn mixed, where `value` holds none of them. A click on one chooses it. */
  mixedValues?: readonly V[];
  /** The arrow keys choose the item they land on, as a radio group's do. Default true; false moves focus only,
   *  and Space or Enter chooses. */
  followsFocus?: boolean;
}

/** Any number of items on, held as a list of their values. Its edits report as {@link SingleSelection}'s do. */
export interface MultipleSelection<V> {
  mode: 'multiple';
  value: readonly V[];
  /** The edit is finished; see {@link SingleSelection.onChange}. */
  onChange: (next: V[], mixed: V[]) => void;
  /** A value to preview while a sweep runs; see {@link SingleSelection.onInput}. */
  onInput?: (next: V[], mixed: V[]) => void;
  /** A sweep was abandoned; see {@link SingleSelection.onCancel}. A caller holding `mixedValues` restores them here. */
  onCancel?: () => void;
  /**
   * Values that are neither on nor off: the sources this aggregates disagree (a text range bold in part of it, a
   * multi-selection whose nodes differ). `value` wins where the two lists overlap. A click on one turns it on. Edits report
   *  the values still mixed as the second argument to `onChange` and `onInput`.
   */
  mixedValues?: readonly V[];
}

/** One spec for a run of items whose selection is one value or a list of them. */
export type SelectionSpec<V> = SingleSelection<V> | MultipleSelection<V>;

/** One item that owns its own on/off state. Its edits report as {@link SingleSelection}'s do, each item through its
 *  own callbacks. */
export interface OwnSelection {
  selected: boolean;
  /** This item's edit is finished, with its final state. */
  onChange: (next: boolean) => void;
  /** This item's state to preview while a sweep runs; without it, the control draws the sweep itself. */
  onInput?: (next: boolean) => void;
  /** A sweep that reached this item was abandoned. One that took `onInput` has been sent its state from before the
   *  sweep, unless it was mixed then. */
  onCancel?: () => void;
  /** Neither on nor off: the sources it aggregates disagree. `selected` is not read while it is. A press turns it
   *  on, and setting it off, as a solo or a sweep does, reports `false`. Default false. */
  mixed?: boolean;
}

/** A run of changes to a selection, each from where the last left it: a sweep's, or a press's or a key's in one step.
 *  Each step goes to `onInput` where the spec has one, and is held as a draft where it does not; `commit` reports the
 *  result through `onChange`, and `cancel` abandons it (docs/conventions.md, "Edit callbacks"). An edit ends once. */
export interface SelectionEdit {
  /** Set item `index` on or off. */
  set(index: number, on: boolean): void;
  /** Set several items on or off, sent as one step where the spec holds a list or a single value. */
  apply(changes: ReadonlyMap<number, boolean>): void;
  /** Put back what the edit started from, as a step of it: the edit goes on from there. */
  revert(): void;
  /** Finish the edit: `onChange` with the result where it changed anything, else as a release where it began. */
  commit(): void;
  /** Abandon the edit: `onInput` with where it began, where it sent anything and has one value to go back to, then
   *  `onCancel`. Nothing where it changed nothing. */
  cancel(): void;
  /** What item `index` draws while the edit runs, where the control draws it rather than the caller: a step held as a
   *  draft. `undefined` for an item no step reached, or whose caller owns the preview (`onInput`). */
  drafted(index: number): SelectState | undefined;
}

/** A selection over items by index. */
export interface SelectionModel {
  /** At most one item on, or any number. */
  readonly mode: 'single' | 'multiple';
  stateOf(index: number): SelectState;
  /** What a click on item `index` does: choose it, or flip it. */
  press(index: number): void;
  /** Start a run of changes. Each `set` is sent or drafted as it happens, from the edit's own copy, so a run faster
   *  than the component re-renders loses none of them. Given `from`, an edit of an earlier model of the same selection,
   *  the run continues that one, its draft, what it sent and where it began included. */
  edit(from?: SelectionEdit): SelectionEdit;
  /** The arrow keys choose as they move. */
  readonly followsFocus: boolean;
}

/** Whether `a` and `b` are one value as `Array.prototype.includes` reads them: `NaN` is itself, `-0` is `0`. */
const same = (a: unknown, b: unknown): boolean => a === b || (Number.isNaN(a) && Number.isNaN(b));

/** One run of edits, shared by every edit that continues it (`edit(from)`): where it began, where its steps have taken
 *  it, what it sent to `onInput`, and whether it has ended. */
interface Run {
  mode: 'single' | 'multiple' | 'each';
  initial: unknown;
  working: unknown;
  /** For a list or a single value, whether anything was sent; for items, the keys sent to. */
  sent: boolean | Set<unknown>;
  /** For a list or a single value, the values a step set, which draw as it set them; for items, unused. */
  reached: Set<unknown>;
  /** Whether an item was mixed as the run began, leaving no one value to go back to. */
  mixed: boolean;
  touched: boolean;
  ended: boolean;
}

/** Set while {@link applyOnce} starts its edit: a press's or a key's, which finishes in the step it makes, previews
 *  nothing, and reports through `onChange` alone. */
let oneStep = false;

/** The run each edit belongs to. */
const runOf = new WeakMap<SelectionEdit, Run>();

/** `edit`, recorded as one edit of `run`. */
function inRun<E extends SelectionEdit>(edit: E, run: Run): E {
  runOf.set(edit, run);
  return edit;
}

/** `edit`, recorded as one edit of `from`'s run: an edit that stands in for `from`, so one can continue it. */
export function continuing<E extends SelectionEdit>(edit: E, from: SelectionEdit): E {
  const run = runOf.get(from);
  if (run) runOf.set(edit, run);
  return edit;
}

/** The run an edit continuing `from` joins, when `from` was an edit of this kind. */
function runFrom(from: SelectionEdit | undefined, mode: Run['mode']): Run | undefined {
  const run = from && runOf.get(from);
  return run && run.mode === mode ? run : undefined;
}

/** A fresh run beginning at `initial`. */
const freshRun = (mode: Run['mode'], initial: unknown, mixed: boolean, sent: Run['sent']): Run => ({
  mode, initial, working: initial, sent, reached: new Set(), mixed, touched: false, ended: false,
});

/** The edit callbacks of a spec whose value is a `T`. */
interface ValueCallbacks<T> {
  onChange: (next: T) => void;
  onInput?: (next: T) => void;
  onCancel?: () => void;
}

/** How a selection held as one `T` over values `V` is read and written. */
interface ValueOps<V, T> {
  copy(value: T): T;
  same(a: T, b: T): boolean;
  holds(value: T, v: V): boolean;
  step(value: T, v: V, to: boolean): T;
  /** `base` with each of `values` held as `from` holds it, the rest as `base` does. */
  rebase(base: T, from: T, values: ReadonlySet<V>): T;
  /** What a value a step reached and the draft does not hold draws: `'off'` for a list, where a step set it off,
   *  mixed or not; for one value, which a sweep only moves past, what it draws once the draft is the value. */
  unheld(v: V): SelectState;
}

/**
 * The edit of a list or a single value held as `T`, over `values`, of the selection whose value is now `now`. Steps
 * work on a copy, sent to `onInput` or drafted, and `commit` and `cancel` end the run as the edit callbacks say.
 * Continuing `from`, it goes on from where that run's steps left the values they reached, over what the caller holds
 * now; so a change the caller made meanwhile to a value no step reached is kept, and what a cancel puts back is `now`
 * with the reached values as they began.
 */
function valueEdit<V, T>(
  from: SelectionEdit | undefined,
  mode: 'single' | 'multiple',
  now: T,
  mixedAtStart: boolean,
  values: readonly V[],
  spec: ValueCallbacks<T>,
  ops: ValueOps<V, T>,
): SelectionEdit {
  if (oneStep) spec = { onChange: spec.onChange };
  const joining = runFrom(from, mode);
  const run = joining ?? freshRun(mode, now, mixedAtStart, false);
  const reached = run.reached as Set<V>;
  if (joining && !run.ended) run.working = ops.rebase(now, run.working as T, reached);
  /** Where the run began, over what the caller holds now. */
  const start = (): T => ops.rebase(run.working as T, run.initial as T, reached);
  const move = (next: T, to: readonly V[]): void => {
    for (const v of to) reached.add(v);
    if (ops.same(next, run.working as T)) return;
    run.working = next;
    run.touched = true;
    if (spec.onInput) {
      run.sent = true;
      spec.onInput(ops.copy(next));
    }
  };
  const back = (): void => {
    if (run.sent && !run.mixed) spec.onInput?.(ops.copy(start()));
    spec.onCancel?.();
  };
  return inRun({
    set: (i, to) => {
      if (run.ended || i >= values.length) return;
      move(ops.step(run.working as T, values[i]!, to), [values[i]!]);
    },
    apply: (changes) => {
      if (run.ended) return;
      let next = run.working as T;
      const to: V[] = [];
      for (const [i, on] of changes) {
        if (i >= values.length) continue;
        next = ops.step(next, values[i]!, on);
        to.push(values[i]!);
      }
      move(next, to);
    },
    revert: () => {
      if (run.ended) return;
      move(start(), []);
      reached.clear();
    },
    commit: () => {
      if (run.ended) return;
      run.ended = true;
      if (!run.touched) return;
      if (!ops.same(run.working as T, start())) return spec.onChange(ops.copy(run.working as T));
      back();
    },
    cancel: () => {
      if (run.ended) return;
      run.ended = true;
      if (run.touched) back();
    },
    drafted: (i) => {
      const v = values[i];
      if (spec.onInput || run.ended || v === undefined || !reached.has(v)) return undefined;
      return ops.holds(run.working as T, v) ? 'on' : ops.unheld(v);
    },
  }, run);
}

/** `spec`'s selection over `values`, one per item in order. */
export function createSelectionModel<V>(spec: SelectionSpec<V>, values: readonly V[]): SelectionModel {
  const mixed = spec.mixedValues ?? [];
  if (spec.mode === 'multiple') {
    type Multiple = { on: readonly V[]; mixed: readonly V[] };
    const on = spec.value;
    const flip = (list: readonly V[], v: V, to: boolean): V[] => (to ? [...list, v] : list.filter((w) => !same(w, v)));
    const listSame = (a: readonly V[], b: readonly V[]): boolean =>
      a === b || (a.length === b.length && a.every((v) => b.some((w) => same(v, w))));
    const rebaseList = (base: readonly V[], from: readonly V[], reached: ReadonlySet<V>): readonly V[] =>
      base.length + from.length === 0 ? base : [
        ...base.filter((v) => !reached.has(v)),
        ...from.filter((v) => reached.has(v)),
      ];
    const report = (callback: MultipleSelection<V>['onChange'], next: Multiple): void =>
      callback([...next.on], [...next.mixed]);
    const step = (value: Multiple, v: V, to: boolean): Multiple => {
      const wasOn = value.on.includes(v);
      const wasMixed = value.mixed.includes(v);
      if (wasOn === to && !wasMixed) return value;
      return {
        on: wasOn === to ? value.on : flip(value.on, v, to),
        mixed: wasMixed ? value.mixed.filter((w) => !same(w, v)) : value.mixed,
      };
    };
    return {
      mode: 'multiple',
      followsFocus: false,
      stateOf: (i) => (on.includes(values[i]!) ? 'on' : mixed.includes(values[i]!) ? 'mixed' : 'off'),
      press: (i) => {
        const v = values[i]!;
        report(spec.onChange, step({ on, mixed }, v, !on.includes(v)));
      },
      edit: (from) => valueEdit<V, Multiple>(
        from, 'multiple', { on, mixed }, values.some((v) => mixed.includes(v) && !on.includes(v)), values, {
          onChange: (next) => report(spec.onChange, next),
          onInput: spec.onInput && ((next) => report(spec.onInput!, next)),
          onCancel: spec.onCancel,
        }, {
          copy: (value) => value,
          same: (a, b) => listSame(a.on, b.on) && listSame(a.mixed, b.mixed),
          holds: (value, v) => value.on.includes(v),
          step,
          rebase: (base, from, reached) => ({
            on: rebaseList(base.on, from.on, reached),
            mixed: rebaseList(base.mixed, from.mixed, reached),
          }),
          unheld: () => 'off',
        },
      ),
    };
  }
  const choose = (next: V | null): void => spec.onChange(next);
  return {
    mode: 'single',
    followsFocus: spec.followsFocus ?? true,
    stateOf: (i) => (same(spec.value, values[i]) ? 'on' : mixed.includes(values[i]!) ? 'mixed' : 'off'),
    press: (i) => {
      if (!same(spec.value, values[i])) choose(values[i]!);
      else if (spec.allowDeselect) choose(null);
    },
    edit: (from) => valueEdit<V, V | null>(
      from, 'single', spec.value, values.some((v) => mixed.includes(v) && !same(spec.value, v)), values, spec, {
        copy: (value) => value,
        same,
        holds: (value, v) => same(value, v),
        step: (value, v, to) => (to ? v : same(value, v) && spec.allowDeselect ? null : value),
        // One value: where a step reached any, the run's value stands.
        rebase: (base, from, reached) => (reached.size > 0 ? from : base),
        unheld: (v) => (mixed.includes(v) ? 'mixed' : 'off'),
      },
    ),
  };
}

/**
 * The selection of items that each own their state: any number on, and any mixed. `keys` names each item's identity,
 * one per item in order (a segment's value, say), so an edit continued on a later model (`edit(from)`) puts each item
 * back by its key after the items are removed or reordered: an item gone since the edit began is skipped, and one
 * that was not there at its start is left alone. Without `keys`, items are matched by index.
 */
export function createEachSelectionModel(items: readonly OwnSelection[], keys?: readonly unknown[]): SelectionModel {
  const stateOf = (item: OwnSelection | undefined): SelectState => (item?.mixed ? 'mixed' : item?.selected ? 'on' : 'off');
  const keyOf = (i: number): unknown => (keys ? keys[i] : i);
  return {
    mode: 'multiple',
    followsFocus: false,
    stateOf: (i) => stateOf(items[i]),
    press: (i) => items[i]!.onChange(stateOf(items[i]) !== 'on'),
    edit: (from) => {
      const run = runFrom(from, 'each')
        ?? freshRun('each', new Map(items.map((item, i) => [keyOf(i), stateOf(item)])), false, new Set());
      if (run.working === run.initial) run.working = new Map<unknown, boolean>();
      const initial = run.initial as ReadonlyMap<unknown, SelectState>;
      const working = run.working as Map<unknown, boolean>;
      const sent = run.sent as Set<unknown>;
      const preview = !oneStep;
      const inputOf = (item: OwnSelection): ((next: boolean) => void) | undefined => (preview ? item.onInput : undefined);
      const indexOf = new Map(items.map((_, i) => [keyOf(i), i]));
      // What this edit itself set, ahead of a caller's items it has not yet re-rendered.
      const mine = new Map<unknown, boolean>();
      // An index past the list is an item gone since the edit began, and is left alone.
      const set = (i: number, to: boolean): void => {
        const item = items[i];
        if (run.ended || item === undefined) return;
        const key = keyOf(i);
        const held = mine.has(key) ? mine.get(key) : inputOf(item) ? undefined : working.get(key);
        const now = held === undefined ? stateOf(item) : held ? 'on' : 'off';
        if (now === (to ? 'on' : 'off')) return;
        mine.set(key, to);
        working.set(key, to);
        run.touched = true;
        const input = inputOf(item);
        if (input) {
          sent.add(key);
          input(to);
        }
      };
      /** Each item a step reached and still listed, with how it stood as the run began. */
      const reached = (): [OwnSelection, boolean, SelectState][] => [...working].flatMap(([key, to]) => {
        const i = indexOf.get(key);
        const was = initial.get(key);
        return i === undefined || was === undefined ? [] : [[items[i]!, to, was] as [OwnSelection, boolean, SelectState]];
      });
      const backOut = (item: OwnSelection, was: SelectState, key: unknown): void => {
        if (!preview) return;
        if (sent.has(key) && was !== 'mixed') item.onInput?.(was === 'on');
        item.onCancel?.();
      };
      const keyed = (item: OwnSelection): unknown => keyOf(items.indexOf(item));
      return inRun({
        set,
        apply: (changes) => { for (const [i, to] of changes) set(i, to); },
        // An item that started mixed has no one value to report: its draft is dropped, so it draws mixed again, and
        // one whose caller previews it is left as the edit left it until the edit ends.
        revert: () => {
          items.forEach((item, i) => {
            const key = keyOf(i);
            const was = initial.get(key);
            if (run.ended || was === undefined || !working.has(key)) return;
            if (was !== 'mixed') set(i, was === 'on');
            else if (!inputOf(item)) working.delete(key);
          });
        },
        // Items the run left where they began are backed out first, then the changed ones commit, so a caller ending
        // its preview on the first callback it hears ends it before any commit.
        commit: () => {
          if (run.ended) return;
          run.ended = true;
          const all = reached();
          for (const [item, to, was] of all) if (was === (to ? 'on' : 'off')) backOut(item, was, keyed(item));
          for (const [item, to, was] of all) if (was !== (to ? 'on' : 'off')) item.onChange(to);
        },
        cancel: () => {
          if (run.ended) return;
          run.ended = true;
          for (const [item, , was] of reached()) backOut(item, was, keyed(item));
        },
        drafted: (i) => {
          const item = items[i];
          const key = keyOf(i);
          if (run.ended || item === undefined || inputOf(item) || !working.has(key)) return undefined;
          return working.get(key) ? 'on' : 'off';
        },
      }, run);
    },
  };
}

/** A sweep in progress: one edit of a selection, its steps sent or drafted as they happen (docs/conventions.md, "Edit
 *  callbacks"). */
export interface SweepRun {
  /** Reach item `index`. */
  reach(index: number): void;
  /** Set several items on or off as one step of the sweep: a refill as it ends, say. */
  apply(changes: ReadonlyMap<number, boolean>): void;
  /** Put back the press-time states, as a step: the sweep goes on from there. */
  revert(): void;
  /** Release: `onChange` with what the sweep changed. */
  commit(): void;
  /** Abandon it: `onCancel`, after `onInput` with where it began where it sent anything and has one value to go back to. */
  cancel(): void;
  /** What item `index` draws while the sweep runs, where the control draws the draft (`SelectionEdit.drafted`). */
  drafted(index: number): SelectState | undefined;
}

/** `edit` as a sweep that reaches items through `reach`. */
const runOver = (edit: SelectionEdit, reach: (index: number) => void): SweepRun => ({
  reach,
  apply: (changes) => edit.apply(changes),
  revert: () => edit.revert(),
  commit: () => edit.commit(),
  cancel: () => edit.cancel(),
  drafted: (i) => edit.drafted(i),
});

/** A sweep over `model` from a press on item `from`: each item it `reach`es is set to the opposite of whether the
 *  pressed one was on, so a drag from an off or mixed item turns on everything it crosses and one from an on item
 *  turns it off. It is one edit: `commit` on release, `cancel` to abandon it. */
export function sweepFrom(model: SelectionModel, from: number): SweepRun {
  const to = model.stateOf(from) !== 'on';
  const edit = model.edit();
  return runOver(edit, (i) => edit.set(i, to));
}

/** `changes` as one edit of `model` of its own, committed at once: a press's or a key's. */
function applyOnce(model: SelectionModel, changes: ReadonlyMap<number, boolean>): void {
  oneStep = true;
  let edit: SelectionEdit;
  try {
    edit = model.edit();
  } finally {
    oneStep = false;
  }
  edit.apply(changes);
  edit.commit();
}

/** The press-time states of the items `enabled` lets a solo change, keyed for `soloChanges`; a mixed item is off. */
function soloStates(model: SelectionModel, count: number, enabled: (index: number) => boolean): Map<string, boolean> {
  const states = new Map<string, boolean>();
  for (let i = 0; i < count; i++) if (enabled(i)) states.set(String(i), model.stateOf(i) === 'on');
  return states;
}

/** `soloChanges(states, keep)` as every item of `states` set to what it ends at, for a `SelectionEdit`. */
function soloTargets(states: ReadonlyMap<string, boolean>, keep: ReadonlySet<string>): Map<number, boolean> {
  const changes = soloChanges(states, keep);
  return new Map([...states].map(([i, on]) => [Number(i), getOwn(changes, i) ?? on]));
}

/** What an Alt-press on item `index` does, by ui-input's `soloChanges`: in a multiple selection, that item on and
 *  every other one off, or, when that already holds, every one on; a mixed item counts as off, and an item
 *  `enabled` refuses is left alone. In a single selection it is a press, of an item `enabled` lets through. */
export function soloFrom(
  model: SelectionModel,
  index: number,
  count: number,
  enabled: (index: number) => boolean = () => true,
): void {
  if (!enabled(index)) return;
  if (model.mode !== 'multiple') return model.press(index);
  applyOnce(model, soloTargets(soloStates(model, count, enabled), new Set([String(index)])));
}

/**
 * An Alt-sweep over `model` from a press on item `from`: the items reached so far on and every other one off,
 * worked out each time from the states at the press, never from the last step. Until a second item is reached it
 * is {@link soloFrom}'s solo of `from`, so a sweep that never leaves it can turn every item back on. An item
 * `enabled` refuses at the press, or as it is reached, is not reached, and one it refuses at a later step is not
 * changed by that step. It is one edit, as {@link sweepFrom}'s is. A single selection sweeps as {@link sweepFrom} does, over
 * the items `enabled` lets through.
 */
export function soloSweepFrom(
  model: SelectionModel,
  from: number,
  count: number,
  enabled: (index: number) => boolean = () => true,
): SweepRun {
  if (model.mode !== 'multiple') {
    const run = sweepFrom(model, from);
    return { ...run, reach: (i) => { if (enabled(from) && enabled(i)) run.reach(i); } };
  }
  const states = soloStates(model, count, enabled);
  const keep = new Set<string>();
  const edit = model.edit();
  return {
    reach: (i) => {
      const key = String(i);
      // An item disabled as it is reached is not reached: enabled later, it is still not one the sweep kept.
      if (!states.has(key) || keep.has(key) || !enabled(i)) return;
      keep.add(key);
      const targets = keep.size === 1 ? soloTargets(states, keep) : new Map([...states.keys()].map((k) => [Number(k), keep.has(k)]));
      // An item disabled since the press is left as it is now.
      edit.apply(new Map([...targets].filter(([at]) => enabled(at))));
    },
    apply: (changes) => edit.apply(changes),
    revert: () => edit.revert(),
    commit: () => edit.commit(),
    cancel: () => edit.cancel(),
    drafted: (i) => edit.drafted(i),
  };
}

/** Turns every item `enabled` lets through on, where none of `model`'s is on or mixed. */
export function refill(model: SelectionModel, count: number, enabled: (index: number) => boolean = () => true): void {
  if (model.mode !== 'multiple') return;
  const items = Array.from({ length: count }, (_, i) => i);
  if (items.some((i) => model.stateOf(i) !== 'off')) return;
  applyOnce(model, new Map(items.filter(enabled).map((i) => [i, true])));
}

/** `model`, whose press on the one item still on turns every item `enabled` lets through on instead of leaving none. */
export function refilling(model: SelectionModel, count: number, enabled: (index: number) => boolean = () => true): SelectionModel {
  if (model.mode !== 'multiple') return model;
  const items = Array.from({ length: count }, (_, i) => i);
  const last = (index: number): boolean => items.every((i) => (model.stateOf(i) === 'on') === (i === index) && model.stateOf(i) !== 'mixed');
  return {
    ...model,
    press: (index) => {
      if (last(index)) applyOnce(model, new Map(items.filter(enabled).map((i) => [i, true])));
      else model.press(index);
    },
  };
}

/** What the keyboard does with `model`'s items. Where a single selection follows focus, the tab stop sits on the
 *  chosen item and an arrow landing on one chooses it; otherwise the arrows only move focus, and Space or Enter
 *  presses, or with Alt held solos ({@link soloFrom}). `enabled(i)` is false for an item nothing may choose. */
export function selectionKeys(
  model: SelectionModel,
  count: number,
  enabled: (index: number) => boolean = () => true,
): { tabStop?: number; landed?: (index: number) => void; activate?: (index: number, held?: { alt?: boolean }) => void } {
  if (model.mode === 'single' && model.followsFocus) {
    let chosen = -1;
    for (let i = 0; i < count && chosen < 0; i++) if (model.stateOf(i) === 'on') chosen = i;
    return { tabStop: chosen >= 0 ? chosen : undefined, landed: (i) => { if (enabled(i)) applyOnce(model, new Map([[i, true]])); } };
  }
  return {
    activate: (i, held) => {
      if (!enabled(i)) return;
      if (held?.alt) soloFrom(model, i, count, enabled);
      else model.press(i);
    },
  };
}

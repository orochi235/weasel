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

/** At most one item on, held as its value or `null`. */
export interface SingleSelection<V> {
  mode?: 'single';
  value: V | null;
  onChange: (next: V | null) => void;
  /** A click on the item that is on turns it off. Default false. */
  allowDeselect?: boolean;
  /** Values drawn mixed, where `value` holds none of them. A click on one chooses it. */
  mixedValues?: readonly V[];
  /** The arrow keys choose the item they land on, as a radio group's do. Default true; false moves focus only,
   *  and Space or Enter chooses. */
  followsFocus?: boolean;
}

/** Any number of items on, held as a list of their values. */
export interface MultipleSelection<V> {
  mode: 'multiple';
  value: readonly V[];
  onChange: (next: V[]) => void;
  /**
   * Values that are neither on nor off: the sources this aggregates disagree (a text range bold in part of it, a
   * multi-selection whose nodes differ). `value` wins where the two lists overlap. A click on one turns it on.
   */
  mixedValues?: readonly V[];
}

/** One spec for a run of items whose selection is one value or a list of them. */
export type SelectionSpec<V> = SingleSelection<V> | MultipleSelection<V>;

/** One item that owns its own on/off state. */
export interface OwnSelection {
  selected: boolean;
  onChange: (next: boolean) => void;
  /** Neither on nor off: the sources it aggregates disagree. `selected` is not read while it is. A press turns it
   *  on, and setting it off, as a solo or a sweep does, reports `false`. Default false. */
  mixed?: boolean;
}

/** A run of changes to a selection, each from where the last left it: a sweep's. */
export interface SelectionEdit {
  /** Set item `index` on or off. */
  set(index: number, on: boolean): void;
  /** Set several items on or off, reported as one change where the spec holds a list or a single value. */
  apply(changes: ReadonlyMap<number, boolean>): void;
  /** Put back what the edit started from. */
  revert(): void;
}

/** A selection over items by index. */
export interface SelectionModel {
  /** At most one item on, or any number. */
  readonly mode: 'single' | 'multiple';
  stateOf(index: number): SelectState;
  /** What a click on item `index` does: choose it, or flip it. */
  press(index: number): void;
  /** Start a run of changes. Each `set` reports as it happens, from the edit's own copy, so a run faster than
   *  the component re-renders loses none of them. Given `from`, an edit of an earlier model of the same selection,
   *  the run continues that one: its `revert` puts back what `from` started from, a value no item shows included. */
  edit(from?: SelectionEdit): SelectionEdit;
  /** The arrow keys choose as they move. */
  readonly followsFocus: boolean;
}

/** Whether `a` and `b` are one value as `Array.prototype.includes` reads them: `NaN` is itself, `-0` is `0`. */
const same = (a: unknown, b: unknown): boolean => a === b || (Number.isNaN(a) && Number.isNaN(b));

/** What each edit started from, by mode, for an edit that continues it. */
const startOf = new WeakMap<SelectionEdit, { mode: 'single' | 'multiple' | 'each'; initial: unknown }>();

/** `edit`, recorded as starting from `initial`. */
function begun<E extends SelectionEdit>(edit: E, mode: 'single' | 'multiple' | 'each', initial: unknown): E {
  startOf.set(edit, { mode, initial });
  return edit;
}

/** `edit`, recorded as starting where `from` did: an edit that stands in for `from`, so one can continue it. */
export function continuing<E extends SelectionEdit>(edit: E, from: SelectionEdit): E {
  const start = startOf.get(from);
  if (start) startOf.set(edit, start);
  return edit;
}

/** Where an edit continuing `from` starts: what `from` started from, when it was an edit of this kind, else `now`. */
function startFrom<T>(from: SelectionEdit | undefined, mode: 'single' | 'multiple' | 'each', now: T): T {
  const start = from && startOf.get(from);
  return start && start.mode === mode ? (start.initial as T) : now;
}

/** `spec`'s selection over `values`, one per item in order. */
export function createSelectionModel<V>(spec: SelectionSpec<V>, values: readonly V[]): SelectionModel {
  const mixed = spec.mixedValues ?? [];
  if (spec.mode === 'multiple') {
    const on = spec.value;
    const flip = (list: readonly V[], v: V, to: boolean): V[] => (to ? [...list, v] : list.filter((w) => !same(w, v)));
    return {
      mode: 'multiple',
      followsFocus: false,
      stateOf: (i) => (on.includes(values[i]!) ? 'on' : mixed.includes(values[i]!) ? 'mixed' : 'off'),
      press: (i) => spec.onChange(flip(on, values[i]!, !on.includes(values[i]!))),
      edit: (from) => {
        const initial = startFrom<readonly V[]>(from, 'multiple', on);
        let working: readonly V[] = on;
        return begun({
          set: (i, to) => {
            const v = values[i]!;
            if (working.includes(v) === to) return;
            const next = flip(working, v, to);
            working = next;
            spec.onChange(next);
          },
          apply: (changes) => {
            let next = working;
            for (const [i, to] of changes) if (next.includes(values[i]!) !== to) next = flip(next, values[i]!, to);
            if (next === working) return;
            working = next;
            spec.onChange([...next]);
          },
          // The edit goes on from what it put back, so a later `set` is measured against that.
          revert: () => {
            if (working === initial) return;
            working = initial;
            spec.onChange([...initial]);
          },
        }, 'multiple', initial);
      },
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
    edit: (from) => {
      const initial = startFrom<V | null>(from, 'single', spec.value);
      let working = spec.value;
      return begun({
        set: (i, to) => {
          const next = to ? values[i]! : same(working, values[i]) && spec.allowDeselect ? null : working;
          if (same(next, working)) return;
          working = next;
          choose(next);
        },
        apply: (changes) => {
          let next = working;
          for (const [i, to] of changes) {
            if (to) next = values[i]!;
            else if (same(next, values[i]) && spec.allowDeselect) next = null;
          }
          if (same(next, working)) return;
          working = next;
          choose(next);
        },
        revert: () => {
          if (same(working, initial)) return;
          working = initial;
          choose(initial);
        },
      }, 'single', initial);
    },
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
      const initial = startFrom<ReadonlyMap<unknown, SelectState>>(from, 'each', new Map(items.map((item, i) => [keyOf(i), stateOf(item)])));
      const working = items.map(stateOf);
      // An index past the list is an item gone since the edit began, and is left alone.
      const set = (i: number, to: boolean): void => {
        const item = items[i];
        const state = to ? 'on' : 'off';
        if (item === undefined || working[i] === state) return;
        working[i] = state;
        item.onChange(to);
      };
      return begun({
        set,
        apply: (changes) => { for (const [i, to] of changes) set(i, to); },
        // An item that started mixed has no one value to report, so it is left as the edit left it.
        revert: () => {
          working.forEach((state, i) => {
            const was = initial.get(keyOf(i));
            if (was === undefined || was === 'mixed' || state === was) return;
            set(i, was === 'on');
          });
        },
      }, 'each', initial);
    },
  };
}

/** A sweep over `model` from a press on item `from`: each item it `reach`es is set to the opposite of whether the
 *  pressed one was on, so a drag from an off or mixed item turns on everything it crosses and one from an on item
 *  turns it off. `revert` puts back what the sweep started from. */
export function sweepFrom(model: SelectionModel, from: number): { reach(index: number): void; revert(): void } {
  const to = model.stateOf(from) !== 'on';
  const edit = model.edit();
  return { reach: (i) => edit.set(i, to), revert: () => edit.revert() };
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
  model.edit().apply(soloTargets(soloStates(model, count, enabled), new Set([String(index)])));
}

/**
 * An Alt-sweep over `model` from a press on item `from`: the items reached so far on and every other one off,
 * worked out each time from the states at the press, never from the last step. Until a second item is reached it
 * is {@link soloFrom}'s solo of `from`, so a sweep that never leaves it can turn every item back on. An item
 * `enabled` refuses at the press, or as it is reached, is not reached, and one it refuses at a later step is not
 * changed by that step; `revert` puts back the press-time states. A single selection sweeps as {@link sweepFrom} does, over
 * the items `enabled` lets through.
 */
export function soloSweepFrom(
  model: SelectionModel,
  from: number,
  count: number,
  enabled: (index: number) => boolean = () => true,
): { reach(index: number): void; revert(): void } {
  if (model.mode !== 'multiple') {
    if (!enabled(from)) return { reach: () => {}, revert: () => {} };
    const run = sweepFrom(model, from);
    return { reach: (i) => { if (enabled(i)) run.reach(i); }, revert: run.revert };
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
    revert: () => edit.revert(),
  };
}

/** Turns every item `enabled` lets through on, where none of `model`'s is on or mixed. */
export function refill(model: SelectionModel, count: number, enabled: (index: number) => boolean = () => true): void {
  if (model.mode !== 'multiple') return;
  const items = Array.from({ length: count }, (_, i) => i);
  if (items.some((i) => model.stateOf(i) !== 'off')) return;
  model.edit().apply(new Map(items.filter(enabled).map((i) => [i, true])));
}

/** `model`, whose press on the one item still on turns every item `enabled` lets through on instead of leaving none. */
export function refilling(model: SelectionModel, count: number, enabled: (index: number) => boolean = () => true): SelectionModel {
  if (model.mode !== 'multiple') return model;
  const items = Array.from({ length: count }, (_, i) => i);
  const last = (index: number): boolean => items.every((i) => (model.stateOf(i) === 'on') === (i === index) && model.stateOf(i) !== 'mixed');
  return {
    ...model,
    press: (index) => {
      if (last(index)) model.edit().apply(new Map(items.filter(enabled).map((i) => [i, true])));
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
    return { tabStop: chosen >= 0 ? chosen : undefined, landed: (i) => { if (enabled(i)) model.edit().set(i, true); } };
  }
  return {
    activate: (i, held) => {
      if (!enabled(i)) return;
      if (held?.alt) soloFrom(model, i, count, enabled);
      else model.press(i);
    },
  };
}

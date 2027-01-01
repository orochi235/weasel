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
import { applyOnce } from './selectionModels';

export { continuing, createEachSelectionModel, createSelectionModel } from './selectionModels';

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

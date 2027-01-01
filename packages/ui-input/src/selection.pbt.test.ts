/**
 * Stateful model test of selection: presses, sweeps (reached, maybe reverted, then released or canceled), and the
 * keyboard's landing and activation, on a single selection, a multiple one, and items that own their state,
 * re-rendered with the value after every command as a component would be, by a caller that previews a sweep
 * (`onInput`) or one that leaves its draft to the control. Each step checks what every item shows against a plain
 * model, and that the edit callbacks report as docs/conventions.md's "Edit callbacks" says: a step previews once, an
 * edit commits once and only where it changed something, and a canceled one restores what it began from.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from './pbt.fixture';
import {
  createSelectionModel, selectionKeys, createEachSelectionModel, sweepFrom, type SelectState, type SelectionModel,
} from './selection';

const RUNS = 200;
const N = 6;
const VALUES = ['a', 'b', 'c', 'd', 'e', 'f'] as const;
type V = (typeof VALUES)[number];

interface Config { mode: 'single' | 'multiple' | 'each'; allowDeselect: boolean; followsFocus: boolean; mixed: V[]; disabled: number[]; preview: boolean }

/** What the model holds: the value as the component last rendered it, and how many commits, previews and cancels
 *  were reported. */
interface Model { single: V | null; multiple: V[]; mixed: V[]; each: boolean[]; reports: number; inputs: number; cancels: number }

interface Real {
  cfg: Config;
  single: V | null;
  multiple: V[];
  mixed: V[];
  each: boolean[];
  reports: number;
  inputs: number;
  cancels: number;
  /** What a previewing caller holds to restore on cancel, from its first preview: the value, or each item's state. */
  before: { single: V | null; multiple: V[]; mixed: V[] } | null;
  eachBefore: Map<number, boolean>;
  /** A fresh model over the value as last reported: a re-render. */
  model(): SelectionModel;
}

const t = tally();

function makeReal(cfg: Config, init: Model): Real {
  const hold = (): void => { r.before ??= { single: r.single, multiple: [...r.multiple], mixed: [...r.mixed] }; };
  const commit = (): void => { r.reports++; r.before = null; };
  const cancel = (): void => {
    r.cancels++;
    if (r.before) ({ single: r.single, multiple: r.multiple, mixed: r.mixed } = r.before);
    r.before = null;
  };
  const r: Real = {
    cfg, single: init.single, multiple: [...init.multiple], mixed: [...init.mixed], each: [...init.each], reports: 0, inputs: 0, cancels: 0,
    before: null, eachBefore: new Map(),
    model() {
      if (cfg.mode === 'single') {
        return createSelectionModel({
          value: r.single, onChange: (v) => { r.single = v; commit(); }, allowDeselect: cfg.allowDeselect, followsFocus: cfg.followsFocus, mixedValues: cfg.mixed,
          ...(cfg.preview ? { onInput: (v: V | null) => { hold(); r.single = v; r.inputs++; } } : {}), onCancel: cancel,
        }, VALUES);
      }
      if (cfg.mode === 'multiple') {
        return createSelectionModel<V>({
          mode: 'multiple', value: r.multiple, onChange: (v, mixed) => { r.multiple = v; r.mixed = mixed; commit(); }, mixedValues: r.mixed,
          ...(cfg.preview ? { onInput: (v: V[], mixed: V[]) => { hold(); r.multiple = v; r.mixed = mixed; r.inputs++; } } : {}), onCancel: cancel,
        }, VALUES);
      }
      return createEachSelectionModel(r.each.map((selected, i) => ({
        selected,
        onChange: (v: boolean) => { r.each[i] = v; r.reports++; r.eachBefore.delete(i); },
        ...(cfg.preview ? { onInput: (v: boolean) => { if (!r.eachBefore.has(i)) r.eachBefore.set(i, r.each[i]!); r.each[i] = v; r.inputs++; } } : {}),
        onCancel: () => {
          r.cancels++;
          if (r.eachBefore.has(i)) r.each[i] = r.eachBefore.get(i)!;
          r.eachBefore.delete(i);
        },
      })));
    },
  };
  return r;
}

const isOn = (m: Model, cfg: Config, i: number): boolean =>
  cfg.mode === 'single' ? m.single === VALUES[i] : cfg.mode === 'multiple' ? m.multiple.includes(VALUES[i]!) : m.each[i]!;

function stateOf(m: Model, cfg: Config, i: number): SelectState {
  if (isOn(m, cfg, i)) return 'on';
  return cfg.mode !== 'each' && m.mixed.includes(VALUES[i]!) ? 'mixed' : 'off';
}

/** Set item `i` on or off in the model, as one edit step does; whether it changed. Counted as a commit unless
 *  `counted` is false. */
function setIn(m: Model, cfg: Config, i: number, on: boolean, counted = true): boolean {
  const v = VALUES[i]!;
  if (cfg.mode === 'single') {
    const next = on ? v : m.single === v && cfg.allowDeselect ? null : m.single;
    if (next === m.single) return false;
    m.single = next;
  } else if (cfg.mode === 'multiple') {
    const wasOn = m.multiple.includes(v);
    if (wasOn === on && !m.mixed.includes(v)) return false;
    if (wasOn !== on) m.multiple = on ? [...m.multiple, v] : m.multiple.filter((w) => w !== v);
    m.mixed = m.mixed.filter((w) => w !== v);
  } else {
    if (m.each[i] === on) return false;
    m.each[i] = on;
  }
  if (counted) m.reports++;
  return true;
}

function check(m: Model, r: Real): void {
  const model = r.model();
  for (let i = 0; i < N; i++) expect(model.stateOf(i)).toBe(stateOf(m, r.cfg, i));
  expect(r.reports).toBe(m.reports);
  expect(r.inputs).toBe(m.inputs);
  expect(r.cancels).toBe(m.cancels);
  expect(r.single).toBe(m.single);
  expect(new Set(r.multiple)).toEqual(new Set(m.multiple));
  expect(r.mixed).toEqual(m.mixed);
  expect(r.multiple.length).toBe(m.multiple.length);
  expect(r.each).toEqual(m.each);
}

/** A click on item `i`, in the model: choose it or flip it. */
function pressIn(m: Model, cfg: Config, i: number): void {
  if (cfg.mode !== 'single') setIn(m, cfg, i, !isOn(m, cfg, i));
  else if (m.single !== VALUES[i]) setIn(m, cfg, i, true);
  else if (cfg.allowDeselect) { m.single = null; m.reports++; }
}

class Press implements fc.Command<Model, Real> {
  constructor(readonly i: number) {}
  check = () => true;
  run(m: Model, r: Real): void {
    const before = m.reports;
    pressIn(m, r.cfg, this.i);
    t.count(m.reports === before ? 'press:noop' : 'press');
    r.model().press(this.i);
    check(m, r);
  }
  toString = () => `press(${this.i})`;
}

const copy = (m: Model): Model => ({ ...m, multiple: [...m.multiple], mixed: [...m.mixed], each: [...m.each] });

const sameValue = (a: Model, b: Model): boolean => a.single === b.single
  && a.mixed.length === b.mixed.length && a.mixed.every((v) => b.mixed.includes(v))
  && a.multiple.length === b.multiple.length && a.multiple.every((v) => b.multiple.includes(v)) && a.each.every((on, i) => on === b.each[i]);

class Sweep implements fc.Command<Model, Real> {
  constructor(readonly from: number, readonly reach: number[], readonly revert: boolean, readonly cancel: boolean) {}
  check = () => true;
  run(m: Model, r: Real): void {
    const { cfg } = r;
    const to = stateOf(m, cfg, this.from) !== 'on';
    const start = copy(m);
    const mixedAtStart = VALUES.some((_, i) => stateOf(start, cfg, i) === 'mixed');
    // Where the sweep has taken the value, which a previewing caller holds and a draft draws.
    const draft = copy(m);
    let touched = false;
    const reached = new Set<number>();
    const step = (i: number, on: boolean): void => {
      if (!setIn(draft, cfg, i, on, false)) return;
      touched = true;
      reached.add(i);
      if (cfg.preview) m.inputs++;
    };
    // The sweep holds the model it started on, however the value moves under it.
    const sweep = sweepFrom(r.model(), this.from);
    for (const i of this.reach) {
      step(i, to);
      sweep.reach(i);
      expect(r.inputs).toBe(m.inputs);
      expect(r.reports).toBe(m.reports);
      // A list draws what a step set off as off, mixed or not; one value draws an item it moved past as the draft does.
      const drawn = (at: number): SelectState => (cfg.mode === 'single' ? stateOf(draft, cfg, at) : isOn(draft, cfg, at) ? 'on' : 'off');
      if (!cfg.preview) for (const at of reached) expect(sweep.drafted(at)).toBe(drawn(at));
    }
    if (this.revert) {
      if (cfg.mode === 'each') for (const i of reached) step(i, start.each[i]!);
      else if (!sameValue(draft, start)) {
        Object.assign(draft, { single: start.single, multiple: [...start.multiple], mixed: [...start.mixed] });
        if (cfg.preview) m.inputs++;
      }
      sweep.revert();
      expect(r.inputs).toBe(m.inputs);
    }
    const left = sameValue(draft, start);
    if (this.cancel) sweep.cancel();
    else sweep.commit();
    if (cfg.mode === 'each') {
      for (const i of reached) {
        const back = draft.each[i] === start.each[i];
        // An item canceled, or released where it began, hears where it began where it was previewed, then a cancel.
        if (this.cancel || back) {
          if (cfg.preview) m.inputs++;
          m.cancels++;
        } else m.reports++;
      }
    } else if (touched) {
      if (!this.cancel && !left) m.reports++;
      else {
        // A mixed start has no one value to go back to, so its cancel comes alone.
        if (cfg.preview && !mixedAtStart) m.inputs++;
        m.cancels++;
      }
    }
    const end = this.cancel ? start : draft;
    m.single = end.single;
    m.multiple = [...end.multiple];
    m.mixed = [...end.mixed];
    m.each = [...end.each];
    t.count(this.cancel ? 'cancel' : left ? 'commit:noop' : 'commit');
    if (this.revert) t.count('revert');
    check(m, r);
  }
  toString = () => `sweep(${this.from}, [${this.reach}], ${this.revert ? 'revert, ' : ''}${this.cancel ? 'cancel' : 'commit'})`;
}

class Key implements fc.Command<Model, Real> {
  constructor(readonly i: number) {}
  check = () => true;
  run(m: Model, r: Real): void {
    const enabled = (i: number): boolean => !r.cfg.disabled.includes(i);
    const keys = selectionKeys(r.model(), N, enabled);
    const follows = r.cfg.mode === 'single' && r.cfg.followsFocus;
    if (follows) {
      const chosen = VALUES.findIndex((_, i) => isOn(m, r.cfg, i));
      expect(keys.tabStop).toBe(chosen >= 0 ? chosen : undefined);
      expect(keys.activate).toBeUndefined();
      if (enabled(this.i)) setIn(m, r.cfg, this.i, true);
      keys.landed!(this.i);
      t.count('landed');
    } else {
      expect(keys.landed).toBeUndefined();
      if (enabled(this.i)) pressIn(m, r.cfg, this.i);
      keys.activate!(this.i);
      t.count(enabled(this.i) ? 'activate' : 'activate:disabled');
    }
    check(m, r);
  }
  toString = () => `key(${this.i})`;
}

const index = fc.integer({ min: 0, max: N - 1 });
const commands = fc.commands([
  index.map((i) => new Press(i)),
  fc.tuple(index, fc.array(index, { maxLength: 5 }), fc.boolean(), fc.boolean(), fc.boolean()).map(([f, rs, rv, self, cancel]) => new Sweep(f, self ? [f, ...rs] : rs, rv, cancel)),
  index.map((i) => new Key(i)),
], { maxCommands: 25 });

const config: fc.Arbitrary<Config> = fc.record({
  mode: fc.constantFrom('single', 'multiple', 'each' as const),
  allowDeselect: fc.boolean(),
  followsFocus: fc.boolean(),
  mixed: fc.subarray([...VALUES]),
  disabled: fc.subarray([0, 1, 2, 3, 4, 5]),
  preview: fc.boolean(),
});

describe('selection — stateful model', () => {
  it('shows, presses, sweeps, reverts, cancels, and keys as the model says, reporting each edit as the edit callbacks do', async () => {
    await fc.assert(fc.property(config, fc.subarray([...VALUES]), commands, (cfg, init, cmds) => {
      const start: Model = {
        single: cfg.mode === 'single' ? (init[0] ?? null) : null,
        multiple: cfg.mode === 'multiple' ? init : [],
        mixed: cfg.mixed,
        each: VALUES.map((v) => cfg.mode === 'each' && init.includes(v)),
        reports: 0,
        inputs: 0,
        cancels: 0,
      };
      fc.modelRun(() => ({ model: copy(start), real: makeReal(cfg, start) }), cmds);
    }), runs(RUNS));
    for (const k of ['press', 'commit', 'cancel', 'revert', 'activate', 'activate:disabled']) t.atLeast(k, 50);
    for (const k of ['commit:noop', 'landed']) t.atLeast(k, 3);
    // A press that changes nothing needs a single selection pressed on its own value without allowDeselect: rare.
    t.atLeast('press:noop', 1);
  }, timeoutFor(RUNS, 10));
});

it('reports only unreached mixed values when a sweep sets mixed items off', async () => {
  await fc.assert(fc.property(fc.subarray([...VALUES], { minLength: 1 }), fc.boolean(), (reached, preview) => {
    const expected = VALUES.filter((v) => !reached.includes(v));
    const input: V[][] = [];
    const changed: V[][] = [];
    const model = createSelectionModel<V>({
      mode: 'multiple',
      value: [],
      mixedValues: VALUES,
      onChange: (_, mixed) => { changed.push(mixed); },
      onInput: preview ? (_, mixed) => { input.push(mixed); } : undefined,
    }, VALUES);
    const edit = model.edit();
    edit.apply(new Map(reached.map((v) => [VALUES.indexOf(v), false] as const)));
    edit.commit();
    expect(changed).toEqual([expected]);
    expect(input).toEqual(preview ? [expected] : []);
  }));
});

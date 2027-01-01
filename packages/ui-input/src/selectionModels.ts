import type { MultipleSelection, OwnSelection, SelectionEdit, SelectionModel, SelectionSpec, SelectState } from './selection';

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

/** `changes` as one edit of `model` of its own, committed at once: a press's or a key's. */
export function applyOnce(model: SelectionModel, changes: ReadonlyMap<number, boolean>): void {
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

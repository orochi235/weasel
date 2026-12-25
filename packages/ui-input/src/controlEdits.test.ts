import { describe, expect, it } from 'vitest';
import { createControlEdits, type EditCallbacks, type EditPart } from './controlEdits';

type Pair = { a: number; b: number };
const A: EditPart<Pair, number> = { read: (v) => v.a, write: (v, a) => ({ ...v, a }) };

/** A control over `value`, whose owner writes back what `keep` answers, and everything sent to it. */
function control<V>(value: V, { previews = true, keep = (v: V) => v, on = {} }: {
  previews?: boolean; keep?: (v: V) => V; on?: EditCallbacks<V>;
} = {}) {
  const state = { value, refuses: false, redraws: 0 };
  const log: unknown[] = [];
  const edits = createControlEdits<V>({
    value: () => state.value,
    callbacks: () => ({
      onInput: previews ? (v) => { log.push(['input', v]); state.value = keep(v); on.onInput?.(v); } : undefined,
      onChange: (v) => { log.push(['change', v]); state.value = keep(v); on.onChange?.(v); },
      onCancel: () => { log.push(['cancel']); on.onCancel?.(); },
    }),
    refuses: () => state.refuses,
    redraw: () => { state.redraws++; },
  });
  return { state, log, edits };
}

describe('createControlEdits', () => {
  it('puts back an explicit undefined a whole-value cancel is given, and where it began given none', () => {
    const named = control<string | undefined>('named');
    const edit = named.edits.begin()!;
    edit.input('other');
    edit.cancel(undefined);
    expect(named.log).toEqual([['input', 'other'], ['input', undefined], ['cancel']]);
    const plain = control<string | undefined>('named');
    const again = plain.edits.begin()!;
    again.input('other');
    again.cancel();
    expect(plain.log).toEqual([['input', 'other'], ['input', 'named'], ['cancel']]);
  });

  it('reaches what the owner wrote back, and its last input where the owner wrote nothing', () => {
    const clamps = control(1, { keep: (v) => Math.min(v, 3) });
    const clamped = clamps.edits.begin()!;
    clamped.input(9);
    expect(clamped.now()).toBe(3);
    clamped.commit();
    expect(clamps.log).toEqual([['input', 9], ['change', 3]]);

    const ignores = control(1, { keep: () => 1 });
    const ignored = ignores.edits.begin()!;
    ignored.input(9);
    expect(ignored.now()).toBe(9);
    ignored.commit();
    expect(ignores.log).toEqual([['input', 9], ['change', 9]]);
  });

  it('sends the release point only where it differs from the last input', () => {
    const { edits, log } = control(1);
    const edit = edits.begin()!;
    edit.input(2);
    edit.commit(2);
    const next = edits.begin()!;
    next.input(3);
    next.commit(4);
    expect(log).toEqual([['input', 2], ['change', 2], ['input', 3], ['input', 4], ['change', 4]]);
  });

  it('asks for no redraw after a step, which drew nothing of its own', () => {
    const { edits, state } = control(1);
    edits.step(2);
    expect(state.redraws).toBe(0);
    edits.begin()!.input(3);
    edits.end();
    expect(state.redraws).toBe(1);
  });

  it('puts the start back once where a nested control already has, and again where the owner has moved off it', () => {
    const { edits, log, state } = control(1);
    const edit = edits.begin()!;
    edit.input(2);
    edit.input(1);
    edit.cancel();
    expect(log).toEqual([['input', 2], ['input', 1], ['cancel']]);
    const next = edits.begin()!;
    next.input(2);
    next.input(1);
    state.value = 7;
    next.cancel();
    expect(log.slice(-2)).toEqual([['input', 1], ['cancel']]);
    expect(state.value).toBe(1);
  });

  it('begins from the value as its first input finds it', () => {
    const { edits, state, log } = control({ a: 1, b: 1 });
    const edit = edits.begin(A)!;
    state.value = { a: 5, b: 1 };
    edit.input(6);
    edit.cancel();
    expect(log.at(-2)).toEqual(['input', { a: 5, b: 1 }]);
  });

  it('changes nothing by ending where the control drew a value off its stops, and a cancel puts that value back', () => {
    const { edits, log } = control(4.2);
    expect(edits.step(4, { read: (v) => v, write: (_, p) => p }, { drawn: 4 })).toBe(true);
    expect(log).toEqual([]);
    const edit = edits.begin(undefined, { drawn: 4 })!;
    edit.input(5);
    edit.commit(4);
    expect(log).toEqual([['input', 5], ['input', 4.2], ['cancel']]);
  });

  it('takes any result over a mixed value as a change, and puts nothing back', () => {
    const { edits, log } = control(1);
    edits.begin(undefined, { mixed: true })!.commit(1);
    const edit = edits.begin(undefined, { mixed: true })!;
    edit.input(2);
    edit.cancel();
    expect(log).toEqual([['input', 1], ['change', 1], ['input', 2], ['cancel']]);
  });

  it('edits a whole value that is undefined', () => {
    const { edits, log } = control<string | undefined>(undefined);
    edits.step('a');
    edits.step(undefined);
    expect(log).toEqual([['input', 'a'], ['change', 'a'], ['input', undefined], ['change', undefined]]);
  });

  it('draws a draft over the owner\'s other changes, and drops it once the owner writes the part', () => {
    const { edits, state } = control({ a: 1, b: 1 }, { previews: false });
    edits.begin(A)!.input(2);
    state.value = { a: 1, b: 7 };
    edits.sync();
    expect(edits.shown()).toEqual({ a: 2, b: 7 });
    expect(edits.shown({ a: 1, b: 8 })).toEqual({ a: 2, b: 8 });
    state.value = { a: 4, b: 7 };
    edits.sync();
    expect(edits.shown()).toEqual({ a: 4, b: 7 });
    state.value = { a: 1, b: 7 };
    edits.sync();
    expect(edits.shown()).toEqual({ a: 1, b: 7 });
  });

  it('shows a draft an owner taking input is not sent, and sends what it commits', () => {
    const { edits, log } = control(1);
    const edit = edits.begin()!;
    edit.draft(2);
    expect(edits.shown()).toBe(2);
    edit.commit();
    expect(log).toEqual([['change', 2]]);
    const next = edits.begin()!;
    next.draft(5);
    next.cancel();
    expect(log.slice(1)).toEqual([['cancel']]);
    expect(edits.shown()).toBe(2);
  });

  it('removes a part that can be null, once, however the owner writes it back', () => {
    const at = (i: number, count: number): EditPart<number[], number | null> => ({
      read: (v) => (v.length === count ? v[i] : undefined),
      write: (v, part) => (part === null ? v.filter((_, j) => j !== i) : v.map((n, j) => (j === i ? part : n))),
    });
    const { edits, log } = control([1, 2, 3]);
    const edit = edits.begin(at(1, 3))!;
    edit.input(9);
    edit.commit(null);
    expect(log).toEqual([['input', [1, 9, 3]], ['input', [1, 3]], ['change', [1, 3]]]);
  });

  it('is over before its last callback runs, so one that throws or starts another edit leaves nothing open', () => {
    const made = control(1, { on: { onCancel: () => { throw new Error('no'); } } });
    const edit = made.edits.begin()!;
    edit.input(2);
    expect(() => edit.cancel()).toThrow('no');
    expect(made.edits.active).toBe(false);
    edit.input(3);
    expect(made.log).toEqual([['input', 2], ['input', 1], ['cancel']]);

    let chained = false;
    const chain = control(1, { on: { onChange: () => { if (!chained) { chained = true; chain.edits.step(5); } } } });
    chain.edits.step(2);
    expect(chain.log).toEqual([['input', 2], ['change', 2], ['input', 5], ['change', 5]]);
  });
});

describe('ControlEdits.nested', () => {
  it('puts back the outer edit\'s exact start after a nested control puts back its rounded one', () => {
    const { edits, log } = control({ a: 0.123, b: 0 });
    const inner = edits.nested('a', () => edits.begin(A));
    inner.onInput(0.5);
    inner.onInput(0.12);
    inner.onCancel();
    expect(log.slice(-2)).toEqual([['input', { a: 0.123, b: 0 }], ['cancel']]);
  });

  it('carries one edit across callbacks made again for the same control', () => {
    const { edits, log } = control({ a: 1, b: 0 });
    edits.nested('a', () => edits.begin(A)).onInput(2);
    edits.nested('a', () => edits.begin(A)).onChange(3);
    expect(log).toEqual([['input', { a: 2, b: 0 }], ['input', { a: 3, b: 0 }], ['change', { a: 3, b: 0 }]]);
    expect(edits.active).toBe(false);
  });

  it('ignores the rest of a nested control\'s edit once the outer one is over, and takes its next', () => {
    const { edits, log } = control({ a: 1, b: 0 });
    const inner = edits.nested('a', () => edits.begin(A));
    inner.onInput(2);
    edits.end();
    const sent = log.length;
    expect(inner.over).toBe(true);
    inner.onInput(3);
    inner.onChange(4);
    expect(log).toHaveLength(sent);
    inner.onChange(5);
    expect(log.at(-1)).toEqual(['change', { a: 5, b: 0 }]);
  });

  it('ignores a second nested control while the first edits', () => {
    const { edits, log } = control({ a: 1, b: 0 });
    const first = edits.nested('first', () => edits.begin(A));
    const second = edits.nested('second', () => edits.begin(A));
    first.onInput(2);
    second.onInput(8);
    first.onChange(3);
    second.onInput(9);
    second.onCancel();
    expect(log.at(-1)).toEqual(['change', { a: 3, b: 0 }]);
  });
});

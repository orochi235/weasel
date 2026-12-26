import { describe, expect, it } from 'vitest';
import { createLiveSelectionModel } from './createLiveSelectionModel';
import { createSelectionModel, soloSweepFrom, sweepFrom, type SelectionModel } from './selection';

const VALUES = ['a', 'b', 'c'] as const;

/** A component holding a list, which previews a sweep itself and re-renders its model only when `render` is
 *  called. `changes` lists what it heard through `onChange`, and `cancels` how many `onCancel`s. */
function holder(initial: string[], mixedValues: string[] = []) {
  let value = initial;
  const seen: { reported: string[]; heldThen: string[] }[] = [];
  const changes: string[][] = [];
  let cancels = 0;
  const build = (): SelectionModel => {
    const held = value;
    return createSelectionModel<string>({
      mode: 'multiple', value: held, mixedValues,
      onInput: (next) => { seen.push({ reported: next, heldThen: held }); value = next; },
      onChange: (next) => { changes.push(next); value = next; },
      onCancel: () => { cancels++; },
    }, VALUES);
  };
  let model = build();
  return { current: () => model, render: () => { model = build(); }, seen, changes, cancels: () => cancels, value: () => value };
}

describe('createLiveSelectionModel', () => {
  it('reports each step through the model rendered since the last, so the handler sees what it holds', () => {
    const h = holder([]);
    const run = sweepFrom(createLiveSelectionModel(h.current, () => VALUES.length), 0);
    run.reach(0);
    h.render();
    run.reach(1);
    expect(h.seen).toEqual([{ reported: ['a'], heldThen: [] }, { reported: ['a', 'b'], heldThen: ['a'] }]);
  });

  it('continues from what it last reported when the component has not rendered in between', () => {
    const h = holder([]);
    const run = sweepFrom(createLiveSelectionModel(h.current, () => VALUES.length), 0);
    run.reach(0);
    run.reach(1);
    expect(h.value()).toEqual(['a', 'b']);
  });

  it('solos from the press-time states across renders, and puts them back on revert', () => {
    const h = holder(['a', 'b', 'c']);
    const run = soloSweepFrom(createLiveSelectionModel(h.current, () => VALUES.length), 1, VALUES.length);
    run.reach(1);
    h.render();
    run.reach(2);
    expect(h.value()).toEqual(['b', 'c']);
    h.render();
    run.revert();
    expect([...h.value()].sort()).toEqual(['a', 'b', 'c']);
  });

  it('puts back a single selection\'s press-time value on revert, null or off the list included', () => {
    for (const [initial, allowDeselect] of [[null, false], [null, true], ['z', false], ['z', true]] as const) {
      let value: string | null = initial;
      const build = () => createSelectionModel<string>({ value, allowDeselect, onChange: (next) => { value = next; }, onInput: (next) => { value = next; } }, VALUES);
      let model = build();
      const run = sweepFrom(createLiveSelectionModel(() => model, () => VALUES.length), 0);
      run.reach(1);
      model = build();
      run.reach(2);
      expect(value).toBe('c');
      run.revert();
      expect(value).toBe(initial);
    }
  });

  it('commits once through the latest model with what the sweep reached, across renders', () => {
    const h = holder(['c']);
    const run = sweepFrom(createLiveSelectionModel(h.current), 0);
    run.reach(0);
    h.render();
    run.reach(1);
    h.render();
    run.commit();
    expect(h.changes).toEqual([['c', 'a', 'b']]);
  });

  it('cancels a sweep begun over a mixed item with onCancel alone, across renders', () => {
    const h = holder(['a'], ['b']);
    const run = sweepFrom(createLiveSelectionModel(h.current), 1);
    run.reach(1);
    h.render();
    run.reach(2);
    h.render();
    run.cancel();
    expect(h.seen.map((s) => s.reported)).toEqual([['a', 'b'], ['a', 'b', 'c']]);
    expect(h.changes).toEqual([]);
    expect(h.cancels()).toBe(1);
  });

  it('draws the draft of a caller with no onInput across renders, and commits it once', () => {
    const value = ['c'];
    const changes: string[][] = [];
    let model: SelectionModel = createSelectionModel<string>({ mode: 'multiple', value, onChange: (next) => changes.push(next) }, VALUES);
    const run = sweepFrom(createLiveSelectionModel(() => model), 0);
    run.reach(0);
    model = createSelectionModel<string>({ mode: 'multiple', value, onChange: (next) => changes.push(next) }, VALUES);
    run.reach(1);
    expect([0, 1, 2].map((i) => run.drafted(i))).toEqual(['on', 'on', undefined]);
    run.commit();
    expect(changes).toEqual([['c', 'a', 'b']]);
  });
});

import { describe, expect, it } from 'vitest';
import { createSelectionModel, selectionKeys, createEachSelectionModel, soloFrom, soloSweepFrom, sweepFrom, type OwnSelection } from './selection';

const VALUES = ['a', 'b', 'c'] as const;

describe('selection — single', () => {
  it('chooses on a press, and clears the chosen one only with allowDeselect', () => {
    const seen: (string | null)[] = [];
    const m = createSelectionModel<string>({ value: 'a', onChange: (v) => seen.push(v) }, VALUES);
    m.press(1);
    m.press(0);
    expect(seen).toEqual(['b']);
    createSelectionModel<string>({ value: 'a', allowDeselect: true, onChange: (v) => seen.push(v) }, VALUES).press(0);
    expect(seen).toEqual(['b', null]);
  });

  it('draws mixed values the value does not hold', () => {
    const m = createSelectionModel<string>({ value: 'a', mixedValues: ['a', 'b'], onChange: () => {} }, VALUES);
    expect(VALUES.map((_, i) => m.stateOf(i))).toEqual(['on', 'mixed', 'off']);
  });

  it('chooses as the arrows land, unless it does not follow focus', () => {
    const seen: (string | null)[] = [];
    const follows = selectionKeys(createSelectionModel<string>({ value: 'b', onChange: (v) => seen.push(v) }, VALUES), 3);
    expect(follows.tabStop).toBe(1);
    follows.landed?.(2);
    expect(seen).toEqual(['c']);
    const still = selectionKeys(createSelectionModel<string>({ value: 'b', followsFocus: false, onChange: (v) => seen.push(v) }, VALUES), 3);
    expect(still.landed).toBeUndefined();
    still.activate?.(0);
    expect(seen).toEqual(['c', 'a']);
  });
});

describe('selection — multiple', () => {
  it('flips a press, a mixed one turning on', () => {
    const seen: string[][] = [];
    const m = createSelectionModel<string>({ mode: 'multiple', value: ['a'], mixedValues: ['b'], onChange: (v) => seen.push(v) }, VALUES);
    m.press(0);
    m.press(1);
    expect(seen).toEqual([[], ['a', 'b']]);
  });

  it('runs an edit from its own copy, so changes faster than a re-render all land, and reverts it', () => {
    const seen: string[][] = [];
    const edit = createSelectionModel<string>({ mode: 'multiple', value: ['c'], onChange: () => {}, onInput: (v) => seen.push(v) }, VALUES).edit();
    edit.set(0, true);
    edit.set(1, true);
    edit.set(1, true);
    edit.revert();
    expect(seen).toEqual([['c', 'a'], ['c', 'a', 'b'], ['c']]);
  });

  it('goes on from what a revert put back, so the same change after it reports again', () => {
    const seen: string[][] = [];
    const edit = createSelectionModel<string>({ mode: 'multiple', value: [], onChange: () => {}, onInput: (v) => seen.push(v) }, VALUES).edit();
    edit.set(0, true);
    edit.revert();
    edit.set(0, true);
    expect(seen).toEqual([['a'], [], ['a']]);
    const single: (string | null)[] = [];
    const one = createSelectionModel<string>({ value: 'b', onChange: () => {}, onInput: (v) => single.push(v) }, VALUES).edit();
    one.set(0, true);
    one.revert();
    one.set(0, true);
    expect(single).toEqual(['a', 'b', 'a']);
  });

  it('leaves the arrows to focus, Space and Enter pressing', () => {
    const keys = selectionKeys(createSelectionModel<string>({ mode: 'multiple', value: [], onChange: () => {} }, VALUES), 3, (i) => i !== 2);
    expect(keys.tabStop).toBeUndefined();
    expect(keys.landed).toBeUndefined();
    expect(keys.activate).toBeDefined();
  });
});

describe('createEachSelectionModel', () => {
  it('calls only the items an edit changes, and puts each back on revert', () => {
    const calls: string[] = [];
    const items: OwnSelection[] = VALUES.map((v, i) => ({ selected: i === 1, onChange: () => {}, onInput: (on) => calls.push(`${v}:${on}`) }));
    const m = createEachSelectionModel(items);
    expect(VALUES.map((_, i) => m.stateOf(i))).toEqual(['off', 'on', 'off']);
    const edit = m.edit();
    edit.set(0, true);
    edit.set(1, true);
    edit.set(2, true);
    edit.set(2, false);
    edit.revert();
    expect(calls).toEqual(['a:true', 'c:true', 'c:false', 'a:false']);
  });

  it('puts each item back by its key when an edit goes on in a model whose items moved', () => {
    const calls: string[] = [];
    const own = (name: string, selected: boolean): OwnSelection => ({ selected, onChange: () => {}, onInput: (on) => calls.push(`${name}:${on}`) });
    const edit = createEachSelectionModel([own('a', true), own('b', false)], ['a', 'b']).edit();
    edit.set(0, false);
    edit.set(1, true);
    calls.length = 0;
    // A is gone, so B is first; an item new since the press is left alone.
    const later = createEachSelectionModel([own('b', true), own('n', true)], ['b', 'n']).edit(edit);
    later.revert();
    expect(calls).toEqual(['b:false']);
    calls.length = 0;
    const moved = createEachSelectionModel([own('b', true), own('a', false)], ['b', 'a']).edit(edit);
    moved.revert();
    expect(calls).toEqual(['b:false', 'a:true']);
  });

  it('matches items by index without keys', () => {
    const calls: string[] = [];
    const edit = createEachSelectionModel([{ selected: true, onChange: () => {}, onInput: () => {} }, { selected: false, onChange: () => {} }]).edit();
    edit.set(0, false);
    createEachSelectionModel([{ selected: false, onChange: () => {}, onInput: (on) => calls.push(`0:${on}`) }]).edit(edit).revert();
    expect(calls).toEqual(['0:true']);
  });

  it('leaves alone an index past the list, as an item gone since the edit began is', () => {
    const calls: string[] = [];
    const m = createEachSelectionModel([{ selected: false, onChange: () => {}, onInput: (on) => calls.push(`a:${on}`) }]);
    const edit = m.edit();
    expect(() => edit.set(2, true)).not.toThrow();
    expect(() => edit.apply(new Map([[0, true], [1, true]]))).not.toThrow();
    expect(m.stateOf(1)).toBe('off');
    expect(calls).toEqual(['a:true']);
  });
});

describe('sweepFrom', () => {
  it('turns on what it reaches from an off or mixed press, and off from an on one', () => {
    const seen: string[][] = [];
    const spec = (value: string[]) => ({ mode: 'multiple' as const, value, mixedValues: ['b'], onChange: () => {}, onInput: (v: string[]) => seen.push(v) });
    const fromMixed = sweepFrom(createSelectionModel<string>(spec(['c']), VALUES), 1);
    fromMixed.reach(1);
    fromMixed.reach(0);
    const fromOn = sweepFrom(createSelectionModel<string>(spec(['a', 'c']), VALUES), 0);
    fromOn.reach(0);
    fromOn.reach(2);
    fromOn.revert();
    expect(seen).toEqual([['c', 'b'], ['c', 'b', 'a'], ['c'], [], ['a', 'c']]);
  });
});

describe('soloFrom', () => {
  const FIVE = ['a', 'b', 'c', 'd', 'e'] as const;
  const multiple = (value: string[], seen: string[][], mixedValues: string[] = []) =>
    createSelectionModel<string>({ mode: 'multiple', value, mixedValues, onChange: (v) => seen.push(v) }, FIVE);

  it('turns the item on and every other one off, in one change, leaving an item `enabled` refuses alone', () => {
    const seen: string[][] = [];
    soloFrom(multiple(['a', 'c', 'e'], seen), 1, 5, (i) => i !== 2);
    expect(seen).toEqual([['c', 'b']]);
  });

  it('turns every item back on when the item is already the only one on, counting a mixed one as off', () => {
    const seen: string[][] = [];
    soloFrom(multiple(['b'], seen, ['d']), 1, 5);
    expect(seen).toEqual([['b', 'a', 'c', 'd', 'e']]);
    soloFrom(multiple(['b'], seen, ['d']), 3, 5);
    expect(seen.at(-1)).toEqual(['d']);
  });

  it('reports each owned item that changes', () => {
    const seen: [number, boolean][] = [];
    const items: OwnSelection[] = [true, true, false].map((selected, i) => ({ selected, onChange: (to) => seen.push([i, to]) }));
    soloFrom(createEachSelectionModel(items), 2, 3);
    expect(seen).toEqual([[0, false], [1, false], [2, true]]);
  });

  it('is a press in a single selection', () => {
    const seen: (string | null)[] = [];
    soloFrom(createSelectionModel<string>({ value: 'a', onChange: (v) => seen.push(v) }, FIVE), 3, 5);
    expect(seen).toEqual(['d']);
  });

  it('leaves an item `enabled` refuses alone in a single selection', () => {
    const seen: (string | null)[] = [];
    soloFrom(createSelectionModel<string>({ value: 'a', onChange: (v) => seen.push(v) }, FIVE), 2, 5, (i) => i !== 2);
    expect(seen).toEqual([]);
  });

  it('is what Space or Enter does with Alt held', () => {
    const seen: string[][] = [];
    const keys = selectionKeys(multiple(['a', 'b'], seen), 5);
    keys.activate?.(4, { alt: true });
    keys.activate?.(4);
    expect(seen).toEqual([['e'], ['a', 'b', 'e']]);
  });
});

describe('soloSweepFrom', () => {
  const FIVE = ['a', 'b', 'c', 'd', 'e'] as const;
  const multiple = (value: string[], seen: string[][]) =>
    createSelectionModel<string>({ mode: 'multiple', value, onChange: () => {}, onInput: (v) => seen.push(v) }, FIVE);

  it('turns on what it has reached and every other item off, from the states at the press', () => {
    const seen: string[][] = [];
    const run = soloSweepFrom(multiple(['c', 'd'], seen), 0, 5, (i) => i !== 4);
    run.reach(0);
    run.reach(1);
    run.reach(0);
    expect(seen).toEqual([['a'], ['a', 'b']]);
  });

  it('turns every item back on from the only one on, until it reaches a second', () => {
    const seen: string[][] = [];
    const run = soloSweepFrom(multiple(['b'], seen), 1, 5);
    run.reach(1);
    expect(seen.at(-1)).toEqual(['b', 'a', 'c', 'd', 'e']);
    run.reach(2);
    expect(seen.at(-1)).toEqual(['b', 'c']);
  });

  it('puts back the states at the press', () => {
    const seen: string[][] = [];
    const run = soloSweepFrom(multiple(['c', 'd'], seen), 0, 5);
    run.reach(0);
    run.reach(3);
    run.revert();
    expect(seen.at(-1)).toEqual(['c', 'd']);
  });

  it('leaves alone an item `enabled` refuses after the press', () => {
    const seen: string[][] = [];
    let disabled = -1;
    const run = soloSweepFrom(multiple(['a'], seen), 0, 5, (i) => i !== disabled);
    run.reach(0);
    expect(seen.at(-1)).toEqual(['a', 'b', 'c', 'd', 'e']);
    disabled = 2;
    run.reach(1);
    expect(seen.at(-1)).toEqual(['a', 'b', 'c']);
  });

  it('does not keep an item reached while it was disabled, once it is enabled again', () => {
    const seen: string[][] = [];
    let disabled = -1;
    const run = soloSweepFrom(multiple(['a', 'b'], seen), 0, 5, (i) => i !== disabled);
    run.reach(0);
    disabled = 1;
    run.reach(1);
    disabled = -1;
    run.reach(2);
    expect(seen.at(-1)).toEqual(['a', 'c']);
  });

  it('neither reaches nor changes an item `enabled` refuses in a single selection', () => {
    const seen: (string | null)[] = [];
    const single = () => createSelectionModel<string>({ value: 'a', onChange: () => {}, onInput: (v) => seen.push(v) }, FIVE);
    const run = soloSweepFrom(single(), 1, 5, (i) => i !== 2);
    run.reach(2);
    expect(seen).toEqual([]);
    run.reach(3);
    expect(seen).toEqual(['d']);
    soloSweepFrom(single(), 2, 5, (i) => i !== 2).reach(2);
    expect(seen).toEqual(['d']);
  });
});

describe('selection — each, with a mixed item', () => {
  const each = (states: Array<'on' | 'off' | 'mixed'>, seen: [number, boolean][], preview = false): OwnSelection[] =>
    states.map((state, i) => ({
      selected: state === 'on', mixed: state === 'mixed',
      ...(preview ? { onChange: () => {}, onInput: (to: boolean) => seen.push([i, to]) } : { onChange: (to: boolean) => seen.push([i, to]) }),
    }));

  it('draws it mixed, and a press turns it on', () => {
    const seen: [number, boolean][] = [];
    const model = createEachSelectionModel(each(['mixed', 'on'], seen));
    expect([model.stateOf(0), model.stateOf(1)]).toEqual(['mixed', 'on']);
    model.press(0);
    expect(seen).toEqual([[0, true]]);
  });

  it('reports false where an edit sets it off, as a solo of another does', () => {
    const seen: [number, boolean][] = [];
    soloFrom(createEachSelectionModel(each(['mixed', 'off', 'on'], seen)), 1, 3);
    expect(seen).toEqual([[0, false], [1, true], [2, false]]);
  });

  it('leaves an item that started mixed alone on revert, having no one value to put back', () => {
    const seen: [number, boolean][] = [];
    const edit = createEachSelectionModel(each(['mixed', 'off'], seen, true)).edit();
    edit.set(0, true);
    edit.set(1, true);
    edit.revert();
    expect(seen).toEqual([[0, true], [1, true], [1, false]]);
  });
});

describe('a sweep\'s edit callbacks', () => {
  /** A log of every callback a multiple selection hears, previewing with `onInput` or not. */
  const multipleLog = (value: string[], mixedValues: string[], preview: boolean) => {
    const log: string[] = [];
    const model = createSelectionModel<string>({
      mode: 'multiple', value, mixedValues,
      onChange: (v) => log.push(`change ${v.join('')}`),
      ...(preview ? { onInput: (v: string[]) => log.push(`input ${v.join('')}`) } : {}),
      onCancel: () => log.push('cancel'),
    }, VALUES);
    return { log, model };
  };

  it('drafts each step for a caller with no onInput, and reports the release once through onChange', () => {
    const { log, model } = multipleLog(['c'], [], false);
    const run = sweepFrom(model, 0);
    run.reach(0);
    run.reach(1);
    expect(log).toEqual([]);
    expect([0, 1, 2].map((i) => run.drafted(i))).toEqual(['on', 'on', undefined]);
    run.commit();
    expect(log).toEqual(['change cab']);
    expect(run.drafted(0)).toBeUndefined();
  });

  it('previews each step through onInput, draws no draft, and commits once', () => {
    const { log, model } = multipleLog([], [], true);
    const run = sweepFrom(model, 0);
    run.reach(0);
    run.reach(1);
    expect(run.drafted(0)).toBeUndefined();
    run.commit();
    run.commit();
    expect(log).toEqual(['input a', 'input ab', 'change ab']);
  });

  it('puts the start back through onInput on cancel, then onCancel', () => {
    const { log, model } = multipleLog(['c'], [], true);
    const run = sweepFrom(model, 0);
    run.reach(0);
    run.cancel();
    expect(log).toEqual(['input ca', 'input c', 'cancel']);
  });

  it('cancels a sweep that began over a mixed item with onCancel alone, previewed or not, so the caller restores it', () => {
    // Italic (b) is mixed: a sweep sets it on, and Escape leaves it to the caller to draw mixed again.
    for (const preview of [false, true]) {
      const { log, model } = multipleLog(['a'], ['b'], preview);
      const run = sweepFrom(model, 1);
      run.reach(1);
      run.cancel();
      expect(log).toEqual(preview ? ['input ab', 'cancel'] : ['cancel']);
      expect(log.some((l) => l.startsWith('change'))).toBe(false);
    }
  });

  it('reports a release where the sweep began as a cancel, and a sweep that changed nothing not at all', () => {
    const { log, model } = multipleLog([], [], true);
    const run = sweepFrom(model, 0);
    run.reach(0);
    run.revert();
    run.commit();
    expect(log).toEqual(['input a', 'input ', 'input ', 'cancel']);
    const still = multipleLog(['a'], [], true);
    const none = sweepFrom(still.model, 1);
    none.reach(0);
    none.commit();
    none.cancel();
    expect(still.log).toEqual([]);
  });

  it('reports a press and a solo through onChange alone, previewing nothing', () => {
    const { log, model } = multipleLog(['a'], [], true);
    soloFrom(model, 1, 3);
    selectionKeys(model, 3).activate?.(2);
    expect(log).toEqual(['change b', 'change ac']);
  });

  it('commits each item a sweep changed, and backs out the others, through their own callbacks', () => {
    const log: string[] = [];
    const items: OwnSelection[] = (['off', 'mixed', 'on'] as const).map((state, i) => ({
      selected: state === 'on', mixed: state === 'mixed',
      onChange: (on) => log.push(`${i} change ${on}`),
      onInput: (on) => log.push(`${i} input ${on}`),
      onCancel: () => log.push(`${i} cancel`),
    }));
    const commit = createEachSelectionModel(items).edit();
    commit.set(0, true);
    commit.set(2, false);
    commit.set(2, true);
    commit.commit();
    expect(log).toEqual(['0 input true', '2 input false', '2 input true', '2 input true', '2 cancel', '0 change true']);
    log.length = 0;
    const cancel = createEachSelectionModel(items).edit();
    cancel.set(0, true);
    cancel.set(1, true);
    cancel.cancel();
    // The mixed item has no one state to go back to, so it hears its cancel alone.
    expect(log).toEqual(['0 input true', '1 input true', '0 input false', '0 cancel', '1 cancel']);
  });

  it('drafts an item with no onInput, dropping a mixed one\'s draft on revert so it draws mixed again', () => {
    const seen: string[] = [];
    const items: OwnSelection[] = [
      { selected: false, mixed: true, onChange: (on) => seen.push(`0 ${on}`), onCancel: () => seen.push('0 cancel') },
      { selected: false, onChange: (on) => seen.push(`1 ${on}`) },
    ];
    const edit = createEachSelectionModel(items).edit();
    edit.set(0, true);
    edit.set(1, true);
    expect([edit.drafted(0), edit.drafted(1)]).toEqual(['on', 'on']);
    edit.revert();
    expect([edit.drafted(0), edit.drafted(1)]).toEqual([undefined, 'off']);
    edit.commit();
    expect(seen).toEqual([]);
  });
});

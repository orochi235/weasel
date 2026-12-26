import { describe, expect, it } from 'vitest';
import { createSetSelectionOp } from './select';
import { asNodeId } from '../scene/types';
import { createHistory } from './createHistory';
import { makeScene, POSE } from 'core/scene/testing/makeScene';
import { defaultCommitAdapter } from '../../interactions/actions/defaultCommitAdapter';

describe('createSetSelectionOp', () => {
  function makeAdapter() {
    const calls: string[][] = [];
    return {
      setSelection: (ids: string[]) => calls.push([...ids]),
      calls,
    };
  }

  it('apply sets the new selection', () => {
    const adapter = makeAdapter();
    createSetSelectionOp({ from: [asNodeId('a')], to: [asNodeId('b'), asNodeId('c')] }).apply(adapter as any);
    expect(adapter.calls).toEqual([['b', 'c']]);
  });

  it('invert swaps from and to', () => {
    const adapter = makeAdapter();
    createSetSelectionOp({ from: [asNodeId('a')], to: [asNodeId('b'), asNodeId('c')] }).invert().apply(adapter as any);
    expect(adapter.calls).toEqual([['a']]);
  });
});

describe('createSetSelectionOp: the live selection decides the no-op', () => {
  /** A selection that keeps what `keep` lets through of each write. */
  function held(initial: string[], keep: (ids: string[]) => string[] = (ids) => ids) {
    let ids = initial;
    return { setSelection: (next: string[]) => { ids = keep(next); }, getSelection: () => ids };
  }

  it('reports a change when a stale `from` equals `to` but the selection differs', () => {
    const op = createSetSelectionOp({ from: ['a'], to: ['a'] });
    expect(op.apply(held(['b']))).toBeUndefined();
  });

  it('reports a no-op when the adapter keeps only what it already held', () => {
    const outermost = (ids: string[]) => ids.filter((id) => id !== 'child');
    const op = createSetSelectionOp({ from: ['g'], to: ['g', 'child'] });
    expect(op.apply(held(['g'], outermost))).toBe(false);
    expect(op.invert().args).toMatchObject({ to: ['g'] });
  });

  it('reports a no-op when the selection is already `to`', () => {
    const op = createSetSelectionOp({ from: ['b'], to: ['a'] });
    expect(op.apply({ setSelection: () => {}, getSelection: () => ['a'] })).toBe(false);
  });

  it('falls back to `from` without a getSelection', () => {
    expect(createSetSelectionOp({ from: ['a'], to: ['a'] }).apply({ setSelection: () => {} })).toBe(false);
  });
});

describe('createSetSelectionOp over a scene', () => {
  it('records no undo step for a request the scene filters back to the selection it holds', () => {
    const s = makeScene();
    const g = s.add({ kind: 'group', layer: 'structures', pose: POSE, data: { label: 'g' } });
    const c = s.add({ kind: 'mark', layer: 'structures', pose: POSE, data: { label: 'c' }, parent: g });
    s.setSelection([g]);
    const history = createHistory(defaultCommitAdapter(s as never));
    history.apply(createSetSelectionOp({ from: [g], to: [g, c] }));
    expect(s.getSelection()).toEqual([g]);
    expect(history.canUndo()).toBe(false);
  });
});

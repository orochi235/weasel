import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createHistory } from '@weasel-js/history';
import { createAddGuideOp, createRemoveGuideOp, createReplaceGuideOp } from './ops';
import { useGuides } from './useGuides';

function setup() {
  const { result } = renderHook(() => useGuides());
  return { store: result.current, history: createHistory(null) };
}

describe('guide ops that change nothing', () => {
  const g = { id: 'g', axis: 'x' as const, offset: 5, span: { min: 0, max: 10 } };

  it('adding a guide equal to the one held is no undo step', () => {
    const { store, history } = setup();
    act(() => { store.addGuide(g); });
    act(() => { history.apply(createAddGuideOp(store, { ...g, span: { ...g.span } })); });
    expect(history.canUndo()).toBe(false);
  });

  it('a move onto the guide already held is no undo step', () => {
    const { store, history } = setup();
    act(() => { store.addGuide(g); });
    act(() => { history.apply(createReplaceGuideOp(store, { ...g, offset: 1 }, { ...g })); });
    expect(history.canUndo()).toBe(false);
  });

  it('a move that changes only the span is an undo step', () => {
    const { store, history } = setup();
    act(() => { store.addGuide(g); });
    act(() => { history.apply(createReplaceGuideOp(store, g, { ...g, span: { min: 0, max: 20 } })); });
    expect(history.canUndo()).toBe(true);
  });
});

describe('an add op inverted before it is applied', () => {
  it('puts back the guide the store holds rather than removing it', () => {
    const { store, history } = setup();
    const held = { id: 'g1', axis: 'x' as const, offset: 10 };
    act(() => { store.addGuide(held); });
    const add = createAddGuideOp(store, { ...held, offset: 20 });
    act(() => { history.apply(add.invert()); });
    expect(store.getGuides()).toEqual([held]);
  });
});

describe('a remove op undone and redone', () => {
  it('removes the guide again when its inverse is inverted after the undo', () => {
    const { store } = setup();
    const g = { id: 'g1', axis: 'x' as const, offset: 10 };
    act(() => { store.addGuide(g); });
    const remove = createRemoveGuideOp(store, g);
    act(() => { remove.apply(null); });
    act(() => { remove.invert().apply(null); });
    act(() => { remove.invert().invert().apply(null); });
    expect(store.getGuides()).toEqual([]);
  });
});

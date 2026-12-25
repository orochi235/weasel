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

describe('a move onto another id', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id, i) => ({ id, axis: 'x' as const, offset: i }));

  it('puts the new guide where the old one stood, and undoes to the list as it was', () => {
    const { store, history } = setup();
    act(() => { for (const g of [a!, b!, c!]) store.addGuide(g); });
    const d = { ...a!, id: 'd' };
    act(() => { history.apply(createReplaceGuideOp(store, a!, d)); });
    expect(store.getGuides()).toEqual([d, b, c]);
    act(() => { history.undo(); });
    expect(store.getGuides()).toEqual([a, b, c]);
    act(() => { history.redo(); });
    expect(store.getGuides()).toEqual([d, b, c]);
  });

  it('replaces the guide that holds the new id where it stands', () => {
    const { store, history } = setup();
    act(() => { for (const g of [a!, b!, c!]) store.addGuide(g); });
    const moved = { ...a!, id: 'c', offset: 9 };
    act(() => { history.apply(createReplaceGuideOp(store, a!, moved)); });
    expect(store.getGuides()).toEqual([b, moved]);
    act(() => { history.undo(); });
    expect(store.getGuides()).toEqual([a, b, c]);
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

describe('an inverse inverted again before it is applied', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id, i) => ({ id, axis: 'x' as const, offset: i }));

  it('is the add it undoes, which puts the guide back at its index', () => {
    const { store } = setup();
    act(() => { store.addGuide(b!); store.addGuide(c!); });
    const add = createAddGuideOp(store, a!, 0);
    act(() => { add.apply(null); });
    const redo = add.invert().invert();
    act(() => { add.invert().apply(null); });
    expect(store.getGuides()).toEqual([b, c]);
    act(() => { redo.apply(null); });
    expect(store.getGuides()).toEqual([a, b, c]);
  });

  it('is the move between two ids it undoes, which puts the guide where `from` stood', () => {
    const { store } = setup();
    act(() => { for (const g of [a!, b!, c!]) store.addGuide(g); });
    const d = { ...a!, id: 'd' };
    const move = createReplaceGuideOp(store, a!, d);
    act(() => { move.apply(null); });
    const redo = move.invert().invert();
    act(() => { move.invert().apply(null); });
    expect(store.getGuides()).toEqual([a, b, c]);
    act(() => { redo.apply(null); });
    expect(store.getGuides()).toEqual([d, b, c]);
  });
});

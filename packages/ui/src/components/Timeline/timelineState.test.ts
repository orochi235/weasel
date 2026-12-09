import { describe, expect, it, vi } from 'vitest';
import type { Track } from '@weasel-js/animator';
import { act, renderHook } from '@testing-library/react';
import { useKeyAndSegment, useTimeWindow } from './timelineState';

describe('useTimeWindow', () => {
  it('pulls a zoomed window back inside a duration that shrinks under it', () => {
    const { result, rerender } = renderHook(({ duration }) => useTimeWindow(undefined, duration), { initialProps: { duration: 10000 } });
    act(() => result.current.setWindow!({ from: 8000, to: 9000 }));
    rerender({ duration: 4000 });
    expect(result.current.win).toEqual({ from: 3000, to: 4000 });
    rerender({ duration: 500 });
    expect(result.current.win).toEqual({ from: 0, to: 500 });
  });
});

describe('useKeyAndSegment against tracks changed from outside', () => {
  const sampled = (label: string, ts: number[]): Track => ({ kind: 'sampled', label, keys: ts.map((t) => ({ t, value: t })) }) as Track;
  const start = [sampled('x', [0, 100, 200]), sampled('y', [0, 50])];

  it('drops a held key selection, reporting null, once a key is inserted before it from outside', () => {
    const onSelectionChange = vi.fn();
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks, onSelectionChange), { initialProps: { tracks: start } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 2 }));
    rerender({ tracks: [sampled('x', [0, 50, 100, 200]), start[1]] });
    expect(result.current.selection).toBeNull();
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
  });

  it('drops a held key selection once its track is replaced by another from outside', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: start } });
    act(() => result.current.selectKey({ trackPath: [1], keyIndex: 1 }));
    rerender({ tracks: [start[1]] });
    rerender({ tracks: [start[0], sampled('z', [0, 50])] });
    expect(result.current.selection).toBeNull();
  });

  it('takes a key selection given again after it went null and its track was edited from outside', () => {
    const onSelectionChange = vi.fn();
    const sel = { trackPath: [0], keyIndex: 1 };
    const { result, rerender } = renderHook(
      ({ given, tracks }) => useKeyAndSegment(given, tracks, onSelectionChange),
      { initialProps: { given: sel as typeof sel | null, tracks: start } },
    );
    rerender({ given: null, tracks: start });
    const edited = [sampled('x', [0, 50, 100, 200]), start[1]];
    rerender({ given: null, tracks: edited });
    rerender({ given: sel, tracks: edited });
    expect(result.current.selection).toEqual(sel);
    expect(onSelectionChange).not.toHaveBeenCalled();
  });

  it('keeps it across the timeline\'s own edits and a copy of the same tracks', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: start } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 2 }));
    const edited = [sampled('x', [0, 100, 300]), start[1]];
    act(() => result.current.send(edited));
    rerender({ tracks: edited });
    rerender({ tracks: edited.slice() });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 2 });
  });

  it('keeps a key the timeline moved while the consumer applies the edit a render late, or not at all', () => {
    const onSelectionChange = vi.fn();
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks, onSelectionChange), { initialProps: { tracks: start } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    const edited = [sampled('x', [0, 150, 200]), start[1]];
    act(() => { result.current.send(edited); result.current.selectKey({ trackPath: [0], keyIndex: 1 }, edited); });
    rerender({ tracks: start });
    rerender({ tracks: start.slice() });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 1 });
    rerender({ tracks: edited });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 1 });
    expect(onSelectionChange).not.toHaveBeenLastCalledWith(null);
    rerender({ tracks: [sampled('x', [0, 50, 150, 200]), start[1]] });
    expect(result.current.selection).toBeNull();
  });

  it('drops a segment selection by the same rule, and keeps it across the timeline\'s own edits', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: start } });
    act(() => result.current.selectSegment({ trackPath: [1], keyIndex: 1 }));
    const own = [start[0], { ...start[1] } as Track];
    act(() => result.current.send(own));
    rerender({ tracks: own });
    expect(result.current.segmentSelection).toEqual({ trackPath: [1], keyIndex: 1 });
    rerender({ tracks: [start[1], start[0]] });
    expect(result.current.segmentSelection).toBeNull();
  });

  it('drops a key the timeline moved once the consumer, having applied the move, gives the tracks from before it back', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: start } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    const edited = [sampled('x', [0, 200, 300]), start[1]];
    act(() => { result.current.send(edited); result.current.selectKey({ trackPath: [0], keyIndex: 2 }, edited); });
    rerender({ tracks: edited });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 2 });
    rerender({ tracks: start });
    expect(result.current.selection).toBeNull();
  });

  it('keeps the key as it read before a move the consumer has not applied, and the moved key once it has', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: start } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    const edited = [sampled('x', [0, 200, 300]), start[1]];
    act(() => { result.current.send(edited); result.current.selectKey({ trackPath: [0], keyIndex: 2 }, edited); });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 1 });
    rerender({ tracks: start.slice() });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 1 });
    rerender({ tracks: edited });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 2 });
  });

  it('keeps a given key selection dropped by an outside edit dropped once that edit is undone, until another is given', () => {
    const sel = { trackPath: [0], keyIndex: 1 };
    const { result, rerender } = renderHook(
      ({ given, tracks }) => useKeyAndSegment(given, tracks),
      { initialProps: { given: sel, tracks: start } },
    );
    rerender({ given: sel, tracks: [sampled('x', [0, 50, 100, 200]), start[1]] });
    expect(result.current.selection).toBeNull();
    rerender({ given: sel, tracks: start });
    expect(result.current.selection).toBeNull();
    rerender({ given: { trackPath: [0], keyIndex: 2 }, tracks: start });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 2 });
  });

  it('shows a segment taken under a given key selection the consumer does not clear as the only selection', () => {
    const sel = { trackPath: [0], keyIndex: 2 };
    const { result } = renderHook(({ given, tracks }) => useKeyAndSegment(given, tracks), { initialProps: { given: sel, tracks: start } });
    act(() => result.current.selectSegment({ trackPath: [0], keyIndex: 1 }));
    expect(result.current.segmentSelection).toEqual({ trackPath: [0], keyIndex: 1 });
    expect(result.current.selection).toBeNull();
    act(() => result.current.selectKey(sel));
    expect(result.current.segmentSelection).toBeNull();
    expect(result.current.selection).toEqual(sel);
  });

  it('drops a key selection once its track is replaced by one animating another target at the same times', () => {
    const on = (target: object, targetName?: string): Track[] =>
      [{ kind: 'sampled', keys: [{ t: 0, value: 0 }, { t: 100, value: 1 }], target, targetName } as Track];
    const [opacity, scale] = [{}, {}];
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: on(opacity) } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    rerender({ tracks: on(opacity) });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 1 });
    rerender({ tracks: on(scale) });
    expect(result.current.selection).toBeNull();

    const named = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: on(opacity, 'opacity') } });
    act(() => named.result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    named.rerender({ tracks: on(opacity, 'scale') });
    expect(named.result.current.selection).toBeNull();
  });
});

describe('useKeyAndSegment over keys sharing a time', () => {
  const tied = (values: unknown[]): Track[] => [{ kind: 'sampled', label: 'x', keys: values.map((value) => ({ t: 100, value })) } as Track];

  it('drops the selection once the keys at its time are reordered from outside', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: tied(['a', 'b']) } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    rerender({ tracks: tied(['b', 'a']) });
    expect(result.current.selection).toBeNull();
  });

  it('keeps it across tracks rebuilt with equal values', () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: tied([{ x: 1 }, { x: 2 }]) } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    rerender({ tracks: tied([{ x: 1 }, { x: 2 }]) });
    expect(result.current.selection).toEqual({ trackPath: [0], keyIndex: 1 });
  });

  it('tells apart reordered values that cannot be written out', () => {
    const [p, q] = [{ self: null as unknown }, { self: null as unknown }];
    p.self = p;
    q.self = q;
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: tied([p, q]) } });
    act(() => result.current.selectKey({ trackPath: [0], keyIndex: 1 }));
    rerender({ tracks: tied([q, p]) });
    expect(result.current.selection).toBeNull();
  });
});

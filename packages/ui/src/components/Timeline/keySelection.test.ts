import { describe, expect, it, vi } from 'vitest';
import type { SampledTrack, Track } from '@weasel-js/animator';
import { act, renderHook } from '@testing-library/react';
import type { KeySelection } from './keys';
import { useKeyAndSegment } from './keySelection';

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

describe('useKeyAndSegment telling a key from another at its place', () => {
  const lane = (keys: object[], more: object = {}): Track => ({ kind: 'sampled', keys, onTick: () => {}, ...more }) as Track;
  const event = (...events: object[]): Track => ({ kind: 'event', events }) as unknown as Track;
  const copy = (track: Track): Track => (track.kind === 'event'
    ? event(...track.events.map((e) => ({ ...e }))) : { ...track, keys: (track as SampledTrack<unknown>).keys.map((k) => ({ ...k })) } as Track);
  /** What is left selected of `sel` once `from` becomes `to`. */
  const after = (from: Track[], to: Track[], sel: KeySelection) => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: from } });
    act(() => result.current.selectKey(sel));
    rerender({ tracks: to });
    return result.current.selection;
  };

  it('drops it once two lanes alike but for their values or callbacks are swapped, copied or not', () => {
    const [a, b] = [lane([{ t: 0, value: 0 }, { t: 500, value: 1 }]), lane([{ t: 0, value: 5 }, { t: 500, value: 6 }])];
    const sel = { trackPath: [0], keyIndex: 1 };
    expect(after([a, b], [b, a], sel)).toBeNull();
    expect(after([a, b], [copy(b), copy(a)], sel)).toBeNull();
    expect(after([a, b], [copy(a), copy(b)], sel)).toEqual(sel);
  });

  it('drops it once events or keys at one time are swapped, and not for callbacks rebuilt in place', () => {
    const [p, q] = [{ t: 500, fire: () => {} }, { t: 500, fire: () => {} }];
    const sel = { trackPath: [0], keyIndex: 0 };
    expect(after([event(p, q)], [event(q, p)], sel)).toBeNull();
    expect(after([event(p, q)], [copy(event(q, p))], sel)).toBeNull();
    expect(after([event(p, q)], [event({ t: 500, fire: () => {} }, { t: 500, fire: () => {} })], sel)).toEqual(sel);
    expect(after([lane([{ t: 100, value: 1 }, { t: 100, value: '1' }])], [lane([{ t: 100, value: '1' }, { t: 100, value: 1 }])], sel)).toBeNull();
  });
});

describe('useKeyAndSegment through an edit of the timeline\'s', () => {
  const track = (...ts: number[]): Track => ({ kind: 'sampled', label: 'x', keys: ts.map((t) => ({ t, value: t })) }) as Track;
  const at = (keyIndex: number): KeySelection => ({ trackPath: [0], keyIndex });
  const start = [track(0, 100, 200)];
  const hook = () => {
    const { result, rerender } = renderHook(({ tracks }) => useKeyAndSegment(undefined, tracks), { initialProps: { tracks: start } });
    return { now: () => result.current, show: (tracks: Track[]) => rerender({ tracks }), act: (f: () => void) => act(f) };
  };

  it('goes back to the key pressed when the owner that took its previews declines the move', () => {
    const h = hook();
    h.act(() => h.now().selectKey(at(0)));
    for (const [moved, index] of [[track(50, 100, 200), 0], [track(100, 150, 200), 1]] as const) {
      h.act(() => h.now().send([moved], at(index)));
      h.show([moved]);
      expect(h.now().inspected).toEqual(at(index));
    }
    const moved = [track(100, 200, 250)];
    h.act(() => { h.now().send(moved, at(2)); h.now().selectKey(at(2), moved); });
    h.show(start);
    expect(h.now().selection).toEqual(at(0));
  });

  it('drops a key an outside edit moves, though the tracks then read as an edit shown before', () => {
    const h = hook();
    const inserted = [track(0, 50, 100, 200)];
    h.act(() => { h.now().send(inserted, at(1)); h.now().selectKey(at(1), inserted); });
    h.show(inserted);
    expect(h.now().selection).toEqual(at(1));
    const outside = [track(-10, 0, 50, 100, 200)];
    h.show(outside);
    h.act(() => h.now().selectKey(at(3)));
    h.show([track(0, 50, 100, 200)]);
    expect(h.now().selection).toBeNull();
  });

  it('keeps a given key given up by a fold or a segment given up, reporting it once', () => {
    for (const giveUp of ['fold', 'segment'] as const) {
      const report = vi.fn();
      const { result, rerender } = renderHook(({ given, tracks }) => useKeyAndSegment(given, tracks, report), { initialProps: { given: at(1), tracks: start } });
      act(() => (giveUp === 'fold' ? result.current.selectKey(null) : result.current.selectSegment(at(2))));
      act(() => result.current.dropSegment());
      rerender({ given: at(1), tracks: [track(0, 5, 100, 200)] });
      expect(result.current.selection).toBeNull();
      expect(report.mock.calls).toEqual([[null]]);
      rerender({ given: at(2), tracks: start });
      expect(result.current.selection).toEqual(at(2));
    }
  });
});

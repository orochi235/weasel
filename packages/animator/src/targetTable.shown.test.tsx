import { describe, expect, expectTypeOf, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { linear } from '@weasel-js/geom';
import { createTargetTable, type TargetTable, type TargetTableOptions } from './targetTable';
import { useAnimator } from './useAnimator';

function setup() {
  const cbs: ((t: number) => void)[] = [];
  let now = 0;
  const { result } = renderHook(() => useAnimator({
    now: () => now,
    requestFrame: (cb) => { cbs.push(cb); return cbs.length; },
    cancelFrame: () => {},
  }));
  const frame = (t: number): void => act(() => { now = t; for (const cb of cbs.splice(0)) cb(t); });
  return { animator: result.current, frame };
}

describe('a target table asked for `shown` as a Float32Array', () => {
  it('keeps `shown` in one, and `committed` in a Float64Array', () => {
    const t = createTargetTable({ axes: 2, shown: Float32Array });
    const row = t.add([1.5, 0.1]);
    expect(t.shown).toBeInstanceOf(Float32Array);
    expect(t.committed).toBeInstanceOf(Float64Array);
    expect(Array.from(t.shown.subarray(row * 2, row * 2 + 2))).toEqual([1.5, Math.fround(0.1)]);
    expect(t.committed[1]).toBe(0.1);
    t.set(row, [2.5, 3.5]);
    expect(Array.from(t.shown.subarray(0, 2))).toEqual([2.5, 3.5]);
  });

  it('is a Float64Array where nothing is asked for', () => {
    const t = createTargetTable({ axes: 1 });
    expect(t.shown).toBeInstanceOf(Float64Array);
  });

  it('fills it from the pass as rows move, and from a row read by itself', () => {
    const { animator, frame } = setup();
    const t = createTargetTable({ axes: 1, shown: Float32Array });
    const a = t.add([0]);
    const b = t.add([10]);
    act(() => {
      animator.tween({ target: t.target(a), to: [100], ms: 100, easing: linear });
      animator.hold({ target: t.target(b), value: [30], weight: 0.5 });
    });
    // A row is read by itself until the frame after it starts moving.
    expect(t.shown[a]).toBe(0);
    expect(t.shown[b]).toBe(20);
    frame(0);
    frame(50);
    expect(t.shown[a]).toBeCloseTo(50, 4);
    expect(t.shown[b]).toBe(20);
    frame(100);
    frame(116);
    expect(t.shown[a]).toBe(100);
  });

  it('is still one once the table grows, with what it showed', () => {
    const t = createTargetTable({ axes: 1, capacity: 2, shown: Float32Array });
    for (let i = 0; i < 9; i++) t.add([i + 0.5]);
    expect(t.shown).toBeInstanceOf(Float32Array);
    expect(Array.from(t.shown.subarray(0, 9))).toEqual([0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5]);
  });
});

describe('a Float32 table row moved by several animations at once', () => {
  const big = 16_777_216;

  it('shows their sum rounded once, as the target reads it', () => {
    const { animator, frame } = setup();
    const t = createTargetTable({ axes: 1, shown: Float32Array });
    const row = t.add([big]);
    const target = t.target(row);
    act(() => {
      animator.tween({ target, from: [big + 2], to: [big], ms: 100, easing: linear });
      animator.tween({ target, from: [big + 2], to: [big], ms: 100, easing: linear });
    });
    frame(0);
    frame(50);
    expect(target.read()).toEqual([big + 2]);
    expect(t.shown[row]).toBe(big + 2);
  });

  it('shows them over a hold, rounded once', () => {
    const { animator, frame } = setup();
    const t = createTargetTable({ axes: 1, shown: Float32Array });
    const row = t.add([big]);
    const target = t.target(row);
    act(() => {
      animator.hold({ target, value: [big], weight: 0.5 });
      animator.tween({ target, from: [big + 2], to: [big], ms: 100, easing: linear });
      animator.tween({ target, from: [big + 2], to: [big], ms: 100, easing: linear });
    });
    frame(0);
    frame(50);
    expect(t.shown[row]).toBe(Math.fround(target.read()[0]!));
  });
});

describe("a target table's type", () => {
  it('names the array `shown` really is', () => {
    expectTypeOf(createTargetTable({ axes: 2 })).toEqualTypeOf<TargetTable<Float64Array>>();
    expectTypeOf(createTargetTable({ axes: 2, shown: Float32Array }).shown).toExtend<Float32Array>();
    // @ts-expect-error -- a Float32Array table needs the constructor that makes one.
    createTargetTable<Float32Array>({ axes: 2 });
    // @ts-expect-error -- as an options value, too.
    const options: TargetTableOptions<Float32Array> = { axes: 2 };
    void options;
    const kept: TargetTableOptions<Float32Array> = { axes: 2, shown: Float32Array };
    expect(createTargetTable(kept).shown).toBeInstanceOf(Float32Array);
  });
});

describe('a Float32 table row read between frames', () => {
  it('rounds once, as the target reads it, through `shown` and through readInto', () => {
    const { animator } = setup();
    const t = createTargetTable({ axes: 1, shown: Float32Array });
    const row = t.add([1]);
    const target = t.target(row);
    act(() => { animator.tween({ target, to: [100000001], ms: 1000, easing: linear }); });
    expect(target.read()).toEqual([1]);
    expect(t.shown[row]).toBe(1);
    const out = new Float32Array(1);
    target.readInto(out);
    expect(out[0]).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { framesSweep, rangeSweep, stepsOf, sweepUntil, valuesSweep, type Sweep } from './sweep';

const all = <V>(s: { walk(): Iterable<V> }): V[] => [...s.walk()];

describe('rangeSweep', () => {
  it('walks the digits, both ends included', () => {
    expect(all(rangeSweep({ from: 0, to: 9, step: 1 }))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('keeps a float step free of drift, and stops at or before the end', () => {
    expect(all(rangeSweep({ from: 0, to: 0.35, step: 0.1 }))).toEqual([0, 0.1, 0.2, 0.3]);
  });

  it('walks downward when the end is below the start', () => {
    expect(all(rangeSweep({ from: 3, to: 0, step: 1 }))).toEqual([3, 2, 1, 0]);
  });

  it('snaps `at` to a step', () => {
    const s = rangeSweep({ from: 0, to: 10, step: 5 });
    expect([s.at(0), s.at(0.2), s.at(0.3), s.at(1), s.at(2)]).toEqual([0, 0, 5, 10, 10]);
  });

  it('spaces `count` samples evenly and reads `at` continuously', () => {
    const s = rangeSweep({ from: 0, to: 1, count: 5 });
    expect(all(s)).toEqual([0, 0.25, 0.5, 0.75, 1]);
    expect(s.at(0.1)).toBe(0.1);
    expect(all(rangeSweep({ from: 7, to: 9, count: 1 }))).toEqual([7]);
  });

  it('refuses a step or a count that walks nowhere', () => {
    expect(() => rangeSweep({ from: 0, to: 1, step: 0 })).toThrow(RangeError);
    expect(() => rangeSweep({ from: 0, to: 1, count: 0 })).toThrow(RangeError);
    expect(() => rangeSweep({ from: 0, to: Infinity, count: 3 })).toThrow(RangeError);
  });

  it('refuses a start that is not a finite number, or an end that is not a number', () => {
    expect(() => rangeSweep({ from: NaN, to: 1, step: 1 })).toThrow(RangeError);
    expect(() => rangeSweep({ from: -Infinity, to: 1, step: 1 })).toThrow(RangeError);
    expect(() => rangeSweep({ from: 0, to: NaN, step: 1 })).toThrow(RangeError);
    expect(() => rangeSweep({ from: NaN, to: 1, count: 2 })).toThrow(RangeError);
  });

  it('walks an endless range as far as it is asked', () => {
    expect(stepsOf(rangeSweep({ from: 0, to: Infinity, step: 2 }), 3)).toEqual({ steps: [0, 2, 4], capped: true });
  });

  it('refuses a cap that is not a whole number of steps, which never matched the count and walked an endless sweep forever', () => {
    const endless = rangeSweep({ from: 0, to: Infinity, step: 1 });
    for (const cap of [2.5, -1, NaN]) expect(() => stepsOf(endless, cap)).toThrow(RangeError);
    expect(stepsOf(endless, 0)).toEqual({ steps: [], capped: true });
  });
});

describe('valuesSweep', () => {
  it('names each step\'s identity by the key it is given, and none without one', () => {
    const list = [{ id: 'a', name: 'Rect' }, { id: 'b', name: 'Rect' }];
    const s = valuesSweep(list, (v) => v.name, (v) => v.id);
    expect(list.map((v) => s.key?.(v))).toEqual(['a', 'b']);
    expect(valuesSweep(list).key).toBeUndefined();
    expect(sweepUntil(s, (_, i) => i > 0).key?.(list[1]!)).toBe('b');
  });

  it('walks the list and snaps `at` to the nearest', () => {
    const s = valuesSweep(['sm', 'md', 'lg']);
    expect(all(s)).toEqual(['sm', 'md', 'lg']);
    expect([s.at(0), s.at(0.3), s.at(0.8)]).toEqual(['sm', 'md', 'lg']);
    expect(s.label('md')).toBe('md');
  });
});

describe('a step landing on the end', () => {
  it('reaches a decimal end past a nonzero start, either way', () => {
    const up = rangeSweep({ from: 10, to: 10.1, step: 0.1 });
    expect(all(up)).toEqual([10, 10.1]);
    expect(up.at(1)).toBe(10.1);
    const down = rangeSweep({ from: 10.1, to: 10, step: 0.1 });
    expect(all(down)).toEqual([10.1, 10]);
    expect(down.at(1)).toBe(10);
  });

  it('shows the last frame of a run once, and `at(1)` is that frame', () => {
    const s = framesSweep({ duration: 16.1, loop: 3 }, { every: 16.1, passes: 'all' });
    const steps = all(s);
    expect(steps).toHaveLength(4);
    expect(steps.at(-1)).toBe(s.at(1));
  });
});

describe('framesSweep', () => {
  it('stops a looping pass short of its end, which is the next pass’s start', () => {
    expect(all(framesSweep({ duration: 400, loop: true }, { every: 100 }))).toEqual([0, 100, 200, 300]);
  });

  it('shows the last frame of a run that ends, even off the beat', () => {
    expect(all(framesSweep({ duration: 400 }, { every: 100 }))).toEqual([0, 100, 200, 300, 400]);
    expect(all(framesSweep({ duration: 250 }, { every: 100 }))).toEqual([0, 100, 200, 250]);
  });

  it('walks every pass of a counted loop on `passes: all`', () => {
    expect(all(framesSweep({ duration: 200, loop: 2 }, { every: 100, passes: 'all' }))).toEqual([0, 100, 200, 300, 400]);
    expect(all(framesSweep({ duration: 200, loop: 2 }, { every: 100 }))).toEqual([0, 100]);
  });

  it('walks no frames past the end of an endless loop of no length', () => {
    expect(stepsOf(framesSweep({ duration: 0, loop: true }, { every: 10, passes: 'all' }))).toEqual({ steps: [], capped: false });
    expect(stepsOf(framesSweep({ duration: 0, loop: 3 }, { every: 10, passes: 'all' }))).toEqual({ steps: [0], capped: false });
    expect(() => framesSweep({ duration: NaN }, { every: 10 })).toThrow(RangeError);
    expect(() => framesSweep({ duration: -100 }, { every: 10 })).toThrow(RangeError);
    // A NaN count of passes walked forever.
    expect(() => framesSweep({ duration: 100, loop: NaN }, { every: 10 })).toThrow(RangeError);
  });

  it('counts passes as a clock does: a loop below 1 is one whole pass', () => {
    const one = [0, 25, 50, 75, 100];
    for (const loop of [0, 0.5, -3]) {
      expect(all(framesSweep({ duration: 100, loop }, { every: 25 }))).toEqual(one);
      expect(all(framesSweep({ duration: 100, loop }, { every: 25, passes: 'all' }))).toEqual(one);
    }
  });

  it('puts a frame on a pass’s line where a clock draws it', () => {
    const s = framesSweep({ duration: 0.1, loop: 4 }, { every: 0.1, passes: 'all' });
    expect(all(s)).toEqual([0, 0.1, 0.2, 3 * 0.1, 0.4]);
    expect(s.label(3 * 0.1)).toBe('0.3 ms');
    expect(all(framesSweep({ duration: 0.3, loop: 2 }, { every: 0.1, passes: 'all' }))).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]);
  });

  it('walks from a late time without walking up to it', () => {
    // Walked up to, this would never get there.
    expect(stepsOf(framesSweep({}, { every: 1, from: 1e15 - 0.5 }), 3).steps).toEqual([1e15, 1e15 + 1, 1e15 + 2]);
    expect(() => framesSweep({}, { every: 1, from: NaN })).toThrow(RangeError);
  });

  it('labels a frame with the time it shows, origin included', () => {
    const s = framesSweep({ duration: 100, origin: 1000 }, { every: 50 });
    expect(s.label(50)).toBe('1050 ms');
  });

  it('reads `at` continuously over the span walked', () => {
    expect(framesSweep({ duration: 400 }, { every: 100 }).at(0.125)).toBe(50);
  });

  it('never ends without a duration, so a cap or `sweepUntil` ends it', () => {
    expect(stepsOf(framesSweep({}, { every: 10 }), 4).capped).toBe(true);
    expect(all(sweepUntil(framesSweep({}, { every: 10 }), (t) => t >= 30))).toEqual([0, 10, 20]);
  });
});

describe('sweepUntil', () => {
  it("calls a class sweep's methods on the sweep itself", () => {
    class Doubled implements Sweep<number> {
      #values = [1, 2, 3];
      #unit = 'x';
      at(u: number): number { return this.#values[Math.round(u * 2)]! * 2; }
      walk(): Iterable<number> { return this.#values.map((v) => v * 2); }
      label(value: number): string { return `${value}${this.#unit}`; }
      key(value: number): string { return `k${value}${this.#unit}`; }
    }
    const s = sweepUntil(new Doubled(), (v) => v > 4);
    expect(all(s)).toEqual([2, 4]);
    expect(s.at(1)).toBe(6);
    expect(s.label(2)).toBe('2x');
    expect(s.key?.(2)).toBe('k2x');
  });

  it('stops before the first step it accepts, and passes the index', () => {
    const seen: number[] = [];
    const s = sweepUntil(rangeSweep({ from: 0, to: 9, step: 1 }), (v, i) => {
      seen.push(i);
      return v * v > 10;
    });
    expect(all(s)).toEqual([0, 1, 2, 3]);
    expect(seen).toEqual([0, 1, 2, 3, 4]);
  });
});

import { describe, expect, it } from 'vitest';
import { attract, clampOrdered, crossEnd, evenMap, sliderAt, sliderKey, stepStops, usableStops, type SliderKeyShape } from './slider';
import { spanMap } from './span';

describe('slider stops', () => {
  it('keeps the stops inside the range, deduped and ascending, with the first label given', () => {
    expect(usableStops([5, { value: 2, label: 'b' }, 20, { value: 5, label: 'e' }, 2], 0, 10)).toEqual([
      { value: 2, label: 'b' }, { value: 5, label: 'e' },
    ]);
    expect(usableStops(undefined, 0, 10)).toEqual([]);
  });

  it('drops a NaN stop, which no thumb can rest on', () => {
    expect(usableStops([4, NaN, 2], 0, 10)).toEqual([{ value: 2 }, { value: 4 }]);
  });

  it('attracts to the nearest stop within a track fraction', () => {
    const f = (v: number) => v / 100;
    expect(attract(48, [50, 60], 0.03, f)).toBe(50);
    expect(attract(40, [50, 60], 0.03, f)).toBe(40);
  });

  it("attracts in the value's own units with no track map", () => {
    expect(attract(103, [0, 100, 200], 6)).toBe(100);
    expect(attract(150, [0, 100, 200], 6)).toBe(150);
    expect(attract(98, [95, 100], 6)).toBe(100);
    expect(attract(150, [], 6)).toBe(150);
  });

  it('steps by whole stops, saturating at the ends', () => {
    const stops = [0, 10, 20, 30];
    expect(stepStops(stops, 10, 1, 1)).toBe(20);
    expect(stepStops(stops, 15, 1, 1)).toBe(20);
    expect(stepStops(stops, 10, -1, 5)).toBe(0);
    expect(stepStops(stops, 30, 1, 1)).toBe(30);
  });

  it('leaves a value past the outermost stop where it is rather than stepping back', () => {
    expect(stepStops([0, 10, 20], 25, 1, 1)).toBe(25);
    expect(stepStops([0, 10, 20], -5, -1, 1)).toBe(-5);
  });

  it('keeps an ordered thumb a step inside its neighbors', () => {
    const thumbs = [{ value: 10 }, { value: 50 }, { value: 60 }];
    expect(clampOrdered(70, thumbs, 1, 0, 100, 1)).toBe(59);
    expect(clampOrdered(5, thumbs, 1, 0, 100, 1)).toBe(11);
  });

  it('crosses an endless end in one press', () => {
    expect(crossEnd(9, 2, 1, [0, 10], [-5, 15])).toBe(10);
    expect(crossEnd(10, 1, 1, [0, 10], [-5, 15])).toBe(15);
    expect(crossEnd(15, -1, 1, [0, 10], [-5, 15])).toBe(10);
    expect(crossEnd(5, 1, 1, [0, 10], [-5, 15])).toBeNull();
  });
});

describe('sliderKey', () => {
  const shape = (over: Partial<SliderKeyShape> = {}): SliderKeyShape => ({
    thumbs: [{ value: 50 }], index: 0, min: 0, max: 100, step: 1, ...over,
  });

  it("keeps an ordered thumb on a stop when the next one is its neighbor's", () => {
    const stops = [0, 10, 20];
    expect(sliderKey('ArrowRight', false, shape({ thumbs: [{ value: 0 }, { value: 10 }], stops, ordered: true }))).toBe(0);
    expect(sliderKey('PageUp', false, shape({ thumbs: [{ value: 0 }, { value: 20 }], stops, ordered: true }))).toBe(10);
    expect(sliderKey('ArrowLeft', false, shape({ thumbs: [{ value: 10 }, { value: 20 }], index: 1, stops, ordered: true }))).toBe(20);
  });

  it('counts only the stops inside the bounds, and stays put with none ahead', () => {
    const stops = [0, 4, 8];
    expect(sliderKey('ArrowRight', false, shape({ thumbs: [{ value: 4 }], stops, bounds: () => [0, 6] }))).toBe(4);
    expect(sliderKey('ArrowLeft', false, shape({ thumbs: [{ value: 4 }], stops, bounds: () => [0, 6] }))).toBe(0);
    expect(sliderKey('ArrowRight', false, shape({ thumbs: [{ value: 4 }], stops, bounds: () => [5, 6] }))).toBe(5);
  });

  it('never moves an ordered thumb backward on a forward key', () => {
    const thumbs = [{ value: 45 }, { value: 60 }];
    expect(sliderKey('ArrowRight', false, shape({ thumbs, stops: [40, 70], ordered: true }))).toBe(45);
    expect(sliderKey('ArrowLeft', false, shape({ thumbs, index: 1, stops: [40, 70], ordered: true }))).toBe(60);
  });

  it('steps by one, ten with Shift or a Page key, and goes to the ends with Home and End', () => {
    expect(sliderKey('ArrowRight', false, shape())).toBe(51);
    expect(sliderKey('ArrowDown', true, shape())).toBe(40);
    expect(sliderKey('PageUp', false, shape())).toBe(60);
    expect(sliderKey('Home', false, shape())).toBe(0);
    expect(sliderKey('End', false, shape({ bounds: () => [20, 80] }))).toBe(80);
    expect(sliderKey('a', false, shape())).toBeNull();
  });

  it('mirrors the horizontal arrows right to left', () => {
    expect(sliderKey('ArrowRight', false, shape({ dir: 'rtl' }))).toBe(49);
  });

  it('moves by whole stops when there are any', () => {
    expect(sliderKey('ArrowRight', false, shape({ stops: [0, 25, 50, 75, 100] }))).toBe(75);
  });

  it('hands the arrows to keyStep', () => {
    expect(sliderKey('ArrowUp', true, shape({ keyStep: steps => 50 * 2 ** (steps / 10) }))).toBe(100);
  });

  it('reads bounds only for a key it answers to', () => {
    let reads = 0;
    sliderKey('a', false, shape({ bounds: () => { reads++; return [0, 100]; } }));
    expect(reads).toBe(0);
  });

  it('keeps an ordered thumb inside its neighbors', () => {
    expect(sliderKey('PageUp', false, shape({ thumbs: [{ value: 50 }, { value: 55 }], ordered: true }))).toBe(54);
  });
});

describe('evenMap', () => {
  const map = evenMap([0, 10, 100, 1000]);

  it('gives each gap between stops the same length of track', () => {
    expect(map.toFraction(10)).toBeCloseTo(1 / 3, 12);
    expect(map.toFraction(100)).toBeCloseTo(2 / 3, 12);
    expect(map.toFraction(55)).toBeCloseTo(0.5, 12);
    expect(map.toValue(0.5)).toBeCloseTo(55, 9);
  });

  it('holds a value or a place past either end at that end', () => {
    expect(map.toFraction(-5)).toBe(0);
    expect(map.toFraction(5000)).toBe(1);
    expect(map.toValue(-1)).toBe(0);
    expect(map.toValue(2)).toBe(1000);
  });
});

describe('sliderAt', () => {
  const track = { min: 0, max: 100, ...spanMap({ from: 0, to: 100 }) };

  it("reads the track's value at the place, held inside min to max", () => {
    expect(sliderAt(0.25, track)).toBe(25);
    expect(sliderAt(-0.5, track)).toBe(0);
    expect(sliderAt(1.5, track)).toBe(100);
  });

  it('lands on the step grid, which starts at the origin', () => {
    expect(sliderAt(0.26, { ...track, step: 10 })).toBe(30);
    expect(sliderAt(0.26, { ...track, step: 10, origin: 3 })).toBe(23);
  });

  it('starts the step grid at a finite end where min is infinite', () => {
    const map = spanMap({ from: -100, to: 100 });
    expect(sliderAt(0.62, { ...map, min: -Infinity, max: 95, step: 10 })).toBe(25);
    expect(sliderAt(0.62, { ...map, min: -Infinity, max: Infinity, step: 10 })).toBe(20);
  });

  it('pulls onto a stop within reach, and passes it by when free', () => {
    const stops = [40, 80];
    expect(sliderAt(0.42, { ...track, stops, pull: 0.03 })).toBe(40);
    expect(sliderAt(0.5, { ...track, stops, pull: 0.03 })).toBe(50);
    expect(sliderAt(0.42, { ...track, stops, pull: 0.03, free: true })).toBe(42);
    expect(sliderAt(0.42, { ...track, stops })).toBe(42);
    // Exactly on a stop as well.
    expect(sliderAt(0.25, { ...track, step: 10, stops: [25], pull: 0.03, free: true })).toBe(30);
  });

  it('takes a stop under the pointer that rounding to the step would carry away from', () => {
    expect(sliderAt(0.49, { ...track, step: 20, stops: [49], pull: 0.02 })).toBe(49);
    expect(sliderAt(0.475, { ...track, step: 20, stops: [49], pull: 0.02 })).toBe(49);
    expect(sliderAt(0.44, { ...track, step: 20, stops: [49], pull: 0.02 })).toBe(40);
  });

  it('pulls a pointer past an end onto no stop near that end it is not within reach of', () => {
    expect(sliderAt(-0.5, { ...track, stops: [5], pull: 0.1 })).toBe(0);
    expect(sliderAt(-0.02, { ...track, stops: [5], pull: 0.1 })).toBe(5);
  });

  it('picks only a stop under strict, however far, free or not', () => {
    expect(sliderAt(0.1, { ...track, stops: [40, 80], strict: true, free: true })).toBe(40);
  });

  it('picks no stop outside min to max, strict or magnetic', () => {
    const narrow = { ...track, min: 2, max: 10 };
    expect(sliderAt(0.02, { ...narrow, stops: [0, 10], strict: true })).toBe(10);
    expect(sliderAt(0.02, { ...narrow, step: 1, stops: [-5, 50], strict: true })).toBe(2);
    expect(sliderAt(0.025, { ...narrow, stops: [0], pull: 0.03 })).toBe(2.5);
  });

  it('keeps a strict pick with no stops on the step grid and inside the range', () => {
    expect(sliderAt(1.5, { ...track, step: 10, strict: true })).toBe(100);
    expect(sliderAt(0.43, { ...track, step: 10, strict: true, stops: [] })).toBe(40);
  });

  it('reads a window onto a longer range, past its edges', () => {
    const windowed = { min: 0, max: Infinity, ...spanMap({ from: 200, to: 300 }) };
    expect(sliderAt(0.5, windowed)).toBe(250);
    expect(sliderAt(1.5, windowed)).toBe(350);
    expect(sliderAt(-3, windowed)).toBe(0);
    expect(sliderAt(0.52, { ...windowed, stops: [100, 251], pull: 0.02 })).toBe(251);
  });
});

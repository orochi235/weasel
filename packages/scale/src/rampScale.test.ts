import { describe, expect, it } from 'vitest';
import { linearScale } from './linear';
import { logScale } from './log';
import { rampScale } from './rampScale';
import type { ContinuousScaleFactory } from './types';
import { powScale } from './warp';

const place = (t: number) => t;

describe('rampScale', () => {
  it('maps a value through its scale and onto the ramp', () => {
    const s = rampScale({ domain: [1, 100], scale: logScale, sample: place });
    expect(s.map(10)).toBeCloseTo(0.5);
    expect(s.position(100)).toBeCloseTo(1);
  });

  it('answers whatever the ramp holds', () => {
    const s = rampScale({ domain: [0, 10], sample: (t) => (t < 0.5 ? 'low' : 'high') });
    expect([s.map(2), s.map(7)]).toEqual(['low', 'high']);
  });

  it('holds the ends past the domain', () => {
    const s = rampScale({ domain: [0, 10], sample: place });
    expect([s.map(-5), s.map(50)]).toEqual([0, 1]);
    expect([s.position(-Infinity), s.position(Infinity)]).toEqual([0, 1]);
  });

  it('reads a reversed domain', () => {
    const s = rampScale({ domain: [10, 0], sample: place });
    expect(s.map(10)).toBe(0);
    expect([s.map(50), s.map(-5)]).toEqual([0, 1]);
  });

  it('places 0 and below at the smaller end of a log domain', () => {
    const up = rampScale({ domain: [1, 100], scale: logScale, sample: place });
    expect([up.position(0), up.map(0), up.map(-3)]).toEqual([0, 0, 0]);
    const down = rampScale({ domain: [100, 1], scale: logScale, sample: place });
    expect([down.position(0), down.map(0), down.map(-3)]).toEqual([1, 1, 1]);
  });

  it('puts every value at the middle of the ramp for a domain of one value', () => {
    for (const scale of [linearScale, logScale]) {
      const s = rampScale({ domain: [5, 5], scale, sample: place });
      expect([s.map(5), s.map(0), s.position(9), s.position(Number.NaN)]).toEqual([0.5, 0.5, 0.5, 0.5]);
      expect(s.ticks()).toEqual([5]);
    }
  });

  it('gives NaN no place, and the start of the ramp', () => {
    const s = rampScale({ domain: [0, 10], sample: place });
    expect(s.position(Number.NaN)).toBeNaN();
    expect(s.map(Number.NaN)).toBe(0);
  });

  it('never hands the ramp NaN or a place outside 0..1', () => {
    const wild: ContinuousScaleFactory = (opts) => ({ ...linearScale(opts), position: (v) => v * 7 - 3 });
    const scales = [linearScale, logScale, wild, (o: Parameters<ContinuousScaleFactory>[0]) => powScale({ ...o, exponent: 0.5 })];
    const places: number[] = [];
    for (const scale of scales) for (const domain of [[1, 100], [100, 1], [3, 3]] as const) {
      const s = rampScale({ domain, scale, sample: (t) => places.push(t) });
      for (const v of [Number.NaN, -Infinity, -2, 0, 1, 3, 99.999, 100, 1e308, Infinity]) s.map(v);
    }
    expect(places.filter((t) => !(t >= 0 && t <= 1))).toEqual([]);
  });

  it('labels any count of ticks apart, at the precision they need', () => {
    const s = rampScale({ domain: [0, 1], sample: place });
    expect(s.ticks(20).map(s.tickFormat(20)).slice(0, 4)).toEqual(['0', '0.05', '0.1', '0.15']);
    expect(s.tickFormat()(0.2)).toBe(s.format(0.2));
  });

  it('labels every count with the format of a scale that has only that', () => {
    const percent: ContinuousScaleFactory = (o) => ({ ...linearScale(o), format: (v) => `${v * 100}%`, tickFormat: undefined });
    expect(rampScale({ domain: [0, 1], scale: percent, sample: place }).tickFormat(20)(0.5)).toBe('50%');
  });

  it("ticks and labels as its scale does, over the scale's own domain", () => {
    const log = rampScale({ domain: [1, 1000], scale: logScale, sample: place });
    expect(log.ticks()).toEqual(logScale({ domain: [1, 1000], range: [0, 1] }).ticks());
    expect(log.format(0.5)).toBe('0.5');
    const nice = rampScale({ domain: [0.3, 9.7], scale: (o) => linearScale({ ...o, nice: 5 }), sample: place });
    expect(nice.domain).toEqual([0, 10]);
    expect(nice.position(10)).toBe(1);
  });
});

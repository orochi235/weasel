import { describe, expect, it } from 'vitest';
import type { GradStop } from './paint';
import { colorSampler } from './ramp';
import { rampBreaks, rampSamples } from './rampSamples';

describe('rampSamples', () => {
  const step = (at: number) => (t: number): string => (t < at ? 'low' : 'high');

  it('reads a break from both sides where an even sample falls a rounding error away from it', () => {
    for (const at of [0.25 - 1e-16, 0.25 + 1e-16, 0.25 + 3e-13]) {
      const samples = rampSamples(step(at), 4, [at]);
      expect(samples).toHaveLength(5);
      expect(samples[1]).toMatchObject({ before: 'low', after: 'high' });
      expect(samples[0]).toEqual({ t: 0, before: 'low', after: 'low' });
    }
  });

  it('takes any kind of value, over part of the ramp, reading nothing outside it', () => {
    const read: number[] = [];
    const samples = rampSamples((t) => { read.push(t); return [t]; }, 2, [0.1, 0.2, 0.3, 0.6, 0.9], [0.2, 0.6]);
    expect(samples.map(({ t }) => t)).toEqual([0.2, 0.3, 0.4, 0.6]);
    expect(Math.min(...read)).toBe(0.2);
    expect(Math.max(...read)).toBe(0.6);
  });
});

describe('rampBreaks', () => {
  it('is each stop\'s place, and where the easing into one jumps or turns', () => {
    const stops: GradStop[] = [{ offset: 0.2, color: '#000' }, { offset: 0.6, color: '#fff', ease: { steps: 4 } }, { offset: 1, color: '#000' }];
    [0.2, 0.3, 0.4, 0.5, 0.6, 1].forEach((want, i) => expect(rampBreaks(stops)[i]).toBeCloseTo(want, 12));
    expect(rampBreaks([])).toEqual([]);
    expect(rampBreaks(['#000', 'var(--a)', '#fff'])).toEqual([0, 0.5, 1]);
  });

  it('holds places enough to follow a gentle easing across a narrow span', () => {
    const stops: GradStop[] = [{ offset: 0.5, color: '#000000' }, { offset: 0.51, color: '#ffffff', ease: 'ease-in-out' }];
    const at = colorSampler({ stops });
    const samples = rampSamples((t) => at(t)[0], 24, rampBreaks(stops));
    for (let t = 0.5; t < 0.51; t += 0.0003) {
      const i = samples.findIndex((sample) => sample.t > t);
      const [a, b] = [samples[i - 1]!, samples[i]!];
      expect(Math.abs(a.after + ((b.before - a.after) * (t - a.t)) / (b.t - a.t) - at(t)[0])).toBeLessThan(0.03);
    }
  });
});

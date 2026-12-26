import { describe, expect, it } from 'vitest';
import { lerpPathData } from './smilPathData';
import { pathDataAxes } from '../binder/smilGeometry';

describe('lerpPathData', () => {
  it('interpolates paths whose commands match, whatever separators each uses', () => {
    expect(lerpPathData('M0,0 L10,10', 'M0 0 L20 20', 0.25)).toBe('M0,0 L12.5,12.5');
  });

  it('keeps adjacent compact coordinates apart', () => {
    expect(lerpPathData('M1.0.2L3.0.4', 'M3.0.4L5.0.6', 0.5)).toBe('M2 0.3L4 0.5');
    expect(lerpPathData('M0-1L2-3', 'M2-3L4-5', 0.5)).toBe('M1 -2L3 -4');
  });

  it('reads compact arc flags as one digit each', () => {
    expect(lerpPathData('M0 0A10 10 0 0120 0', 'M0 0A10 10 0 0 1 30 0', 0.5)).toBe('M0 0A10 10 0 0 1 25 0');
  });

  it('interpolates paths that spell the same commands differently, a repeat implicit in one', () => {
    expect(lerpPathData('M0 0 L10 0 10 10', 'M0 0 L20 0 L20 10', 0.5)).toBe('M0 0 L15 0 15 10');
    expect(lerpPathData('M0 0 10 0', 'M0 0 L20 0', 0.5)).toBe('M0 0 15 0');
  });

  it('writes an arc flag partway between 0 and 1 as 1, never a fraction', () => {
    expect(lerpPathData('M0 0 A10 10 0 0 0 20 0', 'M0 0 A10 10 0 1 0 20 0', 0.5)).toBe('M0 0 A10 10 0 1 0 20 0');
    expect(lerpPathData('M0 0 A10 10 0 1 0 20 0', 'M0 0 A10 10 0 0 0 20 0', 1)).toBe('M0 0 A10 10 0 0 0 20 0');
  });

  it('keeps a tiny coordinate a viewBox would magnify, dropping only float noise', () => {
    expect(lerpPathData('M0 0L0.0000002 0', 'M0 0L0.0000004 0', 0.5)).toBe('M0 0L3e-7 0');
    expect(lerpPathData('M0 0L0.1 0', 'M0 0L0.2 0', 0.5)).toBe('M0 0L0.15 0');
  });

  it('steps at halfway between different commands', () => {
    expect(lerpPathData('M0 0L1 1', 'M0 0Q1 1', 0.4)).toBe('M0 0L1 1');
    expect(lerpPathData('M0 0L1 1', 'M0 0Q1 1', 0.6)).toBe('M0 0Q1 1');
  });
});

describe('pathDataAxes', () => {
  it('writes compact coordinates back apart', () => {
    const axes = pathDataAxes('M1.0.2L3.0.4');
    expect(axes.from(axes.to('M3.0.4L5.0.6'))).toBe('M3 0.4L5 0.6');
  });

  it('moves samples of keys whose commands differ from the template on the numeric axes, keeping none', () => {
    const axes = pathDataAxes('M0 0L10 0', ['M0 0C0 10 10 10 10 0', 'M0 0C0 20 10 20 10 0']);
    for (let i = 0; i < 50; i++) {
      const sample = lerpPathData('M0 0C0 10 10 10 10 0', 'M0 0C0 20 10 20 10 0', i / 50);
      const a = axes.to(sample);
      expect(a[a.length - 1]).toBe(1);
      expect(axes.from(a)).toBe(sample);
    }
    expect(axes.from(axes.to('M0 0L10 0'))).toBe('M0 0L10 0');
  });

  it('writes an arc flag sampled between 0 and 1 as 1', () => {
    const axes = pathDataAxes('M0 0 A10 10 0 0 0 20 0');
    const [a, b] = [axes.to('M0 0 A10 10 0 0 0 20 0'), axes.to('M0 0 A10 10 0 1 0 20 0')];
    expect(axes.from(a.map((v, i) => (v + b[i]) / 2))).toBe('M0 0 A10 10 0 1 0 20 0');
  });
});

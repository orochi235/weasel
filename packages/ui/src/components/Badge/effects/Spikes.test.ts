import { describe, expect, it } from 'vitest';
import { polygonSampler } from '../bases/polygonSampler';
import { OUTLINE_SAMPLES } from '../composeOutline';
import type { BadgeSpikesEffectParams } from './Spikes';
import Spikes from './Spikes';

const square: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];

function reach(s: number, totalCss: number, params: BadgeSpikesEffectParams, phase = 0, boxW = 100, boxH = 20): number {
  const { perimeterAt } = polygonSampler(square, boxW, boxH);
  const { dx, dy } = Spikes.offsetAt!(s, { params, phase, totalCss, perimeterAt });
  return Math.hypot(dx, dy);
}

describe('narrow crawling spikes', () => {
  it('reach an outline sample near every spike at any phase', () => {
    const totalCss = 240;
    const count = 60;
    const step = totalCss / count;
    const spacing = totalCss / OUTLINE_SAMPLES;
    for (const phase of [0, 0.05]) {
      for (let k = 0; k < count; k++) {
        const nearest = Math.round(((k + phase) * step) / spacing) * spacing;
        expect(reach(nearest, totalCss, { count, baseWidth: 0.3 }, phase)).toBeGreaterThan(0);
      }
    }
  });
});

describe('spike widths', () => {
  it('return to the outline midway between dense spikes', () => {
    const totalCss = 48;
    const step = totalCss / 256;
    expect(reach(step / 2, totalCss, { count: 256 }, 0, 20, 4)).toBe(0);
  });

  it('leave the outline flat at a zero base width', () => {
    for (let s = 0; s < 240; s += 0.5) expect(reach(s, 240, { baseWidth: 0 })).toBe(0);
  });
});

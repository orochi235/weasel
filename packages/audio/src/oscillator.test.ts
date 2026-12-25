import { describe, expect, it } from 'vitest';
import { waveShape } from './oscillator';

const triangle = waveShape('triangle');
const SUMMED_FROM = 1 / 128;
const BLEND_FROM = SUMMED_FROM / 2;
const POINTS = 512;

/** The most two triangles at `a` and `b` cycles a sample differ by over a whole cycle. */
function gap(a: number, b: number): number {
  let most = 0;
  for (let i = 0; i < POINTS; i += 1) most = Math.max(most, Math.abs(triangle(i / POINTS, a) - triangle(i / POINTS, b)));
  return most;
}

describe('the triangle shape', () => {
  it('is continuous in dt across both edges of the band where it changes form', () => {
    for (const edge of [BLEND_FROM, SUMMED_FROM]) {
      expect(gap(edge * (1 - 1e-9), edge * (1 + 1e-9))).toBeLessThan(1e-4);
    }
  });

  it('is the plain triangle, peaking at 1, below the band', () => {
    expect(triangle(0.25, BLEND_FROM / 2)).toBe(1);
    expect(triangle(0.75, BLEND_FROM / 2)).toBe(-1);
  });

  it('moves in small steps across the band, with no jump where the harmonics are cut', () => {
    const steps = 64;
    let worst = 0;
    for (let i = 0; i < steps; i += 1) {
      const a = BLEND_FROM / 1.1 * (1.1 * 2.2) ** (i / steps);
      const b = BLEND_FROM / 1.1 * (1.1 * 2.2) ** ((i + 1) / steps);
      worst = Math.max(worst, gap(a, b));
    }
    expect(worst).toBeLessThan(0.002);
  });
});

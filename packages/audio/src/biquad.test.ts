import { describe, expect, it } from 'vitest';
import { biquadCoefficients, biquadResponseDb } from './biquad';

const RATE = 48000;
const at = (type: BiquadFilterType, hz: number, Q = 1, gain = 0, cutoff = 1000): number =>
  biquadResponseDb(biquadCoefficients(type, cutoff, RATE, Q, gain), hz, RATE);

describe('biquadCoefficients', () => {
  it('a lowpass at 0 dB of resonance is level at its cutoff and passes what is below', () => {
    expect(at('lowpass', 1000, 0)).toBeCloseTo(0, 3);
    expect(at('lowpass', 1000, -3.01)).toBeCloseTo(-3.01, 2);
    expect(at('lowpass', 50, 0)).toBeCloseTo(0, 1);
    expect(at('lowpass', 8000, 0)).toBeLessThan(-30);
  });

  it('reads a lowpass Q as dB of resonance at the cutoff', () => {
    expect(at('lowpass', 1000, 12)).toBeCloseTo(12, 0);
  });

  it('a highpass mirrors it', () => {
    expect(at('highpass', 1000, -3.01)).toBeCloseTo(-3.01, 2);
    expect(at('highpass', 12000, 0)).toBeCloseTo(0, 1);
    expect(at('highpass', 100, 0)).toBeLessThan(-30);
  });

  it('a bandpass passes its center and narrows as Q rises', () => {
    expect(at('bandpass', 1000, 1)).toBeCloseTo(0, 3);
    expect(at('bandpass', 2000, 8)).toBeLessThan(at('bandpass', 2000, 1));
  });

  it('a notch removes its center and an allpass removes nothing', () => {
    expect(at('notch', 1000, 4)).toBeLessThan(-60);
    expect(at('allpass', 1000, 4)).toBeCloseTo(0, 6);
    expect(at('allpass', 300, 4)).toBeCloseTo(0, 6);
  });

  it('a peaking filter lifts its center by its gain and leaves the far ends', () => {
    expect(at('peaking', 1000, 1, 6)).toBeCloseTo(6, 3);
    expect(at('peaking', 20, 1, 6)).toBeCloseTo(0, 1);
  });

  it('shelves lift their own side by the gain', () => {
    expect(at('lowshelf', 20, 1, 9)).toBeCloseTo(9, 1);
    expect(at('lowshelf', 20000, 1, 9)).toBeCloseTo(0, 1);
    expect(at('highshelf', 20000, 1, -9)).toBeCloseTo(-9, 1);
    expect(at('highshelf', 20, 1, -9)).toBeCloseTo(0, 1);
  });

  it('runs a node\'s flat gain with its cutoff at 0 Hz or at Nyquist and past it', () => {
    const flat = (type: BiquadFilterType, hz: number, gain = 0) => biquadCoefficients(type, hz, RATE, 1, gain);
    expect(flat('lowpass', 0)).toEqual({ b0: 0, b1: 0, b2: 0, a1: 0, a2: 0 });
    expect(flat('lowpass', RATE / 2).b0).toBe(1);
    expect(flat('highpass', -50).b0).toBe(1);
    expect(flat('highpass', RATE).b0).toBe(0);
    expect(flat('bandpass', 0).b0).toBe(0);
    expect(flat('lowshelf', RATE, 12).b0).toBeCloseTo(10 ** (12 / 20), 9);
    expect(flat('highshelf', 0, 12).b0).toBeCloseTo(10 ** (12 / 20), 9);
    expect(flat('peaking', Number.POSITIVE_INFINITY, 12).b0).toBe(1);
    expect(() => flat('wobble' as BiquadFilterType, 0)).toThrow(RangeError);
  });

  it('puts a notch just under Nyquist exactly where it is asked for', () => {
    const c = biquadCoefficients('notch', 22048, 44100, 30);
    expect(biquadResponseDb(c, 22048, 44100)).toBeLessThan(-100);
    const low = biquadCoefficients('notch', 1e-4, 44100, 30);
    expect(Object.values(low).every(Number.isFinite)).toBe(true);
  });

  it('runs the flat limit a node runs at a plain Q of 0 or below, and the formula for one just above', () => {
    const coeffs = (type: BiquadFilterType, Q: number, gain = 0) => biquadCoefficients(type, 1000, RATE, Q, gain);
    const flat = (b0: number) => ({ b0, b1: 0, b2: 0, a1: 0, a2: 0 });
    expect(coeffs('notch', 0)).toEqual(flat(0));
    expect(coeffs('bandpass', -1)).toEqual(flat(1));
    expect(coeffs('allpass', 0)).toEqual(flat(-1));
    expect(coeffs('peaking', 0, 12).b0).toBeCloseTo(10 ** (12 / 20), 9);
    expect(coeffs('peaking', 0, 12).a1).toBe(0);
    // Just above 0 the formula holds: a notch this wide still passes nothing at its center but much elsewhere.
    const wide = coeffs('notch', 1e-6);
    expect(wide.a2).toBeLessThan(0);
    expect(biquadResponseDb(wide, 1000, RATE)).toBeLessThan(-100);
    // A positive Q too small for the formula takes the limit, and stays finite.
    expect(coeffs('notch', Number.MIN_VALUE)).toEqual(flat(0));
    // Lowpass and highpass read Q as dB: 0 and below are ordinary there.
    expect(coeffs('lowpass', 0).a1).not.toBe(0);
    expect(coeffs('highpass', -6).a1).not.toBe(0);
  });

  it('refuses a NaN frequency, Q or gain', () => {
    expect(() => biquadCoefficients('lowpass', Number.NaN, RATE)).toThrow(RangeError);
    expect(() => biquadCoefficients('lowpass', 1000, RATE, Number.NaN)).toThrow(RangeError);
    expect(() => biquadCoefficients('peaking', 1000, RATE, 1, Number.NaN)).toThrow(RangeError);
  });

  it('stays finite for a cutoff at or past either end', () => {
    for (const hz of [0, -50, RATE / 2, RATE]) {
      const c = biquadCoefficients('lowpass', hz, RATE);
      expect(Object.values(c).every(Number.isFinite)).toBe(true);
    }
  });

  it('answers NaN outside 0 to Nyquist, as a node\'s frequency response does, rather than a mirrored response', () => {
    const c = biquadCoefficients('lowpass', 1000, 32000, 1);
    expect(biquadResponseDb(c, 16000, 32000)).not.toBeNaN();
    expect(biquadResponseDb(c, 20000, 32000)).toBeNaN();
    expect(biquadResponseDb(c, -1, 32000)).toBeNaN();
  });
});

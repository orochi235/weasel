import { describe, expect, it } from 'vitest';
import { noiseSamples } from './synthVoice';

const RATE = 48000;

/** Mean power of the DFT bins from `lo` to `hi` Hz. */
function bandPower(x: Float32Array, lo: number, hi: number): number {
  const binHz = RATE / x.length;
  let sum = 0;
  let bins = 0;
  for (let k = Math.ceil(lo / binHz); k <= hi / binHz; k += 1) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * k) / x.length;
    for (let n = 0; n < x.length; n += 1) {
      re += x[n] * Math.cos(w * n);
      im -= x[n] * Math.sin(w * n);
    }
    sum += re * re + im * im;
    bins += 1;
  }
  return sum / bins;
}

describe('brown noiseSamples', () => {
  it('keeps falling about 6 dB an octave below 150 Hz, down to 20 Hz', () => {
    const x = noiseSamples('brown', RATE * 2);
    // Two octaves at -6 dB each is 12 dB, a power ratio of 16.
    const db = 10 * Math.log10(bandPower(x, 30, 60) / bandPower(x, 120, 240));
    expect(db).toBeGreaterThan(9);
  });
});

describe('noiseSamples loops', () => {
  it('leave white noise flat down to its lowest bins', () => {
    const x = noiseSamples('white', 4800);
    // 10 Hz bins: the lowest twenty against a mid band. A ramp across the loop would pile up at the bottom.
    const low = bandPower(x, 10, 200);
    const mid = bandPower(x, 4000, 8000);
    expect(low / mid).toBeLessThan(2);
  });

  it('settle on a period as short as one sample', () => {
    for (const color of ['pink', 'brown'] as const) {
      for (const length of [1, 2, 7]) expect(noiseSamples(color, length).every(Number.isFinite)).toBe(true);
    }
  });

  it('step across the join no further than they step inside the loop, for pink and brown', () => {
    for (const color of ['pink', 'brown'] as const) {
      for (const length of [4800, 96000]) {
        const x = noiseSamples(color, length);
        let largest = 0;
        for (let i = 1; i < length; i += 1) largest = Math.max(largest, Math.abs(x[i] - x[i - 1]));
        expect(Math.abs(x[0] - x[length - 1]), `${color} ${length}`).toBeLessThanOrEqual(largest + 1e-6);
      }
    }
  });
});

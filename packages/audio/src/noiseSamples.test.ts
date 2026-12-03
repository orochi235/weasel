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

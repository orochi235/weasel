/**
 * Properties of the analyser tap over any spectrum and waveform bytes, any band count, and an `fftSize` changed
 * under the tap: every band and level is finite and in 0..1; a band per bin is the bin; one band is the mean of
 * every bin; bands that split the bins evenly average to the same mean (a metamorphic rule); and the level is the
 * RMS of the float window it reads, clamped to -1..1.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createAnalyserTap } from './analyser';
import { createFakeAudioContext } from './testing/fakeAudioContext';
import { runs, timeoutFor } from './pbt.fixture';

const fft = fc.constantFrom(32, 64, 128, 256, 512, 2048);
const bytes = fc.array(fc.integer({ min: 0, max: 255 }), { minLength: 1, maxLength: 64 });

function tapOver(size: number, pattern: number[]) {
  const ctx = createFakeAudioContext();
  ctx._analyserBytes = (i) => pattern[i % pattern.length];
  const tap = createAnalyserTap(ctx as never, ctx.createGain() as never, { fftSize: size });
  return { tap, ctx };
}

describe('the analyser tap', () => {
  it('reads bands in 0..1 whose evenly split means agree, a band per bin as the bin and one band as the mean', async () => {
    await fc.assert(fc.property(fft, bytes, fc.integer({ min: 1, max: 2048 }), (size, pattern, n) => {
      const { tap } = tapOver(size, pattern);
      const bins = Array.from(tap.frequencies());
      const mean = bins.reduce((a, b) => a + b, 0) / bins.length / 255;
      const b = tap.bands(n);
      expect(b.length).toBe(n);
      expect(Array.from(b).filter((v) => !(Number.isFinite(v) && v >= 0 && v <= 1))).toEqual([]);
      expect(Array.from(tap.bands(bins.length))).toEqual(bins.map((x) => Math.fround(x / 255)));
      expect(tap.bands(1)[0]).toBeCloseTo(mean, 6);
      if (bins.length % n === 0) {
        expect(b.reduce((s, v) => s + v, 0) / n).toBeCloseTo(mean, 5);
      }
    }), runs(300));
  }, timeoutFor(300, 10));

  it('reads a level in 0..1 that is the RMS of its window, after any fftSize change under it', async () => {
    await fc.assert(fc.property(fft, fft, bytes, (size, later, pattern) => {
      const { tap } = tapOver(size, pattern);
      tap.level();
      tap.node.fftSize = later;
      const level = tap.level();
      expect(tap.waveform().length).toBe(later);
      const window = new Float32Array(later);
      tap.node.getFloatTimeDomainData(window);
      const rms = Math.sqrt(window.reduce((s, x) => s + Math.max(-1, Math.min(1, x)) ** 2, 0) / window.length);
      expect(level).toBeCloseTo(rms, 12);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
      expect(tap.bands(4).length).toBe(4);
      expect(tap.frequencies().length).toBe(later / 2);
    }), runs(300));
  });
});

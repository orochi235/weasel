import { describe, expect, it } from 'vitest';
import { resampleBuffer } from './resample';
import { createFakeAudioContext } from './testing/fakeAudioContext';

/** A buffer at `rate` holding `fill(i)` in each of `channels`. */
function bufferOf(ctx: ReturnType<typeof createFakeAudioContext>, rate: number, length: number, fill: (i: number) => number, channels = 1) {
  const b = ctx.createBuffer(channels, length, rate);
  for (let ch = 0; ch < channels; ch += 1) {
    const data = b.getChannelData(ch);
    for (let i = 0; i < length; i += 1) data[i] = fill(i) * (ch + 1);
  }
  return b;
}

const sum = (xs: Float32Array): number => xs.reduce((a, x) => a + x, 0);

describe('resampleBuffer', () => {
  it('hands back a buffer already at the context rate untouched', () => {
    const ctx = createFakeAudioContext();
    const b = bufferOf(ctx, 48000, 10, () => 1);
    expect(resampleBuffer(ctx as never, b as never)).toBe(b);
  });

  it('keeps the channel count, the duration and the sum of an impulse, up and down', () => {
    for (const rate of [44100, 96000]) {
      const ctx = createFakeAudioContext();
      const b = bufferOf(ctx, rate, rate / 10, (i) => (i === 400 ? 1 : 0), 2);
      const out = resampleBuffer(ctx as never, b as never);
      expect(out.sampleRate).toBe(48000);
      expect(out.numberOfChannels).toBe(2);
      expect(out.length).toBe(4800);
      expect(sum(out.getChannelData(0))).toBeCloseTo(1, 3);
      expect(sum(out.getChannelData(1))).toBeCloseTo(2, 3);
    }
  });

  it('keeps a tone under both Nyquist frequencies at its amplitude, scaled by the rate ratio', () => {
    const ctx = createFakeAudioContext();
    const hz = 1000;
    const b = bufferOf(ctx, 44100, 4410, (i) => Math.sin((2 * Math.PI * hz * i) / 44100));
    const out = resampleBuffer(ctx as never, b as never).getChannelData(0);
    const scale = 44100 / 48000;
    for (let n = 200; n < out.length - 200; n += 37) {
      expect(out[n] / scale).toBeCloseTo(Math.sin((2 * Math.PI * hz * n) / 48000), 2);
    }
  });

  it('filters out a tone above the lower Nyquist rather than folding it down', () => {
    const ctx = createFakeAudioContext();
    // 30 kHz fits under 96 kHz's Nyquist but not under 48 kHz's; aliased, it would land at 18 kHz.
    const b = bufferOf(ctx, 96000, 9600, (i) => Math.sin((2 * Math.PI * 30000 * i) / 96000));
    const out = resampleBuffer(ctx as never, b as never).getChannelData(0);
    let peak = 0;
    for (let n = 200; n < out.length - 200; n += 1) peak = Math.max(peak, Math.abs(out[n]));
    expect(peak).toBeLessThan(0.01);
  });
});

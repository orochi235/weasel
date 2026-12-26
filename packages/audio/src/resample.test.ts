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

  it('keeps the sum of a one-frame impulse, up and down', () => {
    for (const rate of [24000, 96000, 44100]) {
      const ctx = createFakeAudioContext();
      const out = resampleBuffer(ctx as never, bufferOf(ctx, rate, 1, () => 1) as never);
      expect(sum(out.getChannelData(0))).toBeCloseTo(1, 5);
    }
  });

  it('keeps the sum of an impulse on the first or the last frame', () => {
    for (const rate of [24000, 96000, 44100]) {
      for (const at of [0, 99]) {
        const ctx = createFakeAudioContext();
        const out = resampleBuffer(ctx as never, bufferOf(ctx, rate, 100, (i) => (i === at ? 1 : 0)) as never);
        expect(sum(out.getChannelData(0))).toBeCloseTo(1, 5);
      }
    }
  });

  it('keeps the sum of a short random buffer', () => {
    let seed = 7;
    const random = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    };
    for (const rate of [24000, 96000, 44100]) {
      const ctx = createFakeAudioContext();
      const b = bufferOf(ctx, rate, 37, random);
      const out = resampleBuffer(ctx as never, b as never);
      expect(sum(out.getChannelData(0))).toBeCloseTo(sum(b.getChannelData(0)), 4);
    }
  });

  it('holds content just above the lower Nyquist out of a downsample, and keeps the top of the band', () => {
    const ctx = createFakeAudioContext();
    ctx.sampleRate = 16000;
    // 8.1 kHz is past 16 kHz's Nyquist; folded, it would land at 7.9 kHz.
    const high = bufferOf(ctx, 48000, 9600, (i) => Math.sin((2 * Math.PI * 8100 * i) / 48000));
    const folded = resampleBuffer(ctx as never, high as never).getChannelData(0);
    let peak = 0;
    for (let n = 300; n < folded.length - 300; n += 1) peak = Math.max(peak, Math.abs(folded[n]));
    expect(peak).toBeLessThan(0.01);
    // 7 kHz, under 90% of Nyquist, comes through at its level, scaled by the rate ratio.
    const kept = resampleBuffer(ctx as never, bufferOf(ctx, 48000, 9600, (i) => Math.sin((2 * Math.PI * 7000 * i) / 48000)) as never)
      .getChannelData(0);
    for (let n = 300; n < kept.length - 300; n += 29) {
      expect(kept[n] / 3).toBeCloseTo(Math.sin((2 * Math.PI * 7000 * n) / 16000), 2);
    }
  });

  it('keeps a tone at 93.75% of the lower Nyquist at its level, inside the flat 95%', () => {
    const ctx = createFakeAudioContext();
    ctx.sampleRate = 16000;
    // 7.5 kHz of 16 kHz's 8 kHz Nyquist: past where the transition used to start (about 91.4%).
    const kept = resampleBuffer(ctx as never, bufferOf(ctx, 48000, 9600, (i) => Math.sin((2 * Math.PI * 7500 * i) / 48000)) as never)
      .getChannelData(0);
    for (let n = 300; n < kept.length - 300; n += 29) {
      expect(kept[n] / 3).toBeCloseTo(Math.sin((2 * Math.PI * 7500 * n) / 16000), 2);
    }
  });

  it('makes no image just above the source Nyquist when it upsamples', () => {
    const ctx = createFakeAudioContext();
    // 21.83 kHz at 44.1 kHz would image at 44.1 - 21.83 = 22.27 kHz, under 48 kHz's Nyquist.
    const b = bufferOf(ctx, 44100, 8820, (i) => Math.sin((2 * Math.PI * 21830 * i) / 44100));
    const out = resampleBuffer(ctx as never, b as never).getChannelData(0);
    // The image's amplitude, by a Hann-windowed correlation over the middle of the buffer.
    const lo = 400;
    const hi = out.length - 400;
    let re = 0;
    let im = 0;
    let norm = 0;
    for (let n = lo; n < hi; n += 1) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (n - lo)) / (hi - lo));
      const p = (2 * Math.PI * 22270 * n) / 48000;
      re += out[n] * w * Math.cos(p);
      im += out[n] * w * Math.sin(p);
      norm += w;
    }
    expect((2 * Math.hypot(re, im)) / norm).toBeLessThan(0.01);
  });
});

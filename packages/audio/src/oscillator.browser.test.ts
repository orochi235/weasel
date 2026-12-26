import { describe, expect, it } from 'vitest';
import { waveShape } from './oscillator';

// How a real OscillatorNode fades a partial as it nears Nyquist, against the fade the worklet's shapes use.

const RATE = 48000;
const FRAMES = 16384;

/** The amplitude of `hz` in `x`, by a Hann-windowed correlation. */
function amplitude(x: ArrayLike<number>, hz: number): number {
  let re = 0;
  let im = 0;
  let norm = 0;
  for (let n = 0; n < x.length; n += 1) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / x.length);
    const p = (2 * Math.PI * hz * n) / RATE;
    re += x[n] * w * Math.cos(p);
    im += x[n] * w * Math.sin(p);
    norm += w;
  }
  return (2 * Math.hypot(re, im)) / norm;
}

/** Partial `k`'s level against the fundamental's, over its ideal sawtooth 1 / k: 1 is untouched, 0 left out. */
const weight = (x: ArrayLike<number>, f: number, k: number): number => (amplitude(x, k * f) / amplitude(x, f)) * k;

async function native(f: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, FRAMES + 2048, RATE);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = f;
  osc.connect(ctx.destination);
  osc.start(0);
  return (await ctx.startRendering()).getChannelData(0).subarray(2048);
}

function ours(f: number): Float64Array {
  const shape = waveShape('sawtooth');
  const dt = f / RATE;
  const out = new Float64Array(FRAMES);
  let phase = 0;
  for (let i = 0; i < FRAMES; i += 1) {
    out[i] = shape(phase, dt);
    phase = (phase + dt) % 1;
  }
  return out;
}

describe('the partial fade near Nyquist against a real OscillatorNode', () => {
  it('fades a sawtooth partial over the same span below Nyquist', async () => {
    const rows: string[] = [];
    let worst = 0;
    for (const x of [0.3, 0.36, 0.4, 0.42, 0.44, 0.46, 0.48]) {
      // The third partial at x cycles a sample; a frequency off the bins, so neither lands on a window null.
      const f = (x / 3) * RATE * 1.0003;
      const n = weight(await native(f), f, 3);
      const o = weight(ours(f), f, 3);
      rows.push(`x=${x} native=${n.toFixed(3)} ours=${o.toFixed(3)}`);
      worst = Math.max(worst, Math.abs(n - o));
    }
    // Measured 2026-12-25: native 1.000, 1.000, 0.719, 0.508, 0.307, 0.114, 0.000, a straight fade from about
    // 0.372 to 0.471; ours is a raised cosine over the same third of an octave, within 0.11 of it.
    expect(worst, rows.join('\n')).toBeLessThan(0.15);
  });
});

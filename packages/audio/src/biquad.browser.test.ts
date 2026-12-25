import { describe, expect, it } from 'vitest';
import { biquadCoefficients, biquadResponseDb } from './biquad';

// The coefficients' limits checked against what a real BiquadFilterNode answers.

const RATE = 44100;

/** The node's linear magnitude and ours at each of `probes` Hz. */
function compare(type: BiquadFilterType, frequency: number, Q: number, gain: number, probes: number[]) {
  const ctx = new OfflineAudioContext(1, 128, RATE);
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = Q;
  node.gain.value = gain;
  const hz = new Float32Array(probes);
  const mag = new Float32Array(probes.length);
  node.getFrequencyResponse(hz, mag, new Float32Array(probes.length));
  const c = biquadCoefficients(type, frequency, RATE, Q, gain);
  return probes.map((p, i) => ({ native: mag[i], ours: 10 ** (biquadResponseDb(c, p, RATE) / 20) }));
}

const PROBES = [20, 500, 1000, 5000, 15000, 21000];

describe('biquadCoefficients against a real BiquadFilterNode', () => {
  it('runs the same flat limit at a plain Q of 0', () => {
    for (const [type, gain] of [['notch', 0], ['bandpass', 0], ['allpass', 0], ['peaking', 6]] as const) {
      for (const { native, ours } of compare(type, 1000, 0, gain, PROBES)) {
        expect(ours, type).toBeCloseTo(native, 4);
      }
    }
  });

  // Not probed at the null itself: the node normalizes a probe frequency in float32, an error of 1e-8 that a null this
  // narrow, this close to Nyquist, turns into a magnitude of 0.01. Beside it, at the old clamped cutoff, it does not.
  it('puts a notch just under Nyquist where the node puts it', () => {
    for (const { native, ours } of compare('notch', 22048, 30, 0, [22000, 22040, 22045.59])) {
      expect(ours).toBeCloseTo(native, 3);
    }
  });

  it('agrees for a positive Q too small for the old floor', () => {
    for (const { native, ours } of compare('bandpass', 1000, 1e-6, 0, PROBES)) {
      expect(ours).toBeCloseTo(native, 3);
    }
  });
});

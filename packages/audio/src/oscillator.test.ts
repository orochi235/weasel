import { describe, expect, it } from 'vitest';
import { waveShape, type WaveShape } from './oscillator';
import { bandPower, powerSpectrum } from './testing/spectrum';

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

const SHAPES: [string, WaveShape][] = [
  ['sine', waveShape('sine')],
  ['square', waveShape('square')],
  ['sawtooth', waveShape('sawtooth')],
  ['triangle', triangle],
  ['harmonic levels', waveShape([1, 0.2, 0.9, 0.4, 0.7, 0.3, 0.5])],
];

/** The most `shape` at `a` and `b` cycles a sample differs by over a whole cycle. */
function shapeGap(shape: WaveShape, a: number, b: number): number {
  let most = 0;
  for (let i = 0; i < POINTS; i += 1) most = Math.max(most, Math.abs(shape(i / POINTS, a) - shape(i / POINTS, b)));
  return most;
}

describe('every harmonic shape', () => {
  it('is continuous in dt where each harmonic fades out, reaches Nyquist, and where its form changes', () => {
    const ks = [2, 3, 4, 5, 6, 7, 9, 15];
    const edges = [
      1 / 512, 1 / 256, 1 / 128, 1 / 64,
      ...ks.map((k) => 0.5 / k), ...ks.map((k) => 0.47 / k), ...ks.map((k) => 0.373 / k),
    ];
    for (const [name, shape] of SHAPES) {
      for (const edge of edges) {
        expect(shapeGap(shape, edge * (1 - 1e-9), edge * (1 + 1e-9)), `${name} at ${edge}`).toBeLessThan(1e-6);
      }
    }
  });

  it('fades a harmonic out over a glide through its cutoff, in small steps', () => {
    // Up through the third harmonic's cutoff, as a 7 to 9 kHz glide at 48 kHz crosses 8 kHz.
    const steps = 200;
    for (const [name, shape] of SHAPES) {
      let worst = 0;
      for (let i = 0; i < steps; i += 1) {
        const a = 7000 / 48000 + ((2000 / 48000) * i) / steps;
        worst = Math.max(worst, shapeGap(shape, a, a + 2000 / 48000 / steps));
      }
      expect(worst, name).toBeLessThan(0.01);
    }
  });

  it('puts nothing at 18 kHz from a 10 kHz sawtooth or square at 48 kHz, where its folded third harmonic would land', () => {
    for (const wave of ['sawtooth', 'square'] as const) {
      const shape = waveShape(wave);
      const dt = 10000 / 48000;
      const x = new Float64Array(16384);
      let phase = 0;
      for (let i = 0; i < x.length; i += 1) {
        x[i] = shape(phase, dt);
        phase = (phase + dt) % 1;
      }
      const s = powerSpectrum(x, 48000);
      expect(bandPower(s, 17800, 18200) / bandPower(s, 9800, 10200), wave).toBeLessThan(1e-7);
    }
  });

  it('keeps a low square and sawtooth at the level they had, flat at 1 / 1.17898', () => {
    expect(waveShape('square')(0.25, 1 / 2048)).toBeCloseTo(1 / 1.17898, 9);
    expect(waveShape('sawtooth')(0.25, 1 / 2048)).toBeCloseTo(0.5 / 1.17898, 9);
  });
});

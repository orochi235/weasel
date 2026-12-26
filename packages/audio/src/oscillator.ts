import { lerp } from './lerp';
import type { Inharmonic, Waveform } from './types';

/** One cycle of a wave: its value at `phase` (0..1) when a sample advances it
 *  by `dt` cycles. `dt` is how a shape knows what would land past Nyquist. */
export type WaveShape = (phase: number, dt: number) => number;

const TAU = 2 * Math.PI;
/** Points a harmonic wave is measured at to find its peak. */
const PEAK_POINTS = 4096;

/** Cycles a sample from which a triangle is summed from its odd harmonics alone.
 *  Below it the plain shape's first folded harmonic is its 65th, 72 dB down. */
const TRIANGLE_SUMMED_FROM = 1 / 128;
/** Cycles a sample below which a triangle is the plain shape alone. Between this and `TRIANGLE_SUMMED_FROM`, an octave,
 *  the two are blended by `dt`: the sum's corners fall short of the plain shape's peak, and a hard switch would step
 *  the wave as a glide crossed it. */
const TRIANGLE_BLEND_FROM = TRIANGLE_SUMMED_FROM / 2;

const plainTriangle = (phase: number): number => (phase < 0.25 ? 4 * phase : phase < 0.75 ? 2 - 4 * phase : 4 * phase - 4);

/** Cycles a sample from which a square or a sawtooth is its band-limited harmonic sum, and below half of which it is
 *  the polyBLEP form, the two blended by `dt` between, as the triangle is. The polyBLEP form's worst folded partial
 *  is 56 dB under the fundamental at 1/512 and 50 dB at 1/256; holding it to the triangle's 72 dB would take the sum
 *  down to about 1/4096, 2048 partials a sample on the audio thread. At 1/256 the sum is 128 partials. */
const STEPPED_SUMMED_FROM = 1 / 256;
const STEPPED_BLEND_FROM = STEPPED_SUMMED_FROM / 2;

/** Where, in cycles a sample (`k * dt`), a partial has faded out. Measured from Chromium's `OscillatorNode`
 *  (oscillator.browser.test.ts): it reads its wave from band-limited tables a third of an octave apart and blends
 *  the two either side of its pitch, so a partial fades over a third of an octave, ending a little under Nyquist. */
const FADE_TO = 0.47;
/** Where a partial starts to fade: a third of an octave below `FADE_TO`. */
const FADE_FROM = FADE_TO / 2 ** (1 / 3);

/** A partial's weight at `x = k * dt`: 1 below `FADE_FROM`, falling along a raised cosine to 0 at `FADE_TO`, so a
 *  glide across the cutoff moves the wave by no step. */
function partialWeight(x: number): number {
  if (x <= FADE_FROM) return 1;
  if (x >= FADE_TO) return 0;
  return 0.5 + 0.5 * Math.cos((Math.PI * (x - FADE_FROM)) / (FADE_TO - FADE_FROM));
}

/**
 * The one band limit every harmonic wave goes through: the sum of `levels[k - 1] * sin(2πk * phase)` over
 * k = 1, 1 + step, 1 + 2 step, … up to `levels.length`, each partial weighted to fall smoothly to 0 as it nears
 * Nyquist and left out past `FADE_TO`. The sines come by recurrence, two trig calls a sample however many partials
 * there are, and only the partials in the fade pay for their weight.
 */
function bandLimitedSum(phase: number, dt: number, levels: ArrayLike<number>, step: 1 | 2): number {
  const theta = TAU * phase;
  const c = 2 * Math.cos(step * theta);
  let prev = step === 1 ? 0 : -Math.sin(theta);
  let cur = Math.sin(theta);
  let v = 0;
  const count = levels.length;
  const flat = Math.min(count, FADE_FROM / dt);
  let k = 1;
  for (; k <= flat; k += step) {
    v += levels[k - 1] * cur;
    const next = c * cur - prev;
    prev = cur;
    cur = next;
  }
  for (; k <= count && k * dt < FADE_TO; k += step) {
    v += levels[k - 1] * partialWeight(k * dt) * cur;
    const next = c * cur - prev;
    prev = cur;
    cur = next;
  }
  return v;
}

/** Partials each built-in sum holds: more than `FADE_TO / STEPPED_BLEND_FROM` (241), the most a sum reads at its lowest `dt`. */
const MOST_PARTIALS = 512;
/** Each built-in wave's partial levels, `level(k)` at index k - 1. */
const partialLevels = (level: (k: number) => number): Float64Array =>
  Float64Array.from({ length: MOST_PARTIALS }, (_, i) => level(i + 1));
const TRIANGLE_LEVELS = partialLevels((k) => (k % 2 === 0 ? 0 : ((k & 3) === 1 ? 1 : -1) / (k * k)));
const SAW_LEVELS = partialLevels((k) => ((k & 1) === 1 ? 1 : -1) / k);
const SQUARE_LEVELS = partialLevels((k) => (k % 2 === 0 ? 0 : 1 / k));

/** A triangle from its odd harmonics below Nyquist. */
const summedTriangle = (phase: number, dt: number): number =>
  (bandLimitedSum(phase, dt, TRIANGLE_LEVELS, 2) * 8) / (Math.PI * Math.PI);

/** The correction that rounds a unit step at `t = 0` over the sample either
 *  side of it, which keeps a square or a sawtooth from aliasing much at low pitches. */
function polyBlep(t: number, dt: number): number {
  const d = Math.min(dt, 0.5);
  if (t < d) {
    const x = t / d;
    return x + x - x * x - 1;
  }
  if (t > 1 - d) {
    const x = (t - 1) / d;
    return x * x + x + x + 1;
  }
  return 0;
}

export const sineShape: WaveShape = (phase) => Math.sin(TAU * phase);

/** The level an `OscillatorNode` plays a square or a sawtooth at. Its table is the Fourier sum
 *  scaled so the overshoot beside each step peaks at 1, which leaves the flat at 1 / 1.17898. */
const STEPPED_LEVEL = 1 / 1.17898;

/** A square or a sawtooth: `blep` below the band, `summed` above it, blended by `dt` across it. */
const stepped = (blep: WaveShape, summed: WaveShape): WaveShape => (phase, dt) => {
  if (dt < STEPPED_BLEND_FROM) return blep(phase, dt);
  if (dt >= STEPPED_SUMMED_FROM) return summed(phase, dt);
  const t = (dt - STEPPED_BLEND_FROM) / (STEPPED_SUMMED_FROM - STEPPED_BLEND_FROM);
  return lerp(blep(phase, dt), summed(phase, dt), t);
};

/** Each starts at zero, rising, as the `OscillatorNode` types do. */
const BUILT_IN: Record<'sine' | 'square' | 'sawtooth' | 'triangle', WaveShape> = {
  sine: sineShape,
  square: stepped(
    (phase, dt) => STEPPED_LEVEL * ((phase < 0.5 ? 1 : -1) + polyBlep(phase, dt) - polyBlep((phase + 0.5) % 1, dt)),
    (phase, dt) => ((STEPPED_LEVEL * 4) / Math.PI) * bandLimitedSum(phase, dt, SQUARE_LEVELS, 2),
  ),
  sawtooth: stepped(
    (phase, dt) => {
      const t = (phase + 0.5) % 1;
      return STEPPED_LEVEL * (2 * t - 1 - polyBlep(t, dt));
    },
    (phase, dt) => ((STEPPED_LEVEL * 2) / Math.PI) * bandLimitedSum(phase, dt, SAW_LEVELS, 1),
  ),
  triangle: (phase, dt) => {
    if (dt < TRIANGLE_BLEND_FROM) return plainTriangle(phase);
    if (dt >= TRIANGLE_SUMMED_FROM) return summedTriangle(phase, dt);
    const t = (dt - TRIANGLE_BLEND_FROM) / (TRIANGLE_SUMMED_FROM - TRIANGLE_BLEND_FROM);
    return lerp(plainTriangle(phase), summedTriangle(phase, dt), t);
  },
};

/** `levels` divided by the largest of them, or as given when every one is 0. */
export function toUnitPeak(levels: readonly number[]): readonly number[] {
  const big = levels.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
  return big > 0 ? levels.map((v) => v / big) : levels;
}

/** Sine harmonics at `levels`, the fundamental first, scaled so the whole wave
 *  peaks at 1 as a `PeriodicWave` is. Harmonics fade out as they near Nyquist, as every harmonic wave's do. */
function harmonicShape(given: readonly number[]): WaveShape {
  // Only the ratios matter; at their own size, levels near either end of the double range overflow 1/peak or the sum.
  const levels = toUnitPeak(given);
  let peak = 0;
  for (let i = 0; i < PEAK_POINTS; i += 1) peak = Math.max(peak, Math.abs(bandLimitedSum(i / PEAK_POINTS, 0, levels, 1)));
  const scale = peak > 0 ? 1 / peak : 0;
  return (phase, dt) => scale * bandLimitedSum(phase, dt, levels, 1);
}

/** The shape of a wave an oscillator plays at one pitch. */
export function waveShape(wave: Exclude<Waveform, Inharmonic>): WaveShape {
  return typeof wave === 'string' ? BUILT_IN[wave] : harmonicShape(wave);
}

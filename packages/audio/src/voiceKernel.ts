/**
 * Synth voices as arithmetic: the samples `playNote` and `playNoise` make,
 * computed with no `AudioContext`. A kernel renders a block at a time, so it
 * can run wherever samples are wanted: an offline render into a buffer, or the
 * inside of an `AudioWorkletProcessor`.
 */
import { biquadCoefficients } from './biquad';
import { envelopeLevel, resolveEnvelope, type Envelope } from './envelope';
import { lerp } from './lerp';
import { checkFinite, checkGain, checkRate, FLOAT32_MAX } from './param';
import { sineShape, waveShape } from './oscillator';
import { NOISE_SECONDS, checkNoise, isInharmonic, noiseSamples, noiseStartSample, resolveNote } from './synthVoice';
import type { NoiseColor, NoiseOptions, NoteOptions, VoiceFilter } from './types';

/** What of a `playNote` call shapes its samples. Routing, position, and timing
 *  belong to whatever plays them. */
export type KernelNote = Pick<
  NoteOptions, 'pitch' | 'wave' | 'envelope' | 'glide' | 'filter' | 'duration' | 'gain' | 'detune'
>;

/** What of a `playNoise` call shapes its samples. */
export type KernelNoise = Pick<
  NoiseOptions, 'noise' | 'envelope' | 'filter' | 'duration' | 'gain' | 'rate' | 'detune'
>;

/** One voice, rendered a block at a time. */
export interface VoiceKernel {
  /** Add the voice's next samples into `out[from..to)`, the whole of `out` by
   *  default. False once the voice has ended, this block's last sample being its
   *  last included; it adds nothing from then on. */
  render(out: Float32Array, from?: number, to?: number): boolean;
  /** Note-off at the next sample: the envelopes release from wherever they
   *  have got to. Does nothing once the gate has closed. */
  release(): void;
  /** What `setRate` and `setDetune` do to a sounding voice. `detune` is cents. */
  retune(rate: number, detune: number): void;
  /** Samples left before the voice ends: `Infinity` while it is held, with no
   *  duration and no `release()`. */
  remaining(): number;
}

/** One raw sample, `t` ms into the voice, with its pitch multiplied by `tune`. */
type Source = (t: number, tune: number) => number;

interface Shaping {
  envelope?: Envelope;
  filter?: VoiceFilter;
  duration?: number;
  gain?: number;
  rate?: number;
  detune?: number;
}

/** The largest float32, where a node's playback rate and detune stop. */
const MOST_DETUNE = 1200 * Math.log2(FLOAT32_MAX);

/** Clamped as a node clamps its `playbackRate` and `detune`, so an overflowing tune plays rather than renders NaN. */
const tuning = (rate: number, detune: number): number => {
  checkRate('voice rate', rate);
  checkFinite('voice detune', detune);
  return Math.min(FLOAT32_MAX, rate * 2 ** (Math.min(Math.max(detune, -MOST_DETUNE), MOST_DETUNE) / 1200));
};

/** A voice filter as a function of one sample, its cutoff following its envelope. */
function filterStage(
  spec: VoiceFilter,
  sampleRate: number,
): (x: number, t: number, gate: number | undefined) => number {
  const { frequency, Q, gain } = spec;
  const type = spec.type ?? 'lowpass';
  const amount = spec.amount ?? 0;
  const env = spec.envelope && amount !== 0 ? resolveEnvelope(spec.envelope) : null;
  const coefficients = biquadCoefficients(type, frequency, sampleRate, Q, gain);
  let cutoff = frequency;
  // Direct form I, the difference equation the Web Audio specification gives the node: its history is plain past
  // inputs and outputs, so a cutoff that moves takes effect at once, with none of the old coefficients carried in.
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x, t, gate) => {
    if (env) {
      const hz = frequency + amount * envelopeLevel(env, t, gate);
      if (hz !== cutoff) {
        cutoff = hz;
        biquadCoefficients(type, hz, sampleRate, Q, gain, coefficients);
      }
    }
    const { b0, b1, b2, a1, a2 } = coefficients;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** What every kernel shares once it has a source: source → optional filter →
 *  envelope, the gate, and the end at the close of the release. */
function createKernel(patch: Shaping, sampleRate: number, source: Source): VoiceKernel {
  const env = resolveEnvelope(patch.envelope);
  if (patch.gain !== undefined) checkGain('voice', patch.gain);
  const gain = patch.gain ?? 1;
  const filter = patch.filter ? filterStage(patch.filter, sampleRate) : null;
  const msPerSample = 1000 / sampleRate;
  let gate = patch.duration;
  let tune = tuning(patch.rate ?? 1, patch.detune ?? 0);
  let n = 0;
  let ended = false;
  return {
    render(out, from = 0, to = out.length) {
      if (ended) return false;
      for (let i = from; i < to; i += 1) {
        const t = n * msPerSample;
        if (gate !== undefined && t >= gate + env.release) {
          ended = true;
          return false;
        }
        const raw = source(t, tune);
        out[i] += gain * envelopeLevel(env, t, gate) * (filter ? filter(raw, t, gate) : raw);
        n += 1;
      }
      // One whose last sample this block held has ended now, not when the next block finds nothing left.
      if (gate !== undefined && n * msPerSample >= gate + env.release) ended = true;
      return !ended;
    },
    release() {
      const t = n * msPerSample;
      if (gate === undefined || t < gate) gate = t;
    },
    retune(rate, detune) {
      tune = tuning(rate, detune);
    },
    remaining() {
      if (ended) return 0;
      if (gate === undefined) return Infinity;
      // The first sample `render` finds past the end, which the division alone can miss by one.
      const end = gate + env.release;
      let last = Math.ceil(end / msPerSample);
      if (!Number.isSafeInteger(last)) return Infinity;
      while (last > 0 && (last - 1) * msPerSample >= end) last -= 1;
      while (last * msPerSample < end) last += 1;
      return Math.max(0, last - n);
    },
  };
}

function checkSampleRate(sampleRate: number): void {
  if (!Number.isFinite(sampleRate) || !(sampleRate > 0) || !Number.isFinite(1000 / sampleRate)) {
    throw new RangeError(`@weasel-js/audio: sample rate must be positive and finite, got ${sampleRate}`);
  }
}

/** A `playNote` voice. Throws on a bad pitch or partial, as `playNote` does. */
export function createNoteKernel(note: KernelNote, sampleRate: number): VoiceKernel {
  checkSampleRate(sampleRate);
  const { from, glideTo, partials } = resolveNote(note);
  const glideMs = note.glide?.ms ?? note.duration ?? 100;
  const linear = note.glide?.curve === 'linear';
  const logFrom = Math.log(from);
  const logTo = glideTo === undefined ? logFrom : Math.log(glideTo);
  const wave = note.wave ?? 'sine';
  const shape = isInharmonic(wave) ? sineShape : waveShape(wave);
  const tones: { ratio: number; gain: number; decay?: number; phase: number }[] = partials
    ? partials.map((p) => ({ ratio: p.ratio, gain: p.gain, decay: p.decay, phase: 0 }))
    : [{ ratio: 1, gain: 1, phase: 0 }];
  return createKernel(note, sampleRate, (t, tune) => {
    let hz = from;
    if (glideTo !== undefined) {
      const k = glideMs > 0 ? Math.min(1, t / glideMs) : 1;
      if (k === 1) hz = glideTo;
      else if (k > 0) hz = linear ? lerp(from, glideTo, k) : Math.exp(lerp(logFrom, logTo, k));
    }
    const cycles = (hz * tune) / sampleRate;
    let sum = 0;
    for (const tone of tones) {
      const dt = cycles * tone.ratio;
      const phase = tone.phase;
      // Advanced whether it sounds or not, as an oscillator's phase runs on past Nyquist.
      tone.phase = (phase + dt) % 1;
      // An oscillator at or past Nyquist is silent, not folded back.
      if (dt >= 0.5) continue;
      const level = tone.decay === undefined ? tone.gain : tone.gain * Math.exp(-t / tone.decay);
      sum += level * shape(phase, dt);
    }
    return sum;
  });
}

/** How many noise loops the kernel keeps, by color and sample rate, the most recently used first. */
export const NOISE_LOOP_CACHE = 8;

const loops = new Map<string, Float32Array>();

/** The loop `noiseBuffer` gives a context at this rate, shared by every kernel of that color and rate. */
export function noiseLoop(color: NoiseColor, sampleRate: number): Float32Array {
  checkSampleRate(sampleRate);
  const key = `${color}:${sampleRate}`;
  let loop = loops.get(key);
  if (loop) {
    loops.delete(key);
  } else {
    loop = noiseSamples(color, Math.max(1, Math.round(sampleRate * NOISE_SECONDS)), sampleRate);
    if (loops.size >= NOISE_LOOP_CACHE) loops.delete(loops.keys().next().value!);
  }
  loops.set(key, loop);
  return loop;
}

/** A `playNoise` voice. `random` picks where in the loop it starts. Throws on a bad color, envelope,
 *  filter or duration, as `playNoise` does. */
export function createNoiseKernel(
  noise: KernelNoise,
  sampleRate: number,
  random: () => number = Math.random,
): VoiceKernel {
  checkNoise(noise);
  const loop = noiseLoop(noise.noise, sampleRate);
  let at = noiseStartSample(random(), loop.length);
  return createKernel(noise, sampleRate, (_t, tune) => {
    const i = Math.floor(at);
    const a = loop[i];
    const sample = lerp(a, loop[(i + 1) % loop.length], at - i);
    at = (at + tune) % loop.length;
    return sample;
  });
}

function renderWhole(kernel: VoiceKernel, patch: Shaping, sampleRate: number, what: string): Float32Array {
  if (patch.duration === undefined) {
    throw new RangeError(`@weasel-js/audio: ${what} needs a duration to know where the voice ends`);
  }
  const total = patch.duration + resolveEnvelope(patch.envelope).release;
  const out = new Float32Array(Math.ceil(total / (1000 / sampleRate)));
  kernel.render(out);
  return out;
}

/** A whole note as samples, through its release: `duration + release` ms at
 *  `sampleRate`. Put them in an `AudioBuffer` and `engine.register` it to play
 *  the note as a sound. */
export function renderNote(note: KernelNote, sampleRate: number): Float32Array {
  return renderWhole(createNoteKernel(note, sampleRate), note, sampleRate, 'renderNote');
}

/** A whole noise voice as samples, through its release. */
export function renderNoise(
  noise: KernelNoise,
  sampleRate: number,
  random: () => number = Math.random,
): Float32Array {
  return renderWhole(createNoiseKernel(noise, sampleRate, random), noise, sampleRate, 'renderNoise');
}

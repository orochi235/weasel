import { createPart } from '@weasel-js/registry';
import { envelopeLevel, envelopePoints, resolveEnvelope, type Envelope, type ResolvedEnvelope } from './envelope';
import { checkFinite, checkSpan } from './param';
import { checkFilterType, checkNoiseColor, checkWave } from './patchCheck';
import { toFrequency, type Pitch } from './pitch';
import type { Glide, Inharmonic, NoiseColor, NoteOptions, SynthPartial, VoiceFilter, Waveform } from './types';

/** Seconds of noise in each cached loop: long enough that the repeat is not
 *  heard as a pitch. */
export const NOISE_SECONDS = 2;
/** Every color is scaled to this RMS, so changing color does not change level. */
const NOISE_RMS = 0.25;

const noiseIn = createPart((_ctx: BaseAudioContext) => new Map<NoiseColor, AudioBuffer>());

/** How far a filter's slowest pole has to decay before its state no longer remembers where it began. */
const SETTLED = 1e-12;

/** One step of a coloring filter over white input `w`, its state in `z`. */
type Coloring = (w: number, z: Float64Array) => number;

// Paul Kellet's refined filter: within 0.05 dB of -3 dB/octave above 9 Hz at 44.1 kHz. Its coefficients are per
// sample, so the corner moves up with the rate, to about 20 Hz at 96 kHz, still the bottom of hearing.
const pink: Coloring = (w, z) => {
  z[0] = 0.99886 * z[0] + w * 0.0555179;
  z[1] = 0.99332 * z[1] + w * 0.0750759;
  z[2] = 0.969 * z[2] + w * 0.153852;
  z[3] = 0.8665 * z[3] + w * 0.3104856;
  z[4] = 0.55 * z[4] + w * 0.5329522;
  z[5] = -0.7616 * z[5] - w * 0.016898;
  const y = z[0] + z[1] + z[2] + z[3] + z[4] + z[5] + z[6] + w * 0.5362;
  z[6] = w * 0.115926;
  return y;
};

/** Where brown noise stops falling, in Hz: the corner a pole of 0.997 gives at 48 kHz, about 23 Hz, the bottom of
 *  hearing. */
const BROWN_CORNER_HZ = (-Math.log(0.997) * 48000) / (2 * Math.PI);

/** Brown's leaky-integrator pole at `sampleRate`, set from its corner in Hz so the knee stays put at every rate. */
export const brownPole = (sampleRate: number): number => Math.exp((-2 * Math.PI * BROWN_CORNER_HZ) / sampleRate);

// A leaky integrator: -6 dB/octave down to its corner, without wandering off.
const brown = (pole: number): Coloring => (w, z) => {
  z[0] = pole * z[0] + (1 - pole) * w;
  return z[0];
};

/** Each coloring at `sampleRate`, and its slowest pole. */
const coloring = (color: 'pink' | 'brown', sampleRate: number): readonly [Coloring, number] => {
  if (color === 'pink') return [pink, 0.99886];
  const pole = brownPole(sampleRate);
  return [brown(pole), pole];
};

/** Samples of `color` noise at `sampleRate`, seeded so every context gets the same loop. The loop is periodic at
 *  its source, so the last sample leads into the first as any sample leads into the next: white needs nothing for
 *  that, and pink and brown filter one period of white input with their state settled on that same period. Brown's
 *  corner is set in Hz, so it needs the rate the samples play at. */
export function noiseSamples(color: NoiseColor, length: number, sampleRate: number): Float32Array {
  if (!(sampleRate > 0 && Number.isFinite(sampleRate))) {
    throw new RangeError(`@weasel-js/audio: noise needs a positive sample rate, got ${sampleRate}`);
  }
  const out = new Float32Array(length);
  let s = 0x9e3779b9;
  const input = new Float64Array(length);
  for (let i = 0; i < length; i += 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    input[i] = (s / 0x100000000) * 2 - 1;
  }
  if (color === 'white') {
    out.set(input);
  } else {
    const [step, pole] = coloring(color, sampleRate);
    const z = new Float64Array(7);
    // Passes over the period until the slowest pole has forgotten the zero state, then the one kept.
    const settle = Math.ceil(Math.log(SETTLED) / Math.log(pole) / Math.max(1, length));
    for (let pass = 0; pass < settle; pass += 1) for (let i = 0; i < length; i += 1) step(input[i], z);
    for (let i = 0; i < length; i += 1) out[i] = step(input[i], z);
  }
  let mean = 0;
  for (let i = 0; i < length; i += 1) mean += out[i];
  mean /= length;
  let sq = 0;
  for (let i = 0; i < length; i += 1) {
    out[i] -= mean;
    sq += out[i] * out[i];
  }
  const scale = sq > 0 ? NOISE_RMS / Math.sqrt(sq / length) : 0;
  for (let i = 0; i < length; i += 1) out[i] *= scale;
  return out;
}

/** The sample of a `length`-sample noise loop a voice starts on, for a `seed` from the engine's `random`. A
 *  whole sample, since between two, white noise is their average and quieter for it; 0 for a seed that is not
 *  finite. The node and worklet paths both start here, so one seed gives both renderers the same hit. */
export function noiseStartSample(seed: number, length: number): number {
  return Number.isFinite(seed) ? Math.min(length - 1, Math.max(0, Math.floor(seed * length))) : 0;
}

/** One looping noise buffer per color per context, made on first use. */
export function noiseBuffer(ctx: BaseAudioContext, color: NoiseColor): AudioBuffer {
  const byColor = noiseIn(ctx);
  let buffer = byColor.get(color);
  if (!buffer) {
    const length = Math.round(ctx.sampleRate * NOISE_SECONDS);
    buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    buffer.getChannelData(0).set(noiseSamples(color, length, ctx.sampleRate));
    byColor.set(color, buffer);
  }
  return buffer;
}

export const isInharmonic = (wave: Waveform): wave is Inharmonic =>
  typeof wave === 'object' && !Array.isArray(wave);

/** Partials with their levels normalized so their magnitudes sum to 1, checked where the note
 *  was written rather than when it comes due. */
export function resolvePartials(wave: Inharmonic): (SynthPartial & { gain: number })[] {
  if (wave.partials.length === 0) {
    throw new RangeError('@weasel-js/audio: an inharmonic wave needs at least one partial');
  }
  let largest = 0;
  for (const p of wave.partials) {
    if (!(p.ratio > 0) || !Number.isFinite(p.ratio)) {
      throw new RangeError(`@weasel-js/audio: partial ratio must be a positive number, got ${p.ratio}`);
    }
    if (p.decay !== undefined && !(p.decay > 0 && p.decay < Infinity)) {
      throw new RangeError(`@weasel-js/audio: partial decay must be a positive number of ms, got ${p.decay}`);
    }
    checkFinite('partial gain', p.gain);
    largest = Math.max(largest, Math.abs(p.gain ?? 1));
  }
  // Scaled by the largest first, so gains near the double range don't sum to Infinity.
  const scaled = (p: SynthPartial): number => (largest > 0 ? (p.gain ?? 1) / largest : 0);
  const total = wave.partials.reduce((sum, p) => sum + Math.abs(scaled(p)), 0);
  return wave.partials.map((p) => ({
    ratio: p.ratio,
    gain: total > 0 ? scaled(p) / total : 0,
    decay: p.decay,
  }));
}

function checkEnvelope(what: string, env: Envelope | undefined): void {
  if (!env) return;
  checkFinite(`${what} attack`, env.attack);
  checkFinite(`${what} decay`, env.decay);
  checkFinite(`${what} sustain`, env.sustain);
  checkFinite(`${what} release`, env.release);
}

/** Throws on a filter type, or a number in a note's or noise's envelope, filter or duration, that its
 *  nodes, or the voice processor, could not play: checked at the call rather than when it comes due. */
export function checkShaping(patch: { envelope?: Envelope; filter?: VoiceFilter; duration?: number }): void {
  checkSpan('voice duration', patch.duration);
  checkEnvelope('envelope', patch.envelope);
  const { filter } = patch;
  if (!filter) return;
  if (filter.type !== undefined) checkFilterType(filter.type);
  if (!Number.isFinite(filter.frequency)) {
    throw new RangeError(`@weasel-js/audio: a filter frequency is a finite number of Hz, not ${filter.frequency}`);
  }
  checkFinite('filter Q', filter.Q);
  checkFinite('filter gain', filter.gain);
  checkFinite('filter amount', filter.amount);
  checkEnvelope('filter envelope', filter.envelope);
}

/** Throws on a noise voice's color, or a {@link checkShaping} number, that it could not play. */
export function checkNoise(noise: { noise: NoiseColor; envelope?: Envelope; filter?: VoiceFilter; duration?: number }): void {
  checkNoiseColor(noise.noise);
  checkShaping(noise);
}

/** What of a note is checked where it was written, not when it comes due. */
export interface ResolvedNote {
  from: number;
  glideTo: number | undefined;
  partials: (SynthPartial & { gain: number })[] | null;
}

/** A note's pitch, glide target and partials. Throws on a bad pitch, wave, partial, glide or
 *  {@link checkShaping} number. */
export function resolveNote(
  note: Pick<NoteOptions, 'pitch' | 'glide' | 'wave' | 'envelope' | 'filter' | 'duration'>,
): ResolvedNote {
  checkShaping(note);
  checkSpan('glide', note.glide?.ms);
  const wave = note.wave ?? 'sine';
  checkWave(wave);
  return {
    from: toFrequency(note.pitch),
    glideTo: note.glide ? toFrequency(note.glide.to) : undefined,
    partials: isInharmonic(wave) ? resolvePartials(wave) : null,
  };
}

const ownPitch = (pitch: Pitch): Pitch => (typeof pitch === 'object' ? { midi: pitch.midi } : pitch);

const ownWave = (wave: Waveform | undefined): Waveform | undefined =>
  wave === undefined || typeof wave === 'string' ? wave
    : isInharmonic(wave) ? { partials: wave.partials.map(({ ratio, gain, decay }) => ({ ratio, gain, decay })) }
    : Array.from(wave);

const ownFilter = (filter: VoiceFilter | undefined): VoiceFilter | undefined => {
  if (!filter) return undefined;
  const { type, frequency, Q, gain, envelope, amount } = filter;
  return { type, frequency, Q, gain, envelope: envelope && resolveEnvelope(envelope), amount };
};

/** What shapes a note, as the voice owns it from the call: nothing in it is the caller's object. */
export interface OwnedNote {
  pitch: Pitch;
  wave?: Waveform;
  envelope?: ResolvedEnvelope;
  glide?: Glide;
  filter?: VoiceFilter;
  duration?: number;
}

/** What shapes a noise voice, as the voice owns it from the call. */
export interface OwnedNoise {
  noise: NoiseColor;
  envelope?: ResolvedEnvelope;
  filter?: VoiceFilter;
  duration?: number;
}

/**
 * A note checked as {@link resolveNote} checks it, and copied to the bottom, envelopes resolved: a voice booked
 * ahead plays what was checked at the call, however the caller's object (or a pattern event spread shallowly
 * from it) changes before the voice starts.
 */
export function ownNote(
  note: Pick<NoteOptions, 'pitch' | 'glide' | 'wave' | 'envelope' | 'filter' | 'duration'>,
): { patch: OwnedNote; resolved: ResolvedNote } {
  const resolved = resolveNote(note);
  const { glide } = note;
  return {
    patch: {
      pitch: ownPitch(note.pitch),
      wave: ownWave(note.wave),
      envelope: note.envelope && resolveEnvelope(note.envelope),
      glide: glide && { to: ownPitch(glide.to), ms: glide.ms, curve: glide.curve },
      filter: ownFilter(note.filter),
      duration: note.duration,
    },
    resolved,
  };
}

/** A noise voice checked as {@link checkNoise} checks it, and copied as {@link ownNote} copies a note. */
export function ownNoise(noise: { noise: NoiseColor; envelope?: Envelope; filter?: VoiceFilter; duration?: number }): OwnedNoise {
  checkNoise(noise);
  return {
    noise: noise.noise,
    envelope: noise.envelope && resolveEnvelope(noise.envelope),
    filter: ownFilter(noise.filter),
    duration: noise.duration,
  };
}

/** An envelope written onto a param from `t0` (seconds), mapped through `map`,
 *  and the note-off that releases it from wherever it has got to. */
export function envelopeOnParam(
  param: AudioParam,
  env: ResolvedEnvelope,
  gate: number | undefined,
  t0: number,
  map: (level: number) => number,
): { release(at: number): void } {
  const points = envelopePoints(env, gate);
  param.setValueAtTime(map(points[0].value), t0);
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const at = t0 + p.at / 1000;
    if (p.at === points[i - 1].at) param.setValueAtTime(map(p.value), at);
    else param.linearRampToValueAtTime(map(p.value), at);
  }
  return {
    release(at) {
      const elapsed = Math.max(0, (at - t0) * 1000);
      param.cancelScheduledValues(at);
      param.setValueAtTime(map(envelopeLevel(env, elapsed)), at);
      param.linearRampToValueAtTime(map(0), at + env.release / 1000);
    },
  };
}

/** A voice filter's node, scheduled from `t0`, with its envelope's release. */
export function voiceFilter(
  ctx: BaseAudioContext,
  spec: VoiceFilter,
  gate: number | undefined,
  t0: number,
): { node: BiquadFilterNode; release(at: number): void } {
  const node = ctx.createBiquadFilter();
  node.type = spec.type ?? 'lowpass';
  node.Q.setValueAtTime(spec.Q ?? 1, t0);
  if (spec.gain !== undefined) node.gain.setValueAtTime(spec.gain, t0);
  const amount = spec.amount ?? 0;
  if (!spec.envelope || amount === 0) {
    node.frequency.setValueAtTime(spec.frequency, t0);
    return { node, release: () => {} };
  }
  const cutoff = envelopeOnParam(
    node.frequency, resolveEnvelope(spec.envelope), gate, t0, (v) => spec.frequency + amount * v,
  );
  return { node, release: cutoff.release };
}

/**
 * Ready-made inharmonic waves. The ratios are the textbook modes of each
 * object; the levels and decays are a starting point to spread and adjust.
 */
export const PARTIAL_PRESETS = {
  /** A church bell's hum, prime, tierce, quint and nominal, and above. */
  bell: {
    partials: [
      { ratio: 0.5, gain: 0.6, decay: 1800 },
      { ratio: 1, gain: 1, decay: 1200 },
      { ratio: 1.183, gain: 0.7, decay: 900 },
      { ratio: 1.506, gain: 0.4, decay: 700 },
      { ratio: 2, gain: 0.8, decay: 600 },
      { ratio: 2.514, gain: 0.3, decay: 400 },
      { ratio: 2.662, gain: 0.25, decay: 350 },
      { ratio: 3.011, gain: 0.2, decay: 300 },
    ],
  },
  /** A tuned bar: its overtones sit near 4 and 10 times the fundamental and die fast. */
  marimba: {
    partials: [
      { ratio: 1, gain: 1, decay: 350 },
      { ratio: 3.984, gain: 0.35, decay: 90 },
      { ratio: 9.95, gain: 0.12, decay: 30 },
    ],
  },
  /** Struck sheet metal: modes nowhere near the harmonic series. */
  metal: {
    partials: [
      { ratio: 1, gain: 1, decay: 160 },
      { ratio: 1.71, gain: 0.53, decay: 120 },
      { ratio: 2.43, gain: 0.36, decay: 94 },
      { ratio: 3.19, gain: 0.27, decay: 78 },
      { ratio: 4.61, gain: 0.22, decay: 66 },
      { ratio: 5.87, gain: 0.18, decay: 58 },
    ],
  },
} satisfies Record<string, Inharmonic>;

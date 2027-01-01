import type { InsertEffect } from './inserts';
import { initParam, writeParam } from './param';
import { checkFilterType } from './patchCheck';
import { resampleBuffer } from './resample';

// Built-in insert effects. Each exposes its Web Audio nodes for anything its
// options do not cover; times are ms, as everywhere else in the package.

/** Options for `createFilterEffect`. Unset ones keep the node's defaults. */
export interface FilterEffectOptions {
  /** Default 'lowpass'. */
  type?: BiquadFilterType;
  /** Hz. Default 350, the node's own. */
  frequency?: number;
  Q?: number;
  /** dB, for the shelf and peaking types. */
  gain?: number;
}

/** A filter insert, with its `BiquadFilterNode` exposed. */
export interface FilterEffect extends InsertEffect {
  readonly filter: BiquadFilterNode;
}

/** A `BiquadFilterNode`. Write its params through `filter` to sweep it. Throws a
 *  `RangeError` on a `type` the node does not have. */
export function createFilterEffect(ctx: BaseAudioContext, opts: FilterEffectOptions = {}): FilterEffect {
  if (opts.type !== undefined) checkFilterType(opts.type);
  const filter = ctx.createBiquadFilter();
  filter.type = opts.type ?? 'lowpass';
  if (opts.frequency !== undefined) initParam(ctx, filter.frequency, opts.frequency);
  if (opts.Q !== undefined) initParam(ctx, filter.Q, opts.Q);
  if (opts.gain !== undefined) initParam(ctx, filter.gain, opts.gain);
  return { input: filter, output: filter, filter };
}

/** A wet/dry mix around an effect, for the effects whose output replaces
 *  rather than colors the signal. */
export interface WetDryMix {
  /** 0 is all dry, 1 all wet. */
  mix(): number;
  setMix(mix: number, rampMs?: number): void;
}

/** Throws on a mix outside 0..1; returns it. */
export const checkMix = (mix: number): number => {
  if (!(mix >= 0 && mix <= 1)) throw new RangeError(`@weasel-js/audio: mix ${mix} is outside 0..1`);
  return mix;
};

/** `input → dry → output` beside `input → wetIn … wetOut → wet → output`.
 *  The dry route is wired first. */
function wetDry(
  ctx: BaseAudioContext,
  wetIn: AudioNode,
  wetOut: AudioNode,
  initial: number,
): WetDryMix & { input: GainNode; output: GainNode } {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  input.connect(dry);
  dry.connect(output);
  input.connect(wetIn);
  wetOut.connect(wet);
  wet.connect(output);
  let mix = checkMix(initial);
  const write = (to: number, rampMs?: number): void => {
    const now = ctx.currentTime;
    writeParam(ctx, dry.gain, 1 - to, rampMs, now);
    writeParam(ctx, wet.gain, to, rampMs, now);
  };
  initParam(ctx, dry.gain, 1 - mix);
  initParam(ctx, wet.gain, mix);
  return {
    input, output,
    mix: () => mix,
    setMix(value, rampMs) {
      write(checkMix(value), rampMs);
      mix = value;
    },
  };
}

/** Options for `createReverbEffect`. */
export interface ReverbEffectOptions {
  /** The room: an impulse response, loaded or synthesized like any buffer, at any sample rate, with 1, 2 or 4
   *  channels, the layouts a `ConvolverNode` takes; any other count throws a `RangeError`. One at another rate than
   *  the context's is resampled to it, keeping its length and its level. */
  impulse: AudioBuffer;
  /** Default 0.3. */
  mix?: number;
  /** Scale the impulse to a consistent level. Default true, the node's own. */
  normalize?: boolean;
}

/** A reverb insert, with its `ConvolverNode` exposed. */
export interface ReverbEffect extends InsertEffect, WetDryMix {
  readonly convolver: ConvolverNode;
}

/** The channel counts a `ConvolverNode`'s buffer takes: mono, stereo, or true stereo. */
const CONVOLVER_CHANNELS = [1, 2, 4];

/** Convolution reverb from an impulse buffer, with a wet/dry mix. Throws a `RangeError` on an impulse whose channel
 *  count a convolver cannot take, before any node is made. */
export function createReverbEffect(ctx: BaseAudioContext, opts: ReverbEffectOptions): ReverbEffect {
  // Before a node or a resample: a 3- or 6-channel impulse has no meaning as a convolution, and a downmix would
  // invent a room.
  const channels = opts.impulse.numberOfChannels;
  if (!CONVOLVER_CHANNELS.includes(channels)) {
    throw new RangeError(`@weasel-js/audio: a reverb impulse has 1, 2 or 4 channels, not ${channels}`);
  }
  const convolver = ctx.createConvolver();
  // Before the buffer: the node reads `normalize` when the buffer is set.
  convolver.normalize = opts.normalize ?? true;
  // A convolver refuses a buffer at another rate than its context's, though a buffer source plays one.
  convolver.buffer = resampleBuffer(ctx, opts.impulse);
  const m = wetDry(ctx, convolver, convolver, opts.mix ?? 0.3);
  return { input: m.input, output: m.output, convolver, mix: m.mix, setMix: m.setMix };
}

/** Options for `createDelayEffect`. */
export interface DelayEffectOptions {
  /** ms. Default 250, or `maxTime` where that is shorter. The line feeds itself, and Web Audio holds a
   *  delay in a cycle to one render quantum at least (128 frames, 2.7 ms at 48 kHz), so a shorter time
   *  repeats at that floor. */
  time?: number;
  /** How much of each repeat feeds the next, -1..1 exclusive. Default 0.35. */
  feedback?: number;
  /** Default 0.35. */
  mix?: number;
  /** The longest `time` the line can be set to later, ms: above 0 and
   *  below 180000, as a `DelayNode` must be. Default the larger of 1000 and `time`. */
  maxTime?: number;
}

/** A feedback delay insert, with its `DelayNode` exposed. Ramps are ms. */
export interface DelayEffect extends InsertEffect, WetDryMix {
  readonly delay: DelayNode;
  /** The repeat time, ms, held to one render quantum at least as `time` is. */
  setTime(ms: number, rampMs?: number): void;
  feedback(): number;
  setFeedback(value: number, rampMs?: number): void;
  /** Break the feedback loop. Called for you when the slot is removed. */
  dispose(): void;
}

/** Throws on a feedback outside -1..1 exclusive, as the float32 `AudioParam` will hold it; returns it. A value just
 *  short of 1 that rounds to 1 there would repeat forever. */
export const checkFeedback = (value: number): number => {
  const held = Math.fround(value);
  if (!(held > -1 && held < 1)) {
    throw new RangeError(`@weasel-js/audio: feedback ${value} must be inside -1..1, or the repeats grow`);
  }
  return value;
};

/** What a `DelayNode`'s longest time must be below, ms: three minutes. */
const MOST_DELAY_MS = 180_000;

/** Throws on a delay time outside 0..`maxTime` ms; returns it. */
export const checkTime = (ms: number, maxTime: number): number => {
  if (!(ms >= 0 && ms <= maxTime)) {
    throw new RangeError(`@weasel-js/audio: delay time ${ms} is outside 0..${maxTime} ms`);
  }
  return ms;
};

/** A feedback delay with a wet/dry mix. Ramping `setTime` bends the pitch of
 *  the repeats while it moves, as a tape delay does. */
export function createDelayEffect(ctx: BaseAudioContext, opts: DelayEffectOptions = {}): DelayEffect {
  const maxTime = opts.maxTime ?? Math.max(1000, opts.time ?? 250);
  if (!(maxTime / 1000 > 0 && maxTime < MOST_DELAY_MS)) {
    throw new RangeError(`@weasel-js/audio: a delay's longest time ${maxTime} ms must be above 0 and below the ${MOST_DELAY_MS} a DelayNode takes`);
  }
  const time = checkTime(opts.time ?? Math.min(250, maxTime), maxTime);
  let fb = checkFeedback(opts.feedback ?? 0.35);
  const delay = ctx.createDelay(maxTime / 1000);
  const loop = ctx.createGain();
  const m = wetDry(ctx, delay, delay, opts.mix ?? 0.35);
  let attached = false;
  const attach = (): void => {
    if (attached) return;
    delay.connect(loop);
    loop.connect(delay);
    attached = true;
  };
  attach();
  initParam(ctx, delay.delayTime, time / 1000);
  initParam(ctx, loop.gain, fb);
  return {
    input: m.input, output: m.output, delay, mix: m.mix, setMix: m.setMix,
    setTime(ms, rampMs) {
      writeParam(ctx, delay.delayTime, checkTime(ms, maxTime) / 1000, rampMs);
    },
    feedback: () => fb,
    setFeedback(value, rampMs) {
      writeParam(ctx, loop.gain, checkFeedback(value), rampMs);
      fb = value;
    },
    attach,
    dispose() {
      if (!attached) return;
      attached = false;
      // Targeted, not bare: `delay` is the consumer's, and may be wired to things besides this effect (an analyser
      // watching the repeats). Guarded, since a second dispose finds the edge already cut.
      try { delay.disconnect(loop); } catch { /* already cut */ }
      loop.disconnect();
    },
  };
}

/** Options for `createCompressorEffect`. Unset ones keep the node's defaults. Each is held to the range a
 *  `DynamicsCompressorNode` runs, and one outside it throws a `RangeError` rather than being clamped quietly. */
export interface CompressorEffectOptions {
  /** dB, -100..0. */
  threshold?: number;
  /** dB, 0..40. */
  knee?: number;
  /** 1..20. */
  ratio?: number;
  /** ms, 0..1000. */
  attack?: number;
  /** ms, 0..1000. */
  release?: number;
  /** Linear gain after the compressor, to win back the level it takes. Default 1. */
  makeup?: number;
}

/** A compressor insert, with its `DynamicsCompressorNode` and makeup `GainNode` exposed. */
export interface CompressorEffect extends InsertEffect {
  readonly compressor: DynamicsCompressorNode;
  readonly makeup: GainNode;
}

/** The range a `DynamicsCompressorNode` runs each setting in, in the options' units: past one, the node clamps. */
const COMPRESSOR_RANGES = {
  threshold: [-100, 0, 'dB'],
  knee: [0, 40, 'dB'],
  ratio: [1, 20, ''],
  attack: [0, 1000, 'ms'],
  release: [0, 1000, 'ms'],
} as const;

/** Throws a `RangeError` on a compressor setting outside the range the node runs; returns it. Any other param passes. */
export const checkCompressorParam = (param: string, value: number): number => {
  if (!Object.hasOwn(COMPRESSOR_RANGES, param)) return value;
  const [min, max, unit] = COMPRESSOR_RANGES[param as keyof typeof COMPRESSOR_RANGES];
  if (!(value >= min && value <= max)) {
    throw new RangeError(`@weasel-js/audio: a compressor ${param} is ${min}..${max}${unit ? ` ${unit}` : ''}, not ${value}`);
  }
  return value;
};

/** A `DynamicsCompressorNode` into a makeup gain. Unset options keep the
 *  node's defaults. Throws a `RangeError`, before making a node, on a setting outside the node's range. */
export function createCompressorEffect(
  ctx: BaseAudioContext,
  opts: CompressorEffectOptions = {},
): CompressorEffect {
  for (const param of Object.keys(COMPRESSOR_RANGES) as (keyof typeof COMPRESSOR_RANGES)[]) {
    const value = opts[param];
    if (value !== undefined) checkCompressorParam(param, value);
  }
  const compressor = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  compressor.connect(makeup);
  const set = (param: AudioParam, value: number | undefined): void => {
    if (value !== undefined) initParam(ctx, param, value);
  };
  set(compressor.threshold, opts.threshold);
  set(compressor.knee, opts.knee);
  set(compressor.ratio, opts.ratio);
  set(compressor.attack, opts.attack === undefined ? undefined : opts.attack / 1000);
  set(compressor.release, opts.release === undefined ? undefined : opts.release / 1000);
  set(makeup.gain, opts.makeup ?? 1);
  return { input: compressor, output: makeup, compressor, makeup };
}

import {
  checkCompressorParam, checkFeedback, checkMix, checkTime, type CompressorEffectOptions, createCompressorEffect, createDelayEffect,
  createFilterEffect, createReverbEffect, type DelayEffectOptions, type FilterEffectOptions, type ReverbEffectOptions,
} from '../effects';
import { impulseResponse } from '../impulse';
import type { InsertEffect } from '../inserts';
import { initParam, writeParam } from '../param';
import type { GraphNodeDef } from './types';

/** A graph node that multiplies its input by a gain: port `in`; param `gain`. */
export function createGainNode(ctx: BaseAudioContext, opts: { gain?: number } = {}): GraphNodeDef {
  const node = ctx.createGain();
  initParam(ctx, node.gain, opts.gain ?? 1);
  return {
    inputs: { in: node },
    output: node,
    params: { gain: (value, rampMs) => writeParam(ctx, node.gain, value, rampMs) },
  };
}

/** A graph node that pans its input in stereo: port `in`; param `pan`. */
export function createPanNode(ctx: BaseAudioContext, opts: { pan?: number } = {}): GraphNodeDef {
  const node = ctx.createStereoPanner();
  initParam(ctx, node.pan, opts.pan ?? 0);
  return {
    inputs: { in: node },
    output: node,
    params: { pan: (value, rampMs) => writeParam(ctx, node.pan, value, rampMs) },
  };
}

/** One port and one level param per name in `inputs`, summed into `output`. */
export function createMixNode(ctx: BaseAudioContext, opts: { inputs: readonly string[] }): GraphNodeDef {
  if (opts.inputs.length === 0) throw new RangeError('@weasel-js/audio: a mix needs at least one input');
  const output = ctx.createGain();
  const seen = new Set<string>();
  const inputs: [string, AudioNode][] = [];
  const params: [string, (value: number, rampMs: number) => void][] = [];
  for (const name of opts.inputs) {
    if (seen.has(name)) throw new RangeError(`@weasel-js/audio: a mix has two inputs named "${name}"`);
    seen.add(name);
    const level = ctx.createGain();
    level.connect(output);
    inputs.push([name, level]);
    params.push([name, (value, rampMs) => writeParam(ctx, level.gain, value, rampMs)]);
  }
  // `fromEntries` defines each name as an own key, so an input named `__proto__` is an input like any other.
  return { inputs: Object.fromEntries(inputs), output, params: Object.fromEntries(params) };
}

/** Wrap an insert effect as a node with one port, `in`. `checkParam` throws what a param refuses beyond a finite
 *  value, so a graph's `check` can refuse it; see `GraphNodeDef.checkParam`. */
export function createInsertNode(
  effect: InsertEffect, params: GraphNodeDef['params'], checkParam?: GraphNodeDef['checkParam'],
): GraphNodeDef {
  return {
    inputs: { in: effect.input },
    output: effect.output,
    params,
    ...(checkParam ? { checkParam } : {}),
    ...(effect.attach ? { attach: () => effect.attach!() } : {}),
    ...(effect.dispose ? { dispose: () => effect.dispose!() } : {}),
  };
}

/** A graph node over a filter insert: port `in`; params `frequency`, `Q`, `gain`. */
export function createFilterNode(ctx: BaseAudioContext, opts: FilterEffectOptions = {}): GraphNodeDef {
  const { filter } = createFilterEffect(ctx, opts);
  const write = (p: AudioParam) => (value: number, rampMs: number) => writeParam(ctx, p, value, rampMs);
  return createInsertNode({ input: filter, output: filter }, {
    frequency: write(filter.frequency),
    Q: write(filter.Q),
    gain: write(filter.gain),
  });
}

/** A graph node over a delay insert: port `in`; params `time` (ms), `feedback`, `mix`. */
export function createDelayNode(ctx: BaseAudioContext, opts: DelayEffectOptions = {}): GraphNodeDef {
  const maxTime = opts.maxTime ?? Math.max(2000, opts.time ?? 0);
  const fx = createDelayEffect(ctx, { ...opts, maxTime });
  return createInsertNode(fx, {
    time: (value, rampMs) => fx.setTime(value, rampMs),
    feedback: (value, rampMs) => fx.setFeedback(value, rampMs),
    mix: (value, rampMs) => fx.setMix(value, rampMs),
  }, (param, value) => {
    if (param === 'time') checkTime(value, maxTime);
    else if (param === 'feedback') checkFeedback(value);
    else if (param === 'mix') checkMix(value);
  });
}

/** Options for `createReverbNode`: the reverb effect's options, plus an `impulse` or the `seconds` of a synthesized one. */
export type ReverbNodeOptions = Omit<ReverbEffectOptions, 'impulse'> & {
  impulse?: AudioBuffer;
  /** Length of the synthesized impulse when none is given. Default 2. */
  seconds?: number;
};

/** A graph node over a reverb insert: port `in`; param `mix`. */
export function createReverbNode(ctx: BaseAudioContext, opts: ReverbNodeOptions = {}): GraphNodeDef {
  const { seconds, impulse, ...rest } = opts;
  const fx = createReverbEffect(ctx, { ...rest, impulse: impulse ?? impulseResponse(ctx, seconds ?? 2) });
  return createInsertNode(fx, { mix: (value, rampMs) => fx.setMix(value, rampMs) }, (param, value) => {
    if (param === 'mix') checkMix(value);
  });
}

/** A graph node over a compressor insert: port `in`; params `threshold`, `knee`, `ratio`, `attack` (ms), `release` (ms), `makeup`.
 *  A write outside the node's range (see `CompressorEffectOptions`) is refused. */
export function createCompressorNode(ctx: BaseAudioContext, opts: CompressorEffectOptions = {}): GraphNodeDef {
  const fx = createCompressorEffect(ctx, opts);
  const { compressor, makeup } = fx;
  const write = (name: string, p: AudioParam, scale = 1) => (value: number, rampMs: number) =>
    writeParam(ctx, p, checkCompressorParam(name, value) * scale, rampMs);
  return createInsertNode(fx, {
    threshold: write('threshold', compressor.threshold),
    knee: write('knee', compressor.knee),
    ratio: write('ratio', compressor.ratio),
    attack: write('attack', compressor.attack, 0.001),
    release: write('release', compressor.release, 0.001),
    makeup: write('makeup', makeup.gain),
  }, (param, value) => { checkCompressorParam(param, value); });
}

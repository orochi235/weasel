import { periodicWave } from '../periodicWave';
import { checkFinite, initParam, writeParam } from '../param';
import { checkNoiseColor, checkWave } from '../patchCheck';
import { noiseBuffer } from '../synthVoice';
import type { Inharmonic, NoiseColor, Waveform } from '../types';
import { fileSchedule } from './fileSchedule';
import { sourceSchedule } from './sourceSchedule';
import type { GraphNodeDef } from './types';

/** The waves an oscillator node takes: any `Waveform` except an inharmonic one. */
export type OscillatorWave = Exclude<Waveform, Inharmonic>;

/** Options for `createFileSourceNode`: the buffer to play and whether it loops. */
export interface FileSourceNodeOptions {
  buffer: AudioBuffer;
  /** Default true. */
  loop?: boolean;
}

/** Plays a buffer, picking up where `stop` left it. Params: `rate`, `level`.
 *  A start booked ahead resumes where the file is at that time: a `rate` write before it moves its offset, and the
 *  booked node, whose offset is fixed once started, is replaced by one booked at the same time. */
export function createFileSourceNode(ctx: BaseAudioContext, opts: FileSourceNodeOptions): GraphNodeDef {
  const file = fileSchedule(ctx, opts.buffer, opts.loop ?? true);
  return {
    inputs: {},
    output: file.output,
    params: { rate: file.rate, level: file.level },
    start: file.start,
    stop: file.stop,
    dispose: file.dispose,
  };
}

/** Options for `createOscillatorNode`: the wave shape and starting frequency. */
export interface OscillatorNodeOptions {
  /** Default 'sine'. An array is the amplitude of each whole-number partial. */
  wave?: OscillatorWave;
  /** Hz. Default 440. */
  frequency?: number;
}

/** Throws a `RangeError` on a wave `createOscillatorNode` cannot play: partials, or one `checkWave` refuses. */
export function checkOscillatorWave(wave: OscillatorWave): void {
  if (typeof wave !== 'string' && !Array.isArray(wave)) {
    throw new RangeError('@weasel-js/audio: an oscillator node plays a named or harmonic wave, not partials');
  }
  checkWave(wave);
}

/** A tone. Params: `frequency`, `detune`, `level`. Throws a `RangeError` on a wave it cannot play. */
export function createOscillatorNode(ctx: BaseAudioContext, opts: OscillatorNodeOptions): GraphNodeDef {
  const wave = opts.wave ?? 'sine';
  checkOscillatorWave(wave);
  let frequency = opts.frequency ?? 440;
  checkFinite('graph oscillator frequency', frequency);
  let detune = 0;
  const shell = sourceSchedule(ctx, () => ctx.createOscillator(), (osc) => {
    if (typeof wave === 'string') osc.type = wave;
    else osc.setPeriodicWave(periodicWave(ctx, wave));
    initParam(ctx, osc.frequency, frequency);
    initParam(ctx, osc.detune, detune);
    return undefined;
  });

  return {
    inputs: {},
    output: shell.output,
    params: {
      frequency(value, rampMs) {
        for (const { node } of shell.runs) writeParam(ctx, node.frequency, value, rampMs);
        frequency = value;
      },
      detune(value, rampMs) {
        for (const { node } of shell.runs) writeParam(ctx, node.detune, value, rampMs);
        detune = value;
      },
      level: shell.level,
    },
    start(when, ended) {
      if (shell.live()) return;
      shell.begin(when, undefined, ended);
    },
    stop: shell.end,
    dispose: shell.dispose,
  };
}

/** Options for `createNoiseNode`: the noise color whose shared buffer it loops. */
export interface NoiseNodeOptions {
  color: NoiseColor;
}

/** A loop of the shared noise buffer for its color. Param: `level`. */
export function createNoiseNode(ctx: BaseAudioContext, opts: NoiseNodeOptions): GraphNodeDef {
  checkNoiseColor(opts.color);
  const shell = sourceSchedule(ctx, () => ctx.createBufferSource(), (src) => {
    src.buffer = noiseBuffer(ctx, opts.color);
    src.loop = true;
    return undefined;
  });
  return {
    inputs: {},
    output: shell.output,
    params: { level: shell.level },
    start(when, ended) {
      if (shell.live()) return;
      shell.begin(when, undefined, ended);
    },
    stop: shell.end,
    dispose: shell.dispose,
  };
}

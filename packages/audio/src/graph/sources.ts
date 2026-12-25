import { periodicWave } from '../periodicWave';
import { checkFinite, initParam, writeParam } from '../param';
import { checkNoiseColor, checkWave } from '../patchCheck';
import { noiseBuffer } from '../synthVoice';
import type { Inharmonic, NoiseColor, Waveform } from '../types';
import { createPlayhead } from './playhead';
import type { GraphNodeDef } from './types';

/** The waves an oscillator node takes: any `Waveform` except an inharmonic one. */
export type OscillatorWave = Exclude<Waveform, Inharmonic>;

type Scheduled = AudioBufferSourceNode | OscillatorNode;

/** A source's stable output gain and the one live, single-use node behind it.
 *  A node told to stop later stays `sounding` until it ends. */
function sourceShell<N extends Scheduled>(ctx: BaseAudioContext, make: () => N) {
  const output = ctx.createGain();
  let live: N | null = null;
  const ending = new Set<N>();
  return {
    output,
    live: (): N | null => live,
    sounding: (): N[] => (live ? [live, ...ending] : [...ending]),
    /** `onEnd` runs if the node ends while it is still the live one: it played out. */
    begin(when: number, setup: (node: N) => void, offset?: number, onEnd?: () => void): N {
      const node = make();
      setup(node);
      node.connect(output);
      node.onended = () => {
        if (live !== node) return;
        live = null;
        node.disconnect();
        onEnd?.();
      };
      if (offset === undefined) node.start(when);
      else (node as AudioBufferSourceNode).start(when, offset);
      live = node;
      return node;
    },
    end(when: number): void {
      if (!live) return;
      const node = live;
      live = null;
      ending.add(node);
      node.onended = () => {
        ending.delete(node);
        node.disconnect();
      };
      node.stop(when);
    },
    /** Stop and disconnect every node now, the live one and those told to stop later, dropping their handlers. */
    dispose(): void {
      const nodes = live ? [live, ...ending] : [...ending];
      live = null;
      ending.clear();
      for (const node of nodes) {
        node.onended = null;
        node.stop();
        node.disconnect();
      }
      output.disconnect();
    },
    level: (value: number, rampMs: number): void => writeParam(ctx, output.gain, value, rampMs),
  };
}

/** Options for `createFileSourceNode`: the buffer to play and whether it loops. */
export interface FileSourceNodeOptions {
  buffer: AudioBuffer;
  /** Default true. */
  loop?: boolean;
}

/** Plays a buffer, picking up where `stop` left it. Params: `rate`, `level`. */
export function createFileSourceNode(ctx: BaseAudioContext, opts: FileSourceNodeOptions): GraphNodeDef {
  const { buffer } = opts;
  const loop = opts.loop ?? true;
  let rate = 1;
  const head = createPlayhead(buffer.duration, loop, rate);
  const shell = sourceShell(ctx, () => ctx.createBufferSource());

  return {
    inputs: {},
    output: shell.output,
    params: {
      rate(value, rampMs) {
        for (const src of shell.sounding()) writeParam(ctx, src.playbackRate, value, rampMs);
        head.rate(value, rampMs, ctx.currentTime);
        rate = value;
      },
      level: shell.level,
    },
    start(when, ended) {
      if (shell.live()) return;
      const offset = head.start(when, ctx.currentTime);
      shell.begin(when, (s) => {
        s.buffer = buffer;
        s.loop = loop;
        initParam(ctx, s.playbackRate, rate);
      }, offset, () => {
        head.rewind(ctx.currentTime);
        ended?.();
      });
    },
    stop(when) {
      if (!shell.live()) return;
      head.stop(when, ctx.currentTime);
      shell.end(when);
    },
    dispose: shell.dispose,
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
  const shell = sourceShell(ctx, () => ctx.createOscillator());

  return {
    inputs: {},
    output: shell.output,
    params: {
      frequency(value, rampMs) {
        for (const osc of shell.sounding()) writeParam(ctx, osc.frequency, value, rampMs);
        frequency = value;
      },
      detune(value, rampMs) {
        for (const osc of shell.sounding()) writeParam(ctx, osc.detune, value, rampMs);
        detune = value;
      },
      level: shell.level,
    },
    start(when, ended) {
      if (shell.live()) return;
      shell.begin(when, (osc) => {
        if (typeof wave === 'string') osc.type = wave;
        else osc.setPeriodicWave(periodicWave(ctx, wave));
        initParam(ctx, osc.frequency, frequency);
        initParam(ctx, osc.detune, detune);
      }, undefined, ended);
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
  const shell = sourceShell(ctx, () => ctx.createBufferSource());
  return {
    inputs: {},
    output: shell.output,
    params: { level: shell.level },
    start(when, ended) {
      if (shell.live()) return;
      shell.begin(when, (src) => {
        src.buffer = noiseBuffer(ctx, opts.color);
        src.loop = true;
      }, undefined, ended);
    },
    stop: shell.end,
    dispose: shell.dispose,
  };
}

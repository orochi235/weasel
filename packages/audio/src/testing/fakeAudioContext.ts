/** Minimal Web Audio double. Records connections and calls so tests can assert
 *  graph shape and scheduling without a browser. Not a spec implementation —
 *  it covers exactly the surface `createAudioEngine` touches, and throws where
 *  the specification says a real implementation throws. */

import {
  createFakeAnalyser, type FakeAnalyser, type FakeAnalyserBytes, type FakeAnalyserFloats,
} from './fakeAnalyser';
import type { FakeMediaElement, FakeMediaSource } from './fakeMediaElement';
import {
  node, param,
  type FakeBiquad, type FakeCompressor, type FakeConvolver, type FakeDelay, type FakeGain, type FakeNode,
  type FakePanner,
} from './fakeNode';
import {
  createFakeBufferSource, createFakeOscillator, dueToEnd,
  type FakeOscillator, type FakePeriodicWave, type FakeSource,
} from './fakeSources';

export type { FakeAnalyser, FakeAnalyserBytes } from './fakeAnalyser';
export { createFakeMediaElement, type FakeMediaElement, type FakeMediaSource } from './fakeMediaElement';
export type {
  FakeBiquad, FakeCompressor, FakeConvolver, FakeDelay, FakeGain, FakeNode, FakePanner, FakeParam,
} from './fakeNode';
export type { FakeOscillator, FakePeriodicWave, FakeSource } from './fakeSources';

/** Enough of an `AudioBuffer` for the engine's source nodes and for a consumer
 *  filling one through `engine.context`. */
export interface FakeBuffer {
  duration: number;
  length: number;
  numberOfChannels: number;
  sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export interface FakeAudioContext {
  state: 'suspended' | 'running' | 'closed' | 'interrupted';
  currentTime: number;
  sampleRate: number;
  destination: FakeNode;
  resume(): Promise<void>;
  suspend(): Promise<void>;
  close(): Promise<void>;
  addEventListener(type: 'statechange', fn: () => void): void;
  removeEventListener(type: 'statechange', fn: () => void): void;
  createGain(): FakeGain;
  createStereoPanner(): FakePanner;
  createAnalyser(): FakeAnalyser;
  createBufferSource(): FakeSource;
  createOscillator(): FakeOscillator;
  createPeriodicWave(real: Float32Array, imag: Float32Array): FakePeriodicWave;
  createBiquadFilter(): FakeBiquad;
  createConvolver(): FakeConvolver;
  createDelay(maxDelayTime?: number): FakeDelay;
  createDynamicsCompressor(): FakeCompressor;
  /** Throws for an element that already has a source, as the specification
   *  requires: an element can be routed into a graph once. */
  createMediaElementSource(element: FakeMediaElement): FakeMediaSource;
  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer;
  decodeAudioData(bytes: ArrayBuffer): Promise<unknown>;
  /** Test hook: advance the audio clock, ending any source that comes due. A context that is not
   *  running holds its clock, as a real one does, so this does nothing then. */
  _advance(ms: number): void;
  /** Test hook: end a source now, firing `onended` once. */
  _end(source: FakeSource | FakeOscillator): void;
  /** Test hook: change state and notify `statechange` listeners. */
  _setState(state: 'suspended' | 'running' | 'closed' | 'interrupted'): void;
  /** Test hook: every buffer source node created, in order. */
  _sources: FakeSource[];
  /** Test hook: every oscillator created, in order. */
  _oscillators: FakeOscillator[];
  /** Test hook: every biquad filter created, in order. */
  _filters: FakeBiquad[];
  /** Test hook: every buffer created, in order. */
  _buffers: FakeBuffer[];
  /** Test hook: canned analyser output. */
  _analyserBytes: FakeAnalyserBytes;
  /** Test hook: canned float time-domain samples; null reads `_analyserBytes` back as samples. */
  _analyserFloats: FakeAnalyserFloats | null;
  /** Test hook: live `statechange` subscriptions. */
  _listenerCount(): number;
}

function createFakeBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
  if (channels < 1 || length < 1) {
    throw new Error('NotSupportedError: createBuffer needs a channel and a frame');
  }
  // A real implementation also refuses rates outside 3000–768000 Hz; the fake
  // takes any positive rate, so a test can make a second 100 frames long.
  if (!(sampleRate > 0 && Number.isFinite(sampleRate))) {
    throw new Error(`NotSupportedError: createBuffer cannot take a sample rate of ${sampleRate}`);
  }
  const data = Array.from({ length: channels }, () => new Float32Array(length));
  return {
    duration: length / sampleRate,
    length,
    numberOfChannels: channels,
    sampleRate,
    getChannelData(channel) {
      if (!Number.isInteger(channel) || channel < 0 || channel >= channels) {
        throw new Error(`IndexSizeError: the buffer has no channel ${channel}`);
      }
      return data[channel];
    },
  };
}

const routed = new WeakSet<FakeMediaElement>();

export function createFakeAudioContext(): FakeAudioContext {
  const sources: FakeSource[] = [];
  const oscillators: FakeOscillator[] = [];
  const filters: FakeBiquad[] = [];
  const buffers: FakeBuffer[] = [];
  const listeners = new Set<() => void>();
  const now = (): number => ctx.currentTime;
  const refuseClosed = (call: string): void => {
    if (ctx.state === 'closed') throw new Error(`InvalidStateError: ${call} on a closed context`);
  };

  /** Mark `n` as this context's, as a real node's `context` names the context that made it. */
  const own = <N extends FakeNode>(n: N): N => {
    n.context = ctx;
    return n;
  };

  const ctx: FakeAudioContext = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 48000,
    destination: null as unknown as FakeNode,
    // A closed context rejects all three and stays closed; `_setState` is the
    // test hook that can still move it.
    async resume() { refuseClosed('resume'); ctx._setState('running'); },
    async suspend() { refuseClosed('suspend'); ctx._setState('suspended'); },
    async close() { refuseClosed('close'); ctx._setState('closed'); },
    addEventListener(_type, fn) { listeners.add(fn); },
    removeEventListener(_type, fn) { listeners.delete(fn); },
    createGain: () => own(node('gain', { gain: param(1) })),
    createStereoPanner: () => own(node('panner', { pan: param(0) })),
    createAnalyser: () => own(createFakeAnalyser(() => ctx._analyserBytes, () => ctx._analyserFloats)),
    createBufferSource() {
      const s = own(createFakeBufferSource(now));
      sources.push(s);
      return s;
    },
    createOscillator() {
      const o = own(createFakeOscillator(now));
      oscillators.push(o);
      return o;
    },
    createPeriodicWave: (real, imag) => ({ real, imag }),
    createBiquadFilter() {
      const f = own(node('biquad', {
        type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0), detune: param(0),
      }));
      filters.push(f);
      return f;
    },
    createConvolver() {
      const c = own(node('convolver', { normalize: true } as { buffer: unknown; normalize: boolean }));
      // A real convolver refuses a buffer at another sample rate than its context's.
      let buffer: unknown = null;
      Object.defineProperty(c, 'buffer', {
        enumerable: true,
        get: () => buffer,
        set(b: { sampleRate?: number; numberOfChannels?: number } | null) {
          if (b && b.sampleRate !== ctx.sampleRate) {
            throw new Error(`NotSupportedError: a ${b.sampleRate} Hz buffer on a ${ctx.sampleRate} Hz convolver`);
          }
          // And one of any channel count but 1, 2 or 4.
          if (b && b.numberOfChannels !== undefined && ![1, 2, 4].includes(b.numberOfChannels)) {
            throw new Error(`NotSupportedError: a ${b.numberOfChannels}-channel buffer on a convolver`);
          }
          buffer = b;
        },
      });
      return c;
    },
    createDelay: (maxDelayTime = 1) => own(node('delay', { delayTime: param(0), maxDelayTime })),
    createDynamicsCompressor: () => own(node('compressor', {
      threshold: param(-24), knee: param(30), ratio: param(12),
      attack: param(0.003), release: param(0.25),
    })),
    createMediaElementSource(element) {
      if (routed.has(element)) {
        throw new Error('InvalidStateError: the element already has a MediaElementAudioSourceNode');
      }
      routed.add(element);
      return own(node('mediaSource', { mediaElement: element, numberOfInputs: 0 }));
    },
    createBuffer(channels, length, sampleRate) {
      const buffer = createFakeBuffer(channels, length, sampleRate);
      buffers.push(buffer);
      return buffer;
    },
    async decodeAudioData() { return { duration: 1 }; },
    // `onended` fires from the clock, never from inside `start`/`stop`: a real
    // implementation queues it as a task, and firing it synchronously would
    // re-enter whatever called `stop`.
    _advance(ms) {
      if (ctx.state !== 'running') return;
      ctx.currentTime += ms / 1000;
      for (const s of [...sources, ...oscillators]) {
        if (dueToEnd(s, ctx.currentTime)) ctx._end(s);
      }
    },
    _end(source) {
      if (source.ended) return;
      source.ended = true;
      source.onended?.();
    },
    _setState(state) {
      if (ctx.state === state) return;
      ctx.state = state;
      for (const fn of [...listeners]) fn();
    },
    _sources: sources,
    _oscillators: oscillators,
    _filters: filters,
    _buffers: buffers,
    _listenerCount: () => listeners.size,
    _analyserBytes: (i, length) => Math.round((255 * i) / length),
    _analyserFloats: null,
  };
  ctx.destination = own(node('destination', { numberOfOutputs: 0 }));
  return ctx;
}

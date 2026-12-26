import { frameAt } from '../frames';
import { createNoiseKernel, createNoteKernel, type VoiceKernel } from '../voiceKernel';
import type { FromProcessor, ToProcessor, VoiceProcessorOptions } from './protocol';
import { createVoiceGuard, type GuardedVoice } from './voiceGuard';

/**
 * Kernels mixed onto one stereo bus from posted events: the inside of the
 * voice processor, kept apart from `AudioWorkletProcessor` so it runs without
 * one. Each voice is panned the way a `StereoPannerNode` pans a mono source,
 * then scaled by its level — the order a node voice's chain applies them in.
 */
export interface VoiceMixer {
  /** Apply an event at `frame`, the first frame of the next block. Returns
   *  what to answer it with, if anything. */
  receive(event: ToProcessor, frame: number): FromProcessor | undefined;
  /** Add every voice's samples for the block starting at `frame` into `left`
   *  and `right`. Returns the ids of voices that ended in it, in an array the
   *  next call reuses. */
  render(left: Float32Array, right: Float32Array, frame: number): readonly number[];
  /** Voices the last block started past the limit: see `VoiceGuard.over`. */
  readonly over: readonly number[];
  /** Those of the last block's ended voices that were cut before their first sample. Reused by the next call. */
  readonly unheard: readonly number[];
  /** Voices started or waiting to start. */
  size(): number;
}

interface Voice extends GuardedVoice {
  readonly kernel: VoiceKernel;
  /** Its explicit stop, and the engine's cut: kept apart, so neither undoes the other. */
  halt: number;
  cut: number;
  pan: number;
  from: number;
  rampStart: number;
  rampEnd: number;
}

const levelAt = (v: Voice, frame: number): number => {
  if (frame >= v.rampEnd) return v.to;
  if (frame <= v.rampStart) return v.from;
  return v.from + ((v.to - v.from) * (frame - v.rampStart)) / (v.rampEnd - v.rampStart);
};

/** Without `options`, a mixer with no voice limit. */
export function createVoiceMixer(
  sampleRate: number,
  { limit, steal }: VoiceProcessorOptions = { limit: Infinity, steal: 'oldest' },
): VoiceMixer {
  const byId = new Map<number, Voice>();
  // The same voices, for `render`: walking a Map allocates on every block.
  const voices: Voice[] = [];
  const guard = createVoiceGuard(limit, steal);
  const ended: number[] = [];
  const unheard: number[] = [];
  let scratch = new Float32Array(128);
  const frameOf = (seconds: number): number => frameAt(seconds, sampleRate);

  const add = (id: number, kernel: VoiceKernel, at: number, level: number, pan: number): void => {
    const voice: Voice = {
      id, kernel, at, start: frameOf(at), stop: Infinity, taken: Infinity, halt: Infinity, cut: Infinity,
      begin: -1, order: 0, releasing: false, pan,
      from: level, to: level, rampStart: 0, rampEnd: 0,
    };
    byId.set(id, voice);
    voices.push(voice);
    guard.booked(voice.start);
  };

  return {
    receive(event, frame) {
      if (event.kind === 'note' || event.kind === 'noise') {
        const kernel = event.kind === 'note'
          ? createNoteKernel(event.patch, sampleRate)
          : createNoiseKernel(event.patch, sampleRate, () => event.seed);
        kernel.retune(event.rate, event.detune);
        add(event.id, kernel, event.at, event.level, event.pan);
        return undefined;
      }
      if (event.kind === 'dispose') {
        byId.clear();
        voices.length = 0;
        guard.clear();
        return undefined;
      }
      if (event.kind === 'hold') {
        guard.hold(event.id, frameOf(event.at), frameOf(event.until));
        return undefined;
      }
      if (event.kind === 'free') {
        guard.free(event.id);
        return undefined;
      }
      const v = byId.get(event.id);
      if (!v) return undefined;
      if (event.kind === 'level') {
        v.from = levelAt(v, frame);
        v.to = event.value;
        v.rampStart = frame;
        v.rampEnd = Math.max(frame, event.end > 0 ? frameOf(event.end) : frame);
      } else if (event.kind === 'pan') {
        v.pan = event.value;
      } else if (event.kind === 'retune') {
        v.kernel.retune(event.rate, event.detune);
      } else if (event.kind === 'release') {
        v.releasing = true;
        v.kernel.release();
      } else if (event.kind === 'stop') {
        v.halt = Math.max(frame, frameOf(event.at));
        v.stop = Math.min(v.halt, v.cut, v.taken);
      } else {
        const thief = event.by === undefined ? undefined : byId.get(event.by);
        // Begun, or begun and already over: the guard has made its room.
        if (event.at !== null && event.by !== undefined && (!thief || thief.begin >= 0)) {
          // It replaces any cut before, as every cut does, though this one is not taken.
          v.cut = Infinity;
          v.stop = Math.min(v.halt, v.taken);
          return { kind: 'kept', id: v.id, by: event.by, at: event.at };
        }
        v.cut = event.at === null ? Infinity : Math.max(frame, frameOf(event.at));
        v.stop = Math.min(v.halt, v.cut, v.taken);
      }
      return undefined;
    },

    render(left, right, frame) {
      const n = left.length;
      if (scratch.length < n) scratch = new Float32Array(n);
      if (ended.length > 0) ended.length = 0;
      if (unheard.length > 0) unheard.length = 0;
      guard.begin(voices, frame, n);
      let kept = 0;
      for (const v of voices) {
        const from = Math.max(0, v.start - frame);
        const to = Math.min(n, v.stop - frame);
        let alive = true;
        if (from < to) {
          scratch.fill(0, from, to);
          alive = v.kernel.render(scratch, from, to);
          // Equal power, as a StereoPannerNode pans one channel.
          const x = ((Math.min(1, Math.max(-1, v.pan)) + 1) * Math.PI) / 4;
          const gl = Math.cos(x);
          const gr = Math.sin(x);
          for (let i = from; i < to; i += 1) {
            const s = scratch[i] * levelAt(v, frame + i);
            left[i] += s * gl;
            right[i] += s * gr;
          }
        }
        if (!alive || v.stop <= frame + n) {
          byId.delete(v.id);
          ended.push(v.id);
          // Stopped on or before the frame it was to begin on: a steal on its first frame, or a stop before it.
          if (v.stop <= (v.begin >= 0 ? v.begin : v.start)) unheard.push(v.id);
        } else {
          voices[kept] = v;
          kept += 1;
        }
      }
      if (kept < voices.length) voices.length = kept;
      return ended;
    },

    over: guard.over,
    unheard,
    size: () => voices.length,
  };
}

/** What the processor posts for voice `id`, which the last `render` of `mixer` ended. */
export function endedMessage(mixer: VoiceMixer, id: number): FromProcessor {
  return mixer.unheard.includes(id) ? { kind: 'ended', id, unheard: true } : { kind: 'ended', id };
}

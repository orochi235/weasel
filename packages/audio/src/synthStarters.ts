import { resolveEnvelope, type Envelope } from './envelope';
import { periodicWave } from './periodicWave';
import { sourceGroup, type LiveVoice, type SourceLike, type Starter } from './liveVoice';
import {
  envelopeOnParam, noiseBuffer, noiseStartSample, ownNoise, ownNote, voiceFilter, type OwnedNote, type ResolvedNote,
} from './synthVoice';
import type { Inharmonic, NoiseOptions, NoteOptions, VoiceFilter, Waveform } from './types';

/** How `playNote` and `playNoise` make their nodes. */
export interface SynthStarters {
  /** Throws on a bad pitch, wave, partial, glide, envelope, filter or duration, at the call rather
   *  than when it comes due. */
  note(note: NoteOptions): Starter;
  /** Throws on a bad color, envelope, filter or duration, as `note` does. */
  noise(noise: NoiseOptions): Starter;
}

/**
 * What every synth voice shares once its sources exist: sources → optional
 * filter → envelope gain → the voice's chain, the envelopes on both, the stop
 * at the end of the release, and the note-off. `make` builds and starts the
 * sources at `t0`, connected into the node it is handed.
 */
function synthStart(
  ctx: BaseAudioContext,
  voice: LiveVoice,
  whenMs: number,
  patch: { envelope?: Envelope; filter?: VoiceFilter; duration?: number },
  make: (t0: number, into: AudioNode) => { nodes: AudioScheduledSourceNode[]; retune: () => void },
): SourceLike {
  // Late, from now: its envelope and gate in the past would start it at the sustain and cut it short.
  const t0 = Math.max(whenMs / 1000, ctx.currentTime);
  const env = resolveEnvelope(patch.envelope);
  const gate = patch.duration;
  // Its own gain, not the chain's: `setGain` and a fade cancel whatever is
  // scheduled on the chain's gain, and would take the envelope with it.
  const shaper = ctx.createGain();
  const amp = envelopeOnParam(shaper.gain, env, gate, t0, (v) => v);
  const filter = patch.filter ? voiceFilter(ctx, patch.filter, gate, t0) : null;
  filter?.node.connect(shaper);
  shaper.connect(voice.out!.input!);
  voice.env = shaper;

  const { nodes, retune } = make(t0, filter?.node ?? shaper);
  voice.retune = retune;
  retune();
  // Oscillators never end by themselves: the engine writes the voice's end to them as a stop (`settle`).
  voice.endsItself = false;
  voice.release = () => {
    const at = Math.max(ctx.currentTime, t0);
    // Already past its gate: the release is running and its end is known.
    if (gate !== undefined && (at - t0) * 1000 >= gate) return;
    amp.release(at);
    filter?.release(at);
    voice.ends = at * 1000 + env.release;
  };
  if (gate !== undefined) voice.ends = t0 * 1000 + gate + env.release;
  return nodes.length === 1 ? nodes[0] : sourceGroup(nodes);
}

/** A note's oscillators, started at `t0` into `into`: one with the note's
 *  wave, or one sine per partial of an inharmonic wave. */
function noteOscillators(
  ctx: BaseAudioContext,
  note: OwnedNote,
  { from, glideTo, partials }: ResolvedNote,
  applyWave: (osc: OscillatorNode, wave: Exclude<Waveform, Inharmonic>) => void,
  t0: number,
  into: AudioNode,
): OscillatorNode[] {
  const wave = note.wave ?? 'sine';
  const tone = (ratio: number): OscillatorNode => {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from * ratio, t0);
    const { glide } = note;
    if (glideTo !== undefined && glide) {
      const end = t0 + (glide.ms ?? note.duration ?? 100) / 1000;
      if (glide.curve === 'linear') osc.frequency.linearRampToValueAtTime(glideTo * ratio, end);
      else osc.frequency.exponentialRampToValueAtTime(glideTo * ratio, end);
    }
    return osc;
  };
  let oscs: OscillatorNode[];
  if (partials) {
    // Sines summed by hand: a PeriodicWave can only hold whole-number partials.
    oscs = partials.map((p) => {
      const osc = tone(p.ratio);
      const level = ctx.createGain();
      level.gain.setValueAtTime(p.gain, t0);
      if (p.decay !== undefined) level.gain.setTargetAtTime(0, t0, p.decay / 1000);
      osc.connect(level);
      level.connect(into);
      return osc;
    });
  } else {
    const osc = tone(1);
    applyWave(osc, wave as Exclude<Waveform, Inharmonic>);
    osc.connect(into);
    oscs = [osc];
  }
  for (const osc of oscs) osc.start(t0);
  return oscs;
}

export function createSynthStarters(ctx: BaseAudioContext, random: () => number): SynthStarters {
  const applyWave = (osc: OscillatorNode, wave: Exclude<Waveform, Inharmonic>): void => {
    if (typeof wave === 'string') {
      osc.type = wave;
      return;
    }
    osc.setPeriodicWave(periodicWave(ctx, wave));
  };

  return {
    // Each reads only what it owns from the call, so an edit to the caller's object before the voice starts
    // reaches nothing that was checked.
    note(note) {
      const { patch, resolved } = ownNote(note);
      return {
        ready: () => true,
        start: (voice, whenMs) => synthStart(ctx, voice, whenMs, patch, (t0, into) => {
          const oscs = noteOscillators(ctx, patch, resolved, applyWave, t0, into);
          return {
            nodes: oscs,
            retune: () => {
              for (const osc of oscs) osc.detune.value = voice.detune + 1200 * Math.log2(voice.rate);
            },
          };
        }),
      };
    },

    noise(noise) {
      const patch = ownNoise(noise);
      // A random point in the loop, so two hits in a row are not the same hit. Drawn here, before the voice
      // launches: a `random` that disposes the engine is then seen by `launch`, not met with a half-built voice.
      const seed = random();
      return {
        ready: () => true,
        start: (voice, whenMs) => {
          // Before `synthStart` reads the clock: a cold buffer takes time to make, which must not come out of the
          // attack or the gate.
          const buffer = noiseBuffer(ctx, patch.noise);
          return synthStart(ctx, voice, whenMs, patch, (t0, into) => {
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.loop = true;
            source.connect(into);
            source.start(t0, noiseStartSample(seed, buffer.length) / buffer.sampleRate);
            return {
              nodes: [source],
              retune: () => {
                source.playbackRate.value = voice.rate;
                source.detune.value = voice.detune;
              },
            };
          });
        },
      };
    },
  };
}

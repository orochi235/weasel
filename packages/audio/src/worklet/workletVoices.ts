import type { Booking, LiveVoice, Slots, SourceLike, Starter } from '../liveVoice';
import { ownNoise, ownNote } from '../synthVoice';
import type { NoiseOptions, NoteOptions } from '../types';
import type { VoiceOut } from '../voiceChains';
import type { StealPolicy } from '../voicePool';
import { loadVoiceProcessor } from './loadVoiceProcessor';
import { VOICE_PROCESSOR, type FromProcessor, type ToProcessor, type VoiceProcessorOptions } from './protocol';

/** Synth voices rendered by the voice processor, one processor per bus. */
export interface WorkletVoices {
  /** True once the processor has loaded into the context. */
  ready(): boolean;
  /** Settles once the processor has loaded, or has failed to. */
  loaded: Promise<void>;
  note(note: NoteOptions): Starter;
  noise(noise: NoiseOptions): Starter;
  dispose(): void;
}

/** What {@link createWorkletVoices} needs of the engine. */
export interface WorkletVoicesDeps {
  busInput(bus: string): AudioNode;
  random(): number;
  /** A bus's slots, whose limit its processor holds too. */
  slots(bus: string): Slots;
  steal: StealPolicy;
  /** The processor started `voice` past the limit. */
  over(voice: LiveVoice): void;
  /** The processor did not carry out a steal of `voice`. */
  kept(voice: LiveVoice): void;
}

/** What a voice's events are sent to, and the voices waiting on its `ended`. */
interface Bus {
  node: AudioWorkletNode;
  booked: Map<number, { voice: LiveVoice; source: WorkletSource }>;
}

type WorkletSource = SourceLike & { end(unheard?: boolean): void };

/** A booked voice as a source: `stop` posts the stop, and the processor's
 *  `ended` is its `onended`, however early that comes. */
function workletSource(post: (event: ToProcessor) => void, id: number): WorkletSource {
  let onended: SourceLike['onended'] = null;
  let ended = false;
  let unheard = false;
  const fire = (): void => { (onended as (() => void) | null)?.(); };
  return {
    get ended() { return ended; },
    get unheard() { return unheard; },
    get onended() { return onended; },
    set onended(fn) {
      onended = fn;
      if (ended) queueMicrotask(fire);
    },
    stop(when?: number) { post({ kind: 'stop', id, at: when ?? 0 }); },
    cede(when, by) { post({ kind: 'stop', id, at: when, by }); },
    disconnect() {},
    // Queued, as a source node's `onended` is: `dispose` ends every voice from inside the engine's teardown.
    end(cut = false) {
      if (ended) return;
      ended = true;
      unheard = cut;
      queueMicrotask(fire);
    },
  };
}

/** The voice's level and pan, sent to the processor rather than set on a node. */
function workletOut(ctx: BaseAudioContext, post: (event: ToProcessor) => void, id: number): VoiceOut {
  return {
    input: null,
    level(value, rampMs) {
      post({ kind: 'level', id, value, end: rampMs && rampMs > 0 ? ctx.currentTime + rampMs / 1000 : 0 });
    },
    pan(value) { post({ kind: 'pan', id, value }); },
    free() {},
    abandon() {},
  };
}

/** Keep a bus's processor told of the slots its node voices hold, those held already included. */
function watchSlots(slots: Slots, post: (event: ToProcessor) => void): void {
  slots.watch = {
    hold(voice) { post({ kind: 'hold', id: voice.id, at: voice.when / 1000, until: voice.until / 1000 }); },
    free(voice) { post({ kind: 'free', id: voice.id }); },
  };
  for (const voice of slots.byToken.values()) if (!voice.remote) slots.watch.hold(voice);
}

export function createWorkletVoices(ctx: BaseAudioContext, deps: WorkletVoicesDeps): WorkletVoices {
  let ready = false;
  const loaded = loadVoiceProcessor(ctx).then(
    () => { ready = true; },
    (err: unknown) => {
      console.warn(`@weasel-js/audio: the voice worklet did not load, so synth voices stay on nodes — ${String(err)}`);
    },
  );
  const buses = new Map<string, Bus>();

  const ensureBus = (name: string): Bus => {
    let bus = buses.get(name);
    if (!bus) {
      const slots = deps.slots(name);
      const node = new AudioWorkletNode(ctx, VOICE_PROCESSOR, {
        numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2],
        processorOptions: { limit: slots.limit, steal: deps.steal } satisfies VoiceProcessorOptions,
      });
      const booked: Bus['booked'] = new Map();
      node.port.onmessage = (e: MessageEvent<FromProcessor>) => {
        const { kind, id } = e.data;
        const entry = booked.get(id);
        if (!entry) return;
        if (kind === 'over') deps.over(entry.voice);
        else if (kind === 'kept') deps.kept(entry.voice);
        else {
          booked.delete(id);
          entry.source.end(e.data.unheard === true);
        }
      };
      try {
        node.connect(deps.busInput(name));
        watchSlots(slots, (event) => { node.port.postMessage(event); });
      } catch (err) {
        // No half-made bus: the next voice tries afresh, and the slots tell nothing to a node that is gone.
        slots.watch = undefined;
        node.port.onmessage = null;
        node.disconnect();
        throw err;
      }
      bus = { node, booked };
      buses.set(name, bus);
    }
    return bus;
  };

  /** A starter that posts the voice when it is played and hands over its
   *  source when the scheduler fires. */
  const starter = (
    event: (voice: LiveVoice, at: number, level: number, pan: number) => ToProcessor,
  ): Starter => {
    let source: WorkletSource | null = null;
    let post: (e: ToProcessor) => void = () => {};
    return {
      ready: () => true,
      book(voice, at) {
        // Everything that can throw, before the engine claims a slot and posts a steal.
        const bus = ensureBus(at.bus);
        const first = event(voice, at.when / 1000, at.level, at.pan);
        const commit = (): Booking => {
          post = (e) => { bus.node.port.postMessage(e); };
          post(first);
          source = workletSource(post, voice.id);
          bus.booked.set(voice.id, { voice, source });
          voice.retune = () => { post({ kind: 'retune', id: voice.id, rate: voice.rate, detune: voice.detune }); };
          return {
            out: workletOut(ctx, post, voice.id),
            cancel: () => {
              post({ kind: 'stop', id: voice.id, at: 0 });
              // Nothing waits on the `ended` of a voice that never started, and a suspended context may not send it.
              bus.booked.delete(voice.id);
            },
          };
        };
        return { commit };
      },
      start(voice) {
        voice.release = () => { post({ kind: 'release', id: voice.id }); };
        return source!;
      },
    };
  };

  return {
    ready: () => ready,
    loaded,
    note(note) {
      const { patch } = ownNote(note);
      return starter((voice, at, level, pan) => ({
        kind: 'note', id: voice.id, at, level, pan, rate: voice.rate, detune: voice.detune, patch,
      }));
    },
    noise(noise) {
      const patch = ownNoise(noise);
      return starter((voice, at, level, pan) => ({
        kind: 'noise', id: voice.id, at, level, pan, rate: voice.rate, detune: voice.detune, patch,
        // A random point in the loop, so two hits in a row are not the same hit.
        seed: deps.random(),
      }));
    },
    dispose() {
      for (const [name, bus] of buses) {
        deps.slots(name).watch = undefined;
        bus.node.port.postMessage({ kind: 'dispose' } satisfies ToProcessor);
        bus.node.port.onmessage = null;
        bus.node.disconnect();
        // The processor's `ended` can no longer arrive, so every voice ends here.
        for (const { source } of bus.booked.values()) source.end();
        bus.booked.clear();
      }
      buses.clear();
    },
  };
}

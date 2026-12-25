/**
 * The voice processor's entry point. It runs in an `AudioWorkletGlobalScope`,
 * which cannot import the package, so `scripts/gen-worklet.mjs` bundles this
 * file and what it imports into `voiceProcessor.gen.ts` as source text.
 */
import type { FromProcessor, ToProcessor, VoiceProcessorOptions } from './protocol';
import { VOICE_PROCESSOR } from './protocol';
import { createVoiceMixer, endedMessage, type VoiceMixer } from './voiceMixer';

declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new (options: { processorOptions: VoiceProcessorOptions }) => AudioWorkletProcessor): void;

class VoiceProcessor extends AudioWorkletProcessor {
  private readonly mixer: VoiceMixer;
  private disposed = false;

  constructor(options: { processorOptions?: VoiceProcessorOptions }) {
    super();
    this.mixer = createVoiceMixer(sampleRate, options.processorOptions);
    this.port.onmessage = (e: MessageEvent<ToProcessor>) => {
      if (e.data.kind === 'dispose') this.disposed = true;
      const answer = this.mixer.receive(e.data, currentFrame);
      if (answer) this.port.postMessage(answer);
    };
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    if (this.disposed) return false;
    const [left, right] = outputs[0];
    for (const id of this.mixer.render(left, right ?? new Float32Array(left.length), currentFrame)) {
      this.port.postMessage(endedMessage(this.mixer, id));
    }
    // After the ends, so the engine counts what is left.
    for (const id of this.mixer.over) this.port.postMessage({ kind: 'over', id } satisfies FromProcessor);
    return true;
  }
}

// A second engine on the same context loads the module again, and a name can
// be registered once per scope.
try {
  registerProcessor(VOICE_PROCESSOR, VoiceProcessor);
} catch { /* already registered */ }

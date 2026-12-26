import type { KernelNoise, KernelNote } from '../voiceKernel';
import type { StealPolicy } from '../voicePool';

/** The name the voice processor registers under in an `AudioWorkletGlobalScope`. */
export const VOICE_PROCESSOR = 'weasel-voices';

/** A voice processor's `processorOptions`: the bus's voice limit, and whom it steals at it. */
export interface VoiceProcessorOptions {
  limit: number;
  steal: StealPolicy;
}

/** What a voice starts with. Times are context seconds. */
interface VoiceStart {
  id: number;
  /** When the voice's first sample sounds. */
  at: number;
  level: number;
  pan: number;
  rate: number;
  detune: number;
}

/** What the engine posts to a bus's voice processor. Every time is context
 *  seconds, and one already past applies at the next render quantum. */
export type ToProcessor =
  | (VoiceStart & { kind: 'note'; patch: KernelNote })
  | (VoiceStart & { kind: 'noise'; patch: KernelNoise; seed: number })
  /** `end` 0 sets the level at once; otherwise it ramps there linearly, from
   *  wherever it is, by `end` — what `writeParam` does to a gain. */
  | { kind: 'level'; id: number; value: number; end: number }
  | { kind: 'pan'; id: number; value: number }
  | { kind: 'retune'; id: number; rate: number; detune: number }
  | { kind: 'release'; id: number }
  /** Silence the voice at `at`, or before it starts if that is earlier: a fade's end, or a stop. A later stop
   *  replaces it; it leaves a cut alone. */
  | { kind: 'stop'; id: number; at: number }
  /** Cut the voice at `at` for another to take its place, replacing any cut before; `at` null withdraws the cut.
   *  `by` is the worklet voice stealing it: if that one has already started, the processor made room for it then,
   *  and answers `kept` instead. The voice ends at the earlier of its stop and its cut. */
  | { kind: 'cut'; id: number; at: number | null; by?: number }
  /** A node voice holds one of the bus's slots from `at` to `until`, `Infinity`
   *  when its end is not known. Sent again when either changes. */
  | { kind: 'hold'; id: number; at: number; until: number }
  /** A node voice gave its slot up. */
  | { kind: 'free'; id: number }
  | { kind: 'dispose' };

/** What a voice processor posts back about voice `id`. */
export type FromProcessor =
  /** It has stopped making sound, for good: it played out, reached its stop,
   *  or was stolen as another started. `unheard` when it was cut before its
   *  first sample, which the engine reports as a drop rather than an end. */
  | { kind: 'ended'; id: number; unheard?: true }
  /** It started past the voice limit, because node voices fill the bus and
   *  only the main thread can stop one. */
  | { kind: 'over'; id: number }
  /** A steal posted for it came too late to be needed, and it plays on. `by` and `at` echo the cut it answers, so an
   *  answer that arrives after the engine has posted another cut is told apart from one about that cut. */
  | { kind: 'kept'; id: number; by: number; at: number };

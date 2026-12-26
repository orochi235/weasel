import type { SpatialPoint } from './spatialize';
import type { PlayOptions, VoiceDropReason } from './types';
import type { StealPolicy, VoicePool } from './voicePool';
import type { VoiceOut } from './voiceChains';

/** A voice pool and its token index. Tokens restart at 1 in every pool, so the
 *  index has to be per pool — keyed by bus name, a shared pool would look a
 *  steal victim up under the wrong name and silently never tear it down. */
export interface Slots {
  /** Numbers the seated voices. Which of them sound, and who is cut for whom, is decided over their intervals, not
   *  by the pool's count: see `voiceSlots`. */
  pool: VoicePool;
  /** The bus's voice limit, and whom it steals at it. */
  limit: number;
  steal: StealPolicy;
  /** The context's clock, engine ms. */
  clock(): number;
  byToken: Map<number, LiveVoice>;
  /** Set while the steals are being decided again, and when something asked for that meanwhile. */
  planning: boolean;
  dirty: boolean;
  /** Set while the bus has a voice processor, which holds the same limit and
   *  has to know which slots node voices hold. */
  watch?: SlotWatch;
}

/** Told when a node voice takes a slot, when the end it expects moves, and when it gives the slot up. */
export interface SlotWatch {
  hold(voice: LiveVoice): void;
  free(voice: LiveVoice): void;
}

/** What `play` and `playNote` share apart from the node they make. */
export type VoiceOptions = Omit<PlayOptions, 'loop'>;

/** What a voice plays through: a scheduled source node, or a stand-in with
 *  the same end-of-life contract — `onended` fires asynchronously, once. */
export type SourceLike = Pick<AudioScheduledSourceNode, 'onended' | 'stop' | 'disconnect'> & {
  /** Whether a booked worklet voice has already finished on the audio thread. */
  readonly ended?: boolean;
  /** Whether it was never heard: it finished cut before its first sample, or a media element's playback never began.
   *  `'failed'` when it could not start at all (an element refused to play or errored before it began), so the voice
   *  is dropped as `'failed'` rather than `'stopped'`. */
  readonly unheard?: boolean | 'failed';
  /** Withdraw a stop written earlier, so the source plays on to its own end. A source without it takes a stop far
   *  past any clock instead, as a source node needs. */
  unstop?(): void;
  /** A worklet voice's steal cut, kept apart from its `stop`: cut at `when` for voice `by` (a worklet voice, which
   *  if already started means the processor made room for it and plays this one on), or `when` null to withdraw it. */
  cut?(when: number | null, by?: number): void;
};

/** Several sources stopped together, as one: the first carries `onended`. */
export const sourceGroup = (nodes: AudioScheduledSourceNode[]): SourceLike => ({
  get onended() { return nodes[0].onended; },
  set onended(fn) { nodes[0].onended = fn; },
  stop(when?: number) {
    for (const n of nodes) {
      try { n.stop(when); } catch { /* not started, or already stopped */ }
    }
  },
  disconnect() { for (const n of nodes) n.disconnect(); },
});

/** How one kind of voice makes its node. */
export interface Starter {
  /** False drops the voice when it comes due. */
  ready(): boolean;
  /** Build the node, connect it into `voice.out.input`, and start it at
   *  `when`, engine ms. A booked voice's source already exists: this hands it over. */
  start(voice: LiveVoice, when: number): SourceLike;
  /**
   * For a voice whose samples are made off the main thread: hand it over at
   * the call rather than when the scheduler fires, so a stall between the two
   * cannot delay it. Does all that can fail (the bus's processor, the event) and
   * posts nothing; `commit` posts it, and returns the voice's output in place of
   * a node chain and what cancels it if it is torn down before it starts. A slot
   * is claimed between the two, so a booking that throws has stolen no one.
   */
  book?(voice: LiveVoice, at: { bus: string; when: number; level: number; pan: number }): { commit(): Booking };
}

/** What a committed `Starter.book` returns. */
export interface Booking {
  out: VoiceOut;
  cancel(): void;
}

export interface LiveVoice {
  id: number;
  slots: Slots;
  /** Rendered by a voice processor, rather than on nodes. */
  readonly remote: boolean;
  /** Null until the scheduler fires it: a voice booked seconds out must not
   *  hold a slot, and must not be an eviction candidate, while silent. */
  slot: number | null;
  token: number;
  key?: string;
  onDrop?: (reason: VoiceDropReason) => void;
  onDone?: () => void;
  /** Set once `onDone` or `onDrop` has been called: a voice reports one of them, once. */
  reported: boolean;
  /** Why it was torn down while it may have been heard, for `onended` to report if the final evidence says it was
   *  not; null until then. */
  endReason: VoiceDropReason | null;
  source: SourceLike | null;
  /** A synth voice's envelope gain, between its sources and the chain. */
  env: GainNode | null;
  /** Writes `rate` and `detune` to the node, once there is one: told which of them a call changed, or nothing at the
   *  start. A stream writes only its rate, and only when that is what changed, since detune does nothing on it. */
  retune: ((change?: 'rate' | 'detune') => void) | null;
  /** A synth voice's note-off. Null for a buffer voice, and until it starts. */
  release: (() => void) | null;
  releasing: boolean;
  /** Null for a queued node voice and after teardown, when its chain can be reused. */
  out: VoiceOut | null;
  /** A booked voice's cancel, until it starts. */
  unbook: (() => void) | null;
  /** Drops its start from the scheduler's queue, until it starts. */
  unqueue: (() => void) | null;
  /** A booked voice's start, run ahead of the scheduler once the audio clock
   *  has passed its time: the processor is already playing it. */
  catchUp: (() => void) | null;
  /** When it sounds, engine ms. */
  when: number;
  /** Its own end, engine ms: where it plays out or its release does; `Infinity` while that is not known. */
  ends: number;
  /** Whether the source stops at `ends` by itself, as a buffer and a worklet voice do. A synth voice's oscillators
   *  do not, so its `ends` is written to them as a stop. */
  endsItself: boolean;
  /** Where `stop(fadeMs)` silences it, engine ms; `Infinity` with no fade. */
  fadeEnd: number;
  /** Where a later voice takes its place, and which: revocable until then (`voiceSlots`). */
  cut: { at: number; by: LiveVoice } | null;
  /** The stop and cut last written to the source, so `settle` writes only a change. */
  written: { stop: number; cut: { at: number; by: LiveVoice } | null };
  /** When it will have ended, engine ms: the least of `ends`, `fadeEnd` and the cut. Written only by `settle`. */
  until: number;
  baseGain: number;
  spatialGain: number;
  pan: number;
  rate: number;
  detune: number;
  /** Kept so `setListener` can re-spatialize a voice that is already playing. */
  position?: SpatialPoint;
  playing: boolean;
  canceled: boolean;
  /** `stop(fadeMs)` owns the output's level from here until the source ends. */
  fading: boolean;
  /** Context time a `setGain` ramp on the level ends at; 0 when none was asked for. */
  rampEnd: number;
  /** Where that ramp began, in context time, and the gain it began from: kept with no output yet, so a chain
   *  made later picks the ramp up where it has got to. */
  rampStart: number;
  rampFrom: number;
}

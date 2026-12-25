import type { VoiceKernel } from '../voiceKernel';
import { makeRoom, stealRank, type StealPolicy } from '../voicePool';

/** What the guard reads and writes of a voice in the mixer. Times are absolute frames but for `at`. */
export interface GuardedVoice {
  readonly id: number;
  readonly kernel: Pick<VoiceKernel, 'remaining'>;
  /** The start it was booked for, in context seconds: two voices on one frame can still differ by it. */
  readonly at: number;
  readonly start: number;
  /** The frame it stops at: the least of its explicit stop, the engine's cut and `taken`. */
  stop: number;
  /** The frame the guard cut it at, to make room; Infinity while it has not. */
  taken: number;
  /** The frame it began sounding; -1 while it waits. */
  begin: number;
  /** Its place in the order voices began. */
  order: number;
  /** The level it is at or ramping to. */
  to: number;
  releasing: boolean;
}

/**
 * Holds a bus to its voice limit as booked voices start, on the audio clock.
 *
 * The engine's pool picks a voice to steal ahead of a start whenever the main
 * thread runs in time, and posts the steal, so a start finds room and the guard
 * does nothing. When it did not run, the guard picks, by the same policy. It
 * looks only at a block a voice starts in, and allocates nothing in any other.
 */
export interface VoiceGuard {
  /** A voice was booked for frame `start`. */
  booked(start: number): void;
  /** A node voice holds a slot on this bus from `at` to `until`, in frames. */
  hold(id: number, at: number, until: number): void;
  free(id: number): void;
  clear(): void;
  /** Begin every voice due in the `n` frames from `frame`, cutting one that is
   *  sounding for each that starts on a full bus. */
  begin(voices: readonly GuardedVoice[], frame: number, n: number): void;
  /** Voices the last `begin` started past the limit, because node voices fill
   *  it and only the main thread can stop one. Reused by the next call. */
  readonly over: readonly number[];
}

const before = (a: GuardedVoice, b: GuardedVoice, frame: number): boolean => {
  const x = Math.max(a.start, frame);
  const y = Math.max(b.start, frame);
  if (x !== y) return x < y;
  return a.at !== b.at ? a.at < b.at : a.id < b.id;
};

export function createVoiceGuard(limit: number, steal: StealPolicy): VoiceGuard {
  const held = new Map<number, { at: number; until: number }>();
  const due: GuardedVoice[] = [];
  const over: number[] = [];
  let next = Infinity;
  let order = 0;

  // The instant `room` makes room at, and the frame the kernels have rendered to: read by the callbacks below,
  // which are made once so a start allocates nothing.
  let at = 0;
  let frame = 0;
  /** Whether a begun voice still sounds at `at`, given that the kernels have rendered up to `frame`. */
  const sounds = (v: GuardedVoice): boolean =>
    v.begin >= 0 && v.stop > at && Math.max(v.begin, frame) + v.kernel.remaining() > at;
  const rank = (v: GuardedVoice): number => stealRank(steal, v.at, v.to, v.releasing);
  const first = (a: GuardedVoice, b: GuardedVoice): boolean => a.order < b.order;
  const cut = (v: GuardedVoice): void => {
    v.taken = at;
    v.stop = Math.min(v.stop, at);
  };

  /** Cut begun voices at `at` until one more fits, by the rule the engine's slots use. False when node voices alone
   *  fill the bus. */
  const room = (voices: readonly GuardedVoice[]): boolean => {
    let fixed = 0;
    for (const h of held.values()) if (h.at <= at && h.until > at) fixed += 1;
    return makeRoom(voices, limit, fixed, sounds, rank, first, cut);
  };

  return {
    over,
    booked(start) { next = Math.min(next, start); },
    hold(id, at, until) { held.set(id, { at, until }); },
    free(id) { held.delete(id); },
    clear() {
      held.clear();
      next = Infinity;
    },
    begin(voices, from, n) {
      if (over.length > 0) over.length = 0;
      frame = from;
      if (next >= frame + n) return;
      next = Infinity;
      due.length = 0;
      for (const v of voices) {
        if (v.begin >= 0) continue;
        if (v.start >= frame + n) {
          next = Math.min(next, v.start);
          continue;
        }
        let i = due.length;
        for (; i > 0 && before(v, due[i - 1], frame); i -= 1) due[i] = due[i - 1];
        due[i] = v;
      }
      for (const v of due) {
        at = Math.max(v.start, frame);
        // Stopped before it starts, or with no length: it never sounds, so it takes no one's place.
        const silent = v.stop <= at || v.kernel.remaining() <= 0;
        if (!silent && !room(voices)) over.push(v.id);
        v.begin = at;
        v.order = order;
        order += 1;
      }
      due.length = 0;
    },
  };
}

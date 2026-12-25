import type { VoiceKernel } from '../voiceKernel';
import { stealRank, type StealPolicy } from '../voicePool';

/** What the guard reads and writes of a voice in the mixer. Times are absolute frames but for `at`. */
export interface GuardedVoice {
  readonly id: number;
  readonly kernel: Pick<VoiceKernel, 'remaining'>;
  /** The start it was booked for, in context seconds: two voices on one frame can still differ by it. */
  readonly at: number;
  readonly start: number;
  stop: number;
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

  /** Whether a begun voice still sounds at `at`, given that the kernels have rendered up to `frame`. */
  const sounds = (v: GuardedVoice, at: number, frame: number): boolean =>
    v.begin >= 0 && v.stop > at && Math.max(v.begin, frame) + v.kernel.remaining() > at;

  const score = (v: GuardedVoice): number => stealRank(steal, v.at, v.to, v.releasing);

  /** Cut begun voices at `at` until one more fits. False when node voices alone fill the bus. */
  const makeRoom = (voices: readonly GuardedVoice[], at: number, frame: number): boolean => {
    let count = 0;
    for (const h of held.values()) if (h.at <= at && h.until > at) count += 1;
    for (const v of voices) if (sounds(v, at, frame)) count += 1;
    for (; count >= limit; count -= 1) {
      let victim: GuardedVoice | null = null;
      for (const v of voices) {
        if (!sounds(v, at, frame)) continue;
        if (!victim || score(v) < score(victim) || (score(v) === score(victim) && v.order < victim.order)) victim = v;
      }
      if (!victim) return false;
      victim.stop = at;
    }
    return true;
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
    begin(voices, frame, n) {
      if (over.length > 0) over.length = 0;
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
        const at = Math.max(v.start, frame);
        // Stopped before it starts, or with no length: it never sounds, so it takes no one's place.
        const silent = v.stop <= at || v.kernel.remaining() <= 0;
        if (!silent && !makeRoom(voices, at, frame)) over.push(v.id);
        v.begin = at;
        v.order = order;
        order += 1;
      }
      due.length = 0;
    },
  };
}

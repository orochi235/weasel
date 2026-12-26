import { frameAt } from './frames';
import type { LiveVoice, Slots, SourceLike } from './liveVoice';
import type { VoiceDropReason } from './types';
import { reportDrop } from './voiceDrops';
import { claimSlot, freeSlot } from './voiceSlots';

/** Call `voice`'s `onDone`, or its `onDrop` with `reason` when it was never heard: the one report it makes, once. */
export function report(voice: LiveVoice, heard: boolean, reason: VoiceDropReason): void {
  if (voice.reported) return;
  voice.reported = true;
  if (heard) voice.onDone?.();
  else reportDrop(voice.onDrop, reason);
}

/** Whether `voice`'s cut falls on or before the frame it starts on at `sampleRate`, so it never sounds a sample. */
export function cutAtStart(voice: LiveVoice, sampleRate: number): boolean {
  return voice.cut !== null && frameAt(voice.cut.at / 1000, sampleRate) <= frameAt(voice.when / 1000, sampleRate);
}

/**
 * Whether `voice` has been heard, at engine time `now`: the one answer every path that ends a voice reports by. The
 * source's own word comes first (a stream whose playback has not begun, a worklet voice its processor cut before its
 * first sample), then a cut at or before its start, then the clock, which a releasing or fading voice has passed.
 */
export function heardOf(voice: LiveVoice, now: number, sampleRate: number): boolean {
  if (voice.source?.unheard) return false;
  if (cutAtStart(voice, sampleRate)) return false;
  return voice.canceled || now >= voice.when;
}

export function teardownVoice(voice: LiveVoice, reason: VoiceDropReason, live: Map<number, LiveVoice>): void {
  // First, and never at a call site: teardown is what makes a voice dead, and
  // a queued callback that outlives it must find it canceled. The steal path
  // has no other place to set this.
  voice.canceled = true;
  // A start booked far ahead would otherwise sit in the queue, holding the voice, until its time.
  voice.unqueue?.();
  voice.unqueue = null;
  // Its start, which holds the starter and its options: nothing may run it now.
  voice.catchUp = null;
  if (!voice.playing && voice.source === null) return;
  voice.playing = false;
  if (voice.source === null) {
    voice.unbook?.();
    report(voice, false, reason);
  }
  voice.unbook = null;
  if (voice.source) {
    try { voice.source.stop(); } catch { /* already stopped */ }
    voice.source.disconnect();
  }
  voice.source = null;
  voice.retune = null;
  voice.release = null;
  voice.env?.disconnect();
  voice.env = null;
  voice.out?.free();
  voice.out = null;
  live.delete(voice.id);
  freeSlot(voice);
}

/** How the engine's voices end: torn down, claimed into their bus's slots, and each reported once. */
export function createVoiceEnds(ctx: BaseAudioContext, live: Map<number, LiveVoice>) {
  /** Voices torn down while heard, their report left to a source's `onended`. */
  const ending = new Set<LiveVoice>();
  /** Booked worklet voices not yet started on the main thread, by bus: their processor may have started them. */
  const booked = new Map<Slots, Set<LiveVoice>>();
  const dropBooked = (voice: LiveVoice): void => { booked.get(voice.slots)?.delete(voice); };

  /** Seat every booked worklet voice on `slots`'s bus whose time has passed, in start order, ahead of `voice`'s claim:
   *  its processor started them, and a claim that cannot see them would hold the bus with them past its limit. */
  const seatDue = (slots: Slots, voice: LiveVoice): void => {
    const waiting = booked.get(slots);
    if (!waiting || waiting.size === 0) return;
    const now = ctx.currentTime * 1000;
    const due = [...waiting].filter((v) => v !== voice && v.when <= now).sort((a, b) => a.when - b.when || a.id - b.id);
    for (const v of due) {
      // Another voice's start, run inside this one's call: what it throws is reported, as a scheduler callback's is.
      try {
        v.catchUp?.();
      } catch (err) {
        console.error('@weasel-js/audio: a booked voice threw as it started', err);
      }
    }
  };
  const heard = (voice: LiveVoice): boolean => heardOf(voice, ctx.currentTime * 1000, ctx.sampleRate);
  const teardown = (voice: LiveVoice, reason: VoiceDropReason = 'stopped', verdict?: boolean): void => {
    const { source } = voice;
    if (source !== null) {
      // Not heard, and proven so now: dropped, as before it started. Otherwise its `onended` reports, from the final
      // evidence (a processor can still answer that it cut the voice before its first sample), with this reason.
      if (!(verdict ?? heard(voice))) {
        source.onended = null;
        report(voice, false, reason);
      } else {
        voice.endReason ??= reason;
        ending.add(voice);
      }
    }
    dropBooked(voice);
    teardownVoice(voice, reason, live);
  };
  const claim = (voice: LiveVoice): void => {
    seatDue(voice.slots, voice);
    claimSlot(voice, teardown);
  };
  const ended = (voice: LiveVoice, source: SourceLike): void => {
    // The final evidence: the source's own word, or a cut at its start; the clock has nothing to add once it has
    // ended. A voice torn down earlier left its reason.
    const heardIt = !source.unheard && !cutAtStart(voice, ctx.sampleRate);
    const reason = source.unheard === 'failed' ? 'failed' : voice.endReason ?? 'stopped';
    teardown(voice, reason, heardIt);
    ending.delete(voice);
    report(voice, heardIt, reason);
  };
  const end = (voice: LiveVoice, reason?: VoiceDropReason): void => {
    voice.catchUp?.();
    teardown(voice, reason);
  };
  /** A booked worklet voice waits here until it starts on the main thread. */
  const holdBooked = (voice: LiveVoice): void => {
    let waiting = booked.get(voice.slots);
    if (!waiting) booked.set(voice.slots, waiting = new Set());
    waiting.add(voice);
  };
  /** The context closed: every voice still waiting on its source's end was heard, by the evidence teardown had. */
  const closeEnding = (): void => {
    for (const voice of ending) report(voice, true, voice.endReason ?? 'stopped');
    ending.clear();
  };
  return { heard, teardown, claim, ended, end, dropBooked, holdBooked, closeEnding };
}

import { checkGain, checkParamValue, checkPoint, checkRate } from './param';
import type { Scheduler } from './scheduler';
import { copyPoint, type SpatialOptions, type SpatialPoint } from './spatialize';
import type { VoiceDropReason, VoiceHandle } from './types';
import type { ChainPool, VoiceOut } from './voiceChains';
import { reportDrop, type DropWarnings } from './voiceDrops';
import { createVoiceEnds } from './voiceEnd';
import { dropped, rampedGain, voiceHandle, type VoiceOps } from './voiceHandle';
import { createPlacement } from './voicePlace';
import type { LiveVoice, Slots, SourceLike, Starter, VoiceOptions } from './liveVoice';
import { admitSlot, freeSlot, readmitSlot, replanBus, settle, stealNode } from './voiceSlots';

/** Every voice the engine has booked or is playing, whatever makes its node. */
export interface Voices {
  /**
   * Everything a voice does apart from making its node: the lock and dispose
   * checks, the output, the booking, the stale-backlog check, the slot and any
   * steal, and the handle.
   */
  launch(common: VoiceOptions, starter: Starter): VoiceHandle;
  stopAll(reason: VoiceDropReason): void;
  /** The context closed: stop every voice, and end each one still waiting on a source's `onended`, which a closed
   *  context never delivers. */
  close(): void;
  /** Stop every voice booked under `key`. */
  cancelKey(key: string): void;
  /** Re-spatialize every voice with a position, after the listener moved. */
  respatialize(): void;
  /** A voice processor started `voice` past its bus's limit: stop a node voice to make up for it. */
  over(voice: LiveVoice): void;
  /** A voice processor did not carry out the steal of `voice` by voice `by` at `at`, context seconds. */
  kept(voice: LiveVoice, cut: { by: number; at: number }): void;
  /** Drop `voice` as `'failed'`: what was to play it is gone. */
  fail(voice: LiveVoice): void;
}

export interface VoicesDeps {
  ctx: BaseAudioContext;
  scheduler: Pick<Scheduler, 'schedule'>;
  chains: ChainPool;
  busInput(bus: string): AudioNode;
  requireSlots(bus: string): Slots;
  defaultBus: string;
  warn: DropWarnings;
  staleFloor(): number;
  disposed(): boolean;
  listener(): { at: SpatialPoint; opts: SpatialOptions };
}

/** The scheduler's half of a voice: it came due at `scheduledWhen`. */
function startVoice(
  voice: LiveVoice,
  starter: Starter,
  bookedAt: number,
  scheduledWhen: number,
  staleFloor: number,
  now: number,
  teardown: VoiceOps['teardown'],
  ended: (voice: LiveVoice, source: SourceLike) => void,
  claim: (voice: LiveVoice) => void,
  allocate: () => VoiceOut,
): void {
  // A source already: `catchUp` started it ahead of this pass.
  if (voice.canceled || voice.source !== null) return;
  // Came due while the context was suspended: starting it now would play
  // a backlog at once, which is what dropping a locked play avoids. A voice
  // played since the resume is no backlog, however early its `when`. Nor is a
  // booked voice: the audio thread holds it, and its clock stopped too.
  const booked = voice.unbook !== null;
  if (!booked && bookedAt < staleFloor && scheduledWhen < staleFloor) {
    teardown(voice, 'stale');
    return;
  }
  if (!starter.ready()) {
    teardown(voice, 'unready');
    return;
  }
  // A node voice dispatched late, after a stall, starts now, and 'oldest' ranks it by that. A booked voice's
  // processor started it on time.
  if (!booked && !voice.remote && scheduledWhen < now) voice.when = now;

  let source: SourceLike;
  try {
    voice.out ??= allocate();
    source = starter.start(voice, scheduledWhen);
  } catch (err) {
    // Not back to the idle chains: whatever the starter built before it threw is still wired into this one.
    voice.out?.abandon();
    voice.out = null;
    teardown(voice, 'failed');
    throw err;
  }
  voice.unbook = null;
  voice.catchUp = null;
  voice.source = source;
  settle(voice);
  source.onended = () => ended(voice, source);
  // Already ended on the worklet: it must not evict a sounding voice.
  if (source.ended) return;

  // The slot is taken here, not at booking time. A voice booked a bar out
  // would otherwise hold one while silent — and, its `startedAt` being in
  // the future, be the last thing the 'oldest' policy evicts, so booking
  // a bar of events would evict everything currently audible.
  // A worklet voice due at the call has its slot already, taken ahead of the post.
  if (voice.slot !== null) return;
  if (voice.remote && scheduledWhen <= now) admitSlot(voice);
  else claim(voice);
}

/** Throws on a number a voice could not play with. */
export function checkVoice(common: VoiceOptions): void {
  checkWhen(common.when);
  if (common.gain !== undefined) checkGain('voice', common.gain);
  checkRate('voice rate', common.rate);
  checkParamValue('voice detune', common.detune);
  checkParamValue('voice pan', common.pan);
  checkPoint('voice position', common.position);
}

/** Throws on a start time that could never come due. */
function checkWhen(when: number | undefined): void {
  if (when !== undefined && !Number.isFinite(when)) {
    throw new RangeError(`@weasel-js/audio: a voice starts at a finite time, not ${when}`);
  }
}

function newVoice(id: number, slots: Slots, common: VoiceOptions, remote: boolean, when: number): LiveVoice {
  return {
    id, slots, remote, slot: null, token: 0, key: common.cancelKey,
    // Read now: the caller may reuse and change its options object before the voice starts.
    onDrop: common.onDrop, onDone: common.onDone, reported: false, endReason: null,
    source: null, env: null, retune: null, release: null, releasing: false,
    out: null, unbook: null, unqueue: null, catchUp: null,
    when, ends: Infinity, endsItself: true, fadeEnd: Infinity, cut: null, written: { stop: Infinity, cut: null },
    until: Infinity, baseGain: common.gain ?? 1, spatialGain: 1, pan: common.pan ?? 0,
    rate: common.rate ?? 1, detune: common.detune ?? 0,
    // A copy, read again at the start and at every respatialize: the caller's object may move meanwhile.
    position: common.position && copyPoint(common.position),
    playing: true, canceled: false, fading: false, rampEnd: 0, rampStart: 0, rampFrom: common.gain ?? 1,
  };
}

/** Post a worklet voice to its processor. One due now takes its slot between preparing and posting: after
 *  what can fail, so a booking that throws has stolen no one, and before the post, so the steal reaches the
 *  processor ahead of the voice and it starts with the room made. */
function bookVoice(
  voice: LiveVoice,
  book: NonNullable<Starter['book']>,
  bus: string,
  spatial: { gain: number; pan: number },
  due: boolean,
  claim: (voice: LiveVoice) => void,
): void {
  voice.spatialGain = spatial.gain;
  const prepared = book(voice, { bus, when: voice.when, level: voice.baseGain * spatial.gain, pan: spatial.pan });
  if (due) claim(voice);
  try {
    const booking = prepared.commit();
    voice.out = booking.out;
    voice.unbook = booking.cancel;
  } catch (err) {
    freeSlot(voice);
    throw err;
  }
}

export function createVoices(deps: VoicesDeps): Voices {
  const { ctx, chains, warn } = deps;
  const live = new Map<number, LiveVoice>();
  let nextVoiceId = 1;

  const { spatialOf, applySpatial, respatial, setPan } = createPlacement(ctx, deps.listener);

  const { heard, teardown, claim, ended, end, dropBooked, holdBooked, closeEnding } = createVoiceEnds(ctx, live);
  const ops: VoiceOps = { teardown, heard, applySpatial, setPan };

  return {
    launch(common, starter) {
      checkVoice(common);
      const id = nextVoiceId++;
      const busName = common.bus ?? deps.defaultBus;
      const slots = deps.requireSlots(busName);

      if (deps.disposed()) {
        warn.disposed();
        reportDrop(common.onDrop, 'disposed');
        return dropped(id);
      }
      if (ctx.state !== 'running') {
        warn.locked();
        reportDrop(common.onDrop, 'locked');
        return dropped(id);
      }

      const bookedAt = ctx.currentTime * 1000;
      // A time already past starts now, read the same by every starter, the scheduler, the processor and the steal policy.
      const when = Math.max(common.when ?? bookedAt, bookedAt);
      const voice = newVoice(id, slots, common, starter.book !== undefined, when);
      const placement = () => voice.position ? spatialOf(voice.position) : { gain: 1, pan: voice.pan };
      const due = starter.book !== undefined && when <= bookedAt;
      if (starter.book) bookVoice(voice, starter.book, busName, placement(), due, claim);
      live.set(id, voice);
      const allocate = (): VoiceOut => {
        const spatial = placement();
        voice.spatialGain = spatial.gain;
        const now = ctx.currentTime;
        const out = chains.take(deps.busInput(busName), rampedGain(voice, now) * spatial.gain, spatial.pan);
        // A `setGain` ramp asked for while the voice waited runs on from the level it has reached, to the same end.
        if (voice.rampEnd > now) out.level(voice.baseGain * spatial.gain, (voice.rampEnd - now) * 1000);
        return out;
      };
      const begin = (): void => {
        voice.unqueue = null;
        dropBooked(voice);
        startVoice(
          voice, starter, bookedAt, when, deps.staleFloor(), ctx.currentTime * 1000, teardown, ended, claim, allocate,
        );
      };
      if (due) {
        begin();
        return voiceHandle(ctx, voice, ops);
      }
      if (starter.book) {
        voice.catchUp = () => {
          if (ctx.currentTime * 1000 < when) return;
          voice.unqueue?.();
          begin();
        };
        holdBooked(voice);
      }
      // A booked voice already sounds at its time, however late this runs.
      voice.unqueue = deps.scheduler.schedule(when, begin, common.cancelKey, { reportLate: !starter.book });
      return voiceHandle(ctx, voice, ops);
    },
    stopAll(reason) {
      for (const voice of [...live.values()]) end(voice, reason);
    },
    close() {
      for (const voice of [...live.values()]) end(voice, 'stopped');
      // Heard, by the evidence teardown had: nothing more will come.
      closeEnding();
    },
    cancelKey(key) {
      for (const voice of [...live.values()]) if (voice.key === key) end(voice);
    },
    respatialize() {
      // Each bus decided again once, after all its voices have moved.
      const buses = new Set<Slots>();
      for (const voice of live.values()) if (respatial(voice)) buses.add(voice.slots);
      for (const slots of buses) replanBus(slots);
    },
    over(voice) {
      voice.catchUp?.();
      if (voice.source) stealNode(voice.slots, teardown);
    },
    kept: readmitSlot,
    fail: (voice) => teardown(voice, 'failed'),
  };
}

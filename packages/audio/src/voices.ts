import { frameAt } from './frames';
import { rampedValue } from './ramp';
import { checkFinite, checkGain, checkParamValue, checkPoint, checkRate } from './param';
import type { Scheduler } from './scheduler';
import { copyPoint, spatialize, type SpatialOptions, type SpatialPoint } from './spatialize';
import type { VoiceDropReason, VoiceHandle } from './types';
import type { ChainPool, VoiceOut } from './voiceChains';
import { reportDrop, type DropWarnings } from './voiceDrops';
import type { LiveVoice, Slots, SourceLike, Starter, VoiceOptions } from './liveVoice';
import {
  admitSlot, changed, changing, claimSlot, freeSlot, readmitSlot, replanBus, settle, stealNode,
} from './voiceSlots';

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

interface VoiceOps {
  /** `heard` is the verdict when the caller has the final evidence; otherwise {@link heardOf} gives it. */
  teardown(voice: LiveVoice, reason?: VoiceDropReason, heard?: boolean): void;
  /** Whether `voice` has been heard: see {@link heardOf}. */
  heard(voice: LiveVoice): boolean;
  applySpatial(voice: LiveVoice): void;
  /** Pan `voice` explicitly, dropping its position and the distance gain that came with it. */
  setPan(voice: LiveVoice, pan: number): void;
}

/** A handle for a voice that never started: its setters do nothing, but refuse what a live one refuses. */
const dropped = (id: number): VoiceHandle => ({
  id,
  stop: (fadeMs) => checkFinite('voice fade', fadeMs),
  release: () => {},
  setGain: (value, rampMs) => checkGain('voice', value, rampMs),
  setRate: (value) => checkRate('voice rate', value),
  setDetune: (cents) => checkParamValue('voice detune', cents),
  setPan: (value) => checkParamValue('voice pan', value),
  setPosition: (p) => checkPoint('voice position', p),
  isPlaying: () => false,
});

/** The gain `voice`'s last `setGain` ramp has reached at context time `t`, or its gain when none is running. */
function rampedGain(voice: LiveVoice, t: number): number {
  return rampedValue(voice.rampFrom, voice.baseGain, voice.rampStart, voice.rampEnd, t);
}

/** Call `voice`'s `onDone`, or its `onDrop` with `reason` when it was never heard: the one report it makes, once. */
function report(voice: LiveVoice, heard: boolean, reason: VoiceDropReason): void {
  if (voice.reported) return;
  voice.reported = true;
  if (heard) voice.onDone?.();
  else reportDrop(voice.onDrop, reason);
}

/** Whether `voice`'s cut falls on or before the frame it starts on at `sampleRate`, so it never sounds a sample. */
function cutAtStart(voice: LiveVoice, sampleRate: number): boolean {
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

function teardownVoice(voice: LiveVoice, reason: VoiceDropReason, live: Map<number, LiveVoice>): void {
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

function voiceHandle(ctx: BaseAudioContext, voice: LiveVoice, ops: VoiceOps): VoiceHandle {
  const { teardown, heard, applySpatial, setPan } = ops;
  return {
    id: voice.id,
    stop(fadeMs) {
      checkFinite('voice fade', fadeMs);
      voice.catchUp?.();
      // A releasing or fading voice is canceled but still sounding, so it fades from where it is; one not yet heard has nothing to fade.
      const sounding = !voice.canceled || voice.releasing || voice.fading;
      if (fadeMs && fadeMs > 0 && voice.source && voice.out && sounding && heard(voice)) {
        // Canceled but not torn down: the fade is what ends this voice, and
        // stopping the source now would cut the ramp scheduled a line above
        // it — which is the click `fadeMs` exists to avoid. `onended` does
        // the bookkeeping when the fade reaches the end.
        voice.canceled = true;
        voice.out.level(0, fadeMs);
        // Its own deadline: a steal's cut or its own end, if earlier, still ends it first. Fading, it ranks first to go.
        changing(voice, () => {
          voice.fading = true;
          voice.fadeEnd = ctx.currentTime * 1000 + fadeMs;
        });
        return;
      }
      teardown(voice);
    },
    release() {
      // A fade already ends it, and teardown would cut the fade.
      if (voice.releasing || voice.fading) return;
      voice.catchUp?.();
      // Not yet heard: `teardown` drops it, as before it started.
      if (voice.source && !voice.canceled && !heard(voice)) {
        teardown(voice);
        return;
      }
      if (voice.release && voice.source && !voice.canceled) {
        // Like a fade: `onended` tears the voice down once the release is out.
        const { release } = voice;
        voice.canceled = true;
        changing(voice, () => {
          voice.releasing = true;
          release();
        });
        return;
      }
      teardown(voice);
    },
    setGain(value, rampMs) {
      checkGain('voice', value, rampMs);
      if (voice.fading) {
        voice.baseGain = value;
        return;
      }
      // On the audio clock from the call, whether or not the voice has its output yet: `allocate` picks it up.
      const now = ctx.currentTime;
      voice.rampFrom = rampedGain(voice, now);
      voice.rampStart = now;
      voice.rampEnd = rampMs && rampMs > 0 ? now + rampMs / 1000 : 0;
      changing(voice, () => { voice.baseGain = value; });
      voice.out?.level(value * voice.spatialGain, rampMs);
    },
    setRate(value) {
      checkRate('voice rate', value);
      voice.rate = value;
      if (voice.retune) changing(voice, voice.retune);
    },
    setDetune(cents) {
      checkParamValue('voice detune', cents);
      voice.detune = cents;
      if (voice.retune) changing(voice, voice.retune);
    },
    setPan(value) {
      checkParamValue('voice pan', value);
      setPan(voice, value);
    },
    setPosition(p) {
      checkPoint('voice position', p);
      voice.position = copyPoint(p);
      applySpatial(voice);
    },
    isPlaying: () => voice.playing,
  };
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

  const spatialOf = (p: SpatialPoint) => {
    const l = deps.listener();
    return spatialize(p, l.at, l.opts);
  };

  /** Move `voice` to `at`. True when its bus's steals must be decided again, which is left to the caller. */
  const place = (voice: LiveVoice, out: VoiceOut, at: { gain: number; pan: number }): boolean => {
    const replan = changed(voice, () => { voice.spatialGain = at.gain; });
    out.pan(at.pan);
    if (!voice.fading) {
      // The distance gain moves at once, as the pan does. A ramp still running jumps to where it has got to under the
      // new distance gain, then runs on to the same end: a level write cancels what is scheduled.
      const now = ctx.currentTime;
      const left = (voice.rampEnd - now) * 1000;
      if (left > 0) out.level(rampedGain(voice, now) * at.gain);
      out.level(voice.baseGain * at.gain, left > 0 ? left : undefined);
    }
    return replan;
  };
  const placed = (voice: LiveVoice, out: VoiceOut, at: { gain: number; pan: number }): void => {
    if (place(voice, out, at)) replanBus(voice.slots);
  };

  /** Re-spatialize `voice`; true when its bus's steals must be decided again. */
  const respatial = (voice: LiveVoice): boolean =>
    !!voice.position && !!voice.out && place(voice, voice.out, spatialOf(voice.position));
  const applySpatial = (voice: LiveVoice): void => {
    if (respatial(voice)) replanBus(voice.slots);
  };

  const setPan = (voice: LiveVoice, pan: number): void => {
    const hadPosition = voice.position !== undefined;
    voice.position = undefined;
    voice.pan = pan;
    if (!voice.out) return;
    if (hadPosition) placed(voice, voice.out, { gain: 1, pan });
    else voice.out.pan(pan);
  };

  /** Voices torn down while heard, their report left to a source's `onended`. */
  const ending = new Set<LiveVoice>();
  /** Booked worklet voices not yet started on the main thread, by bus: their processor may have started them. */
  const booked = new Map<Slots, Set<LiveVoice>>();
  const unbook = (voice: LiveVoice): void => { booked.get(voice.slots)?.delete(voice); };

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
    unbook(voice);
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
        unbook(voice);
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
        let waiting = booked.get(slots);
        if (!waiting) booked.set(slots, waiting = new Set());
        waiting.add(voice);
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
      for (const voice of ending) report(voice, true, voice.endReason ?? 'stopped');
      ending.clear();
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

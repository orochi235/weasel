import { checkFinite, checkGain, checkParamValue, checkPoint, checkRate } from './param';
import type { Scheduler } from './scheduler';
import { spatialize, type SpatialOptions, type SpatialPoint } from './spatialize';
import type { VoiceDropReason, VoiceHandle } from './types';
import type { ChainPool, VoiceOut } from './voiceChains';
import { reportDrop, type DropWarnings } from './voiceDrops';
import type { LiveVoice, Slots, SourceLike, Starter, VoiceOptions } from './liveVoice';

/** Every voice the engine has booked or is playing, whatever makes its node. */
export interface Voices {
  /**
   * Everything a voice does apart from making its node: the lock and dispose
   * checks, the output, the booking, the stale-backlog check, the slot and any
   * steal, and the handle.
   */
  launch(common: VoiceOptions, starter: Starter): VoiceHandle;
  stopAll(reason: VoiceDropReason): void;
  /** Stop every voice booked under `key`. */
  cancelKey(key: string): void;
  /** Re-spatialize every voice with a position, after the listener moved. */
  respatialize(): void;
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
  teardown(voice: LiveVoice, reason?: VoiceDropReason): void;
  applySpatial(voice: LiveVoice): void;
  /** Pan `voice` explicitly, dropping its position and the distance gain that came with it. */
  setPan(voice: LiveVoice, pan: number): void;
  poolGain(voice: LiveVoice): void;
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

function teardownVoice(voice: LiveVoice, reason: VoiceDropReason, live: Map<number, LiveVoice>): void {
  // First, and never at a call site: teardown is what makes a voice dead, and
  // a queued callback that outlives it must find it canceled. The steal path
  // has no other place to set this.
  voice.canceled = true;
  // A start booked far ahead would otherwise sit in the queue, holding the voice, until its time.
  voice.unqueue?.();
  voice.unqueue = null;
  if (!voice.playing && voice.source === null) return;
  voice.playing = false;
  if (voice.source === null) {
    voice.unbook?.();
    reportDrop(voice.onDrop, reason);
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
  if (voice.slot !== null) {
    voice.slots.byToken.delete(voice.token);
    // Safe on the steal path too: the pool has already reissued this slot
    // under a new token, and it ignores a release carrying the old one.
    voice.slots.pool.release(voice.slot, voice.token);
  }
}

/** The scheduler's half of a voice: it came due at `scheduledWhen`. */
function startVoice(
  voice: LiveVoice,
  starter: Starter,
  bookedAt: number,
  scheduledWhen: number,
  onDone: (() => void) | undefined,
  staleFloor: number,
  now: number,
  catchUp: boolean,
  teardown: VoiceOps['teardown'],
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
  source.onended = () => { teardown(voice); onDone?.(); };
  // Catch-up is only used by release and cancellation. A voice ending, or
  // already ended on the worklet, must not evict a sounding voice.
  if (source.ended) return;

  // The slot is taken here, not at booking time. A voice booked a bar out
  // would otherwise hold one while silent — and, its `startedAt` being in
  // the future, be the last thing the 'oldest' policy evicts, so booking
  // a bar of events would evict everything currently audible.
  const { slots } = voice;
  const record = { startedAt: scheduledWhen, gain: voice.baseGain * voice.spatialGain };
  const acquired = catchUp ? slots.pool.tryAcquire(record) : slots.pool.acquire(record);
  if (!acquired) return;
  voice.slot = acquired.slot;
  voice.token = acquired.token;
  slots.byToken.set(acquired.token, voice);
  if (acquired.stolen !== null) {
    const victim = slots.byToken.get(acquired.stolen);
    if (victim?.source && victim.when <= now && scheduledWhen > now) {
      // Let the sounding victim reach the incoming voice's actual start.
      try {
        victim.source.stop(scheduledWhen / 1000);
      } catch {
        teardown(victim);
      }
    } else if (victim) {
      teardown(victim);
    }
  }
}

function voiceHandle(ctx: BaseAudioContext, voice: LiveVoice, ops: VoiceOps): VoiceHandle {
  const { teardown, applySpatial, setPan, poolGain } = ops;
  return {
    id: voice.id,
    stop(fadeMs) {
      checkFinite('voice fade', fadeMs);
      voice.catchUp?.();
      // A releasing or fading voice is canceled but still sounding, so it fades from where it is; one not yet heard has nothing to fade.
      const sounding = !voice.canceled || voice.releasing || voice.fading;
      const heard = ctx.currentTime * 1000 >= voice.when;
      if (fadeMs && fadeMs > 0 && voice.source && voice.out && sounding && heard) {
        // Canceled but not torn down: the fade is what ends this voice, and
        // stopping the source now would cut the ramp scheduled a line above
        // it — which is the click `fadeMs` exists to avoid. `onended` does
        // the bookkeeping when the fade reaches the end.
        voice.canceled = true;
        voice.fading = true;
        poolGain(voice);
        voice.out.level(0, fadeMs);
        try { voice.source.stop(ctx.currentTime + fadeMs / 1000); } catch { /* ended */ }
        return;
      }
      teardown(voice);
    },
    release() {
      // A fade already ends it, and teardown would cut the fade.
      if (voice.releasing || voice.fading) return;
      voice.catchUp?.();
      // Not yet heard: `teardown` drops it, as before it started.
      if (voice.source && !voice.canceled && ctx.currentTime * 1000 < voice.when) {
        teardown(voice);
        return;
      }
      if (voice.release && voice.source && !voice.canceled) {
        // Like a fade: `onended` tears the voice down once the release is out.
        voice.releasing = true;
        voice.canceled = true;
        poolGain(voice);
        voice.release();
        return;
      }
      teardown(voice);
    },
    setGain(value, rampMs) {
      checkGain('voice', value, rampMs);
      voice.baseGain = value;
      if (!voice.out || voice.fading) return;
      voice.rampEnd = rampMs && rampMs > 0 ? ctx.currentTime + rampMs / 1000 : 0;
      voice.out.level(value * voice.spatialGain, rampMs);
      poolGain(voice);
    },
    setRate(value) {
      checkRate('voice rate', value);
      voice.rate = value;
      voice.retune?.();
    },
    setDetune(cents) {
      checkParamValue('voice detune', cents);
      voice.detune = cents;
      voice.retune?.();
    },
    setPan(value) {
      checkParamValue('voice pan', value);
      setPan(voice, value);
    },
    setPosition(p) {
      checkPoint('voice position', p);
      voice.position = p;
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

export function createVoices(deps: VoicesDeps): Voices {
  const { ctx, chains, warn } = deps;
  const live = new Map<number, LiveVoice>();
  let nextVoiceId = 1;

  const spatialOf = (p: SpatialPoint) => {
    const l = deps.listener();
    return spatialize(p, l.at, l.opts);
  };

  const poolGain = (voice: LiveVoice): void => {
    if (voice.slot === null) return;
    const gain = voice.fading || voice.releasing ? 0 : voice.baseGain * voice.spatialGain;
    voice.slots.pool.setGain(voice.slot, voice.token, gain);
  };

  const place = (voice: LiveVoice, out: VoiceOut, at: { gain: number; pan: number }): void => {
    voice.spatialGain = at.gain;
    out.pan(at.pan);
    if (!voice.fading) {
      // A level write cancels what is scheduled, so a ramp still running is rescheduled to the same end.
      const left = (voice.rampEnd - ctx.currentTime) * 1000;
      out.level(voice.baseGain * at.gain, left > 0 ? left : undefined);
    }
    poolGain(voice);
  };

  const applySpatial = (voice: LiveVoice): void => {
    if (!voice.position || !voice.out) return;
    place(voice, voice.out, spatialOf(voice.position));
  };

  const setPan = (voice: LiveVoice, pan: number): void => {
    const hadPosition = voice.position !== undefined;
    voice.position = undefined;
    voice.pan = pan;
    if (!voice.out) return;
    if (hadPosition) place(voice, voice.out, { gain: 1, pan });
    else voice.out.pan(pan);
  };

  const teardown = (voice: LiveVoice, reason: VoiceDropReason = 'stopped'): void => {
    // Started ahead of its time by the scheduler's lookahead, but not yet heard: dropped, as before it started.
    const unheard = voice.source !== null && !voice.canceled && ctx.currentTime * 1000 < voice.when;
    if (unheard && voice.source) voice.source.onended = null;
    teardownVoice(voice, reason, live);
    if (unheard) reportDrop(voice.onDrop, reason);
  };
  const ops: VoiceOps = { teardown, applySpatial, setPan, poolGain };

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
      const when = common.when ?? bookedAt;
      const baseGain = common.gain ?? 1;
      const pan = common.pan ?? 0;

      const voice: LiveVoice = {
        id, slots, slot: null, token: 0, key: common.cancelKey, onDrop: common.onDrop,
        source: null, env: null, retune: null, release: null, releasing: false,
        out: null, unbook: null, unqueue: null, catchUp: null,
        when, baseGain, spatialGain: 1, pan,
        rate: common.rate ?? 1, detune: common.detune ?? 0,
        position: common.position,
        playing: true, canceled: false, fading: false, rampEnd: 0,
      };
      const placement = () => voice.position ? spatialOf(voice.position) : { gain: 1, pan: voice.pan };
      if (starter.book) {
        const spatial = placement();
        voice.spatialGain = spatial.gain;
        const booking = starter.book(voice, { bus: busName, when, level: baseGain * spatial.gain, pan: spatial.pan });
        voice.out = booking.out;
        voice.unbook = booking.cancel;
      }
      live.set(id, voice);
      const allocate = (): VoiceOut => {
        const spatial = placement();
        voice.spatialGain = spatial.gain;
        return chains.take(deps.busInput(busName), voice.baseGain * spatial.gain, spatial.pan);
      };
      const begin = (catchUp: boolean): void => {
        if (catchUp) voice.unqueue?.();
        voice.unqueue = null;
        startVoice(voice, starter, bookedAt, when, common.onDone, deps.staleFloor(), ctx.currentTime * 1000, catchUp, teardown, allocate);
      };
      if (starter.book) {
        voice.catchUp = () => { if (ctx.currentTime * 1000 >= when) begin(true); };
      }
      // A booked voice already sounds at its time, however late this runs.
      voice.unqueue = deps.scheduler.schedule(when, () => begin(false), common.cancelKey, { reportLate: !starter.book });
      return voiceHandle(ctx, voice, ops);
    },
    stopAll(reason) {
      for (const voice of [...live.values()]) {
        voice.catchUp?.();
        teardown(voice, reason);
      }
    },
    cancelKey(key) {
      for (const voice of [...live.values()]) {
        if (voice.key !== key) continue;
        voice.catchUp?.();
        teardown(voice);
      }
    },
    respatialize() {
      for (const voice of live.values()) applySpatial(voice);
    },
  };
}

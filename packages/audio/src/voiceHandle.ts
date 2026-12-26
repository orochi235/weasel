import { checkFinite, checkGain, checkParamValue, checkPoint, checkRate } from './param';
import { rampedValue } from './ramp';
import { copyPoint } from './spatialize';
import type { VoiceDropReason, VoiceHandle } from './types';
import type { LiveVoice } from './liveVoice';
import { changing } from './voiceSlots';

export interface VoiceOps {
  /** `heard` is the verdict when the caller has the final evidence; otherwise `heardOf` gives it. */
  teardown(voice: LiveVoice, reason?: VoiceDropReason, heard?: boolean): void;
  /** Whether `voice` has been heard: see `heardOf`. */
  heard(voice: LiveVoice): boolean;
  applySpatial(voice: LiveVoice): void;
  /** Pan `voice` explicitly, dropping its position and the distance gain that came with it. */
  setPan(voice: LiveVoice, pan: number): void;
}

/** A handle for a voice that never started: its setters do nothing, but refuse what a live one refuses. */
export const dropped = (id: number): VoiceHandle => ({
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
export function rampedGain(voice: LiveVoice, t: number): number {
  return rampedValue(voice.rampFrom, voice.baseGain, voice.rampStart, voice.rampEnd, t);
}

export function voiceHandle(ctx: BaseAudioContext, voice: LiveVoice, ops: VoiceOps): VoiceHandle {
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
      const { retune } = voice;
      if (retune) changing(voice, () => retune('rate'));
    },
    setDetune(cents) {
      checkParamValue('voice detune', cents);
      voice.detune = cents;
      const { retune } = voice;
      if (retune) changing(voice, () => retune('detune'));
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

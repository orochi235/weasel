import { rampedGain } from './voiceHandle';
import { spatialize, type SpatialOptions, type SpatialPoint } from './spatialize';
import type { LiveVoice } from './liveVoice';
import type { VoiceOut } from './voiceChains';
import { changed, replanBus } from './voiceSlots';

/** Where a voice sounds from: its pan and distance gain, from its position and the listener's, or an explicit pan. */
export function createPlacement(ctx: BaseAudioContext, listener: () => { at: SpatialPoint; opts: SpatialOptions }) {
  const spatialOf = (p: SpatialPoint) => {
    const l = listener();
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

  return { spatialOf, applySpatial, respatial, setPan };
}

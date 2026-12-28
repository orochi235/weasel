/**
 * An animation that starts or ends at whatever is beneath it, as a clip holds one: its values held at the keyframe's
 * own while the track's weight goes from 0 to 1, or back, so what is beneath shows through by what is left.
 */
import type { ClipKey, ClipSampledTrack, ClipTrack } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { easingRange } from '../animate/easing';
import type { SmilValue } from './smilValues';

/**
 * `tracks` with each sampled one weighed by the keys of its counterpart in `weights`, laying over what is beneath it.
 * `weights` are the tracks the same animation makes of its weights, so the two nest alike.
 */
export function weighed(tracks: readonly ClipTrack[], weights: readonly ClipTrack[]): ClipTrack[] {
  return tracks.map((track, i): ClipTrack => {
    const by = weights[i];
    if (track.kind === 'timeline' && by?.kind === 'timeline') {
      return { ...track, timeline: { ...track.timeline, tracks: weighed(track.timeline.tracks, by.timeline.tracks) } };
    }
    if (track.kind === 'sampled' && by?.kind === 'sampled') return { ...track, composite: 'replace', weight: by.keys } satisfies ClipSampledTrack;
    throw new Error(`svg: the weights of "${track.label ?? ''}" are not laid out as its values are`);
  });
}

/** `share` of the way from `under` to `over`, number by number; `over` where the two do not blend. */
export function mixed(under: SmilValue, over: SmilValue, share: number): SmilValue {
  if (typeof under === 'number' && typeof over === 'number') return lerp(under, over, share);
  if (Array.isArray(under) && Array.isArray(over) && under.length === over.length) return over.map((v, i) => lerp(under[i], v, share));
  return over;
}

/** Whether `easing` goes past either end, which a weight, held to 0..1, does not follow. */
export function overshoots(easing: ClipKey['easing']): boolean {
  const [min, max] = easingRange(easing);
  return min < -1e-9 || max > 1 + 1e-9;
}

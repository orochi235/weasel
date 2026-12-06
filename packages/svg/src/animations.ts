/** A document's SMIL and CSS animation read into one clip. */
import type { Clip, ClipTrack } from '@weasel-js/animator';
import { readSmil } from './smil';
import { readCssAnimations } from './cssAnimation';
import type { TransformStack } from './smilShapes';

/**
 * The clip of every animation under `root`, SMIL's and CSS's together, or undefined for none.
 * It loops when every track repeats forever from 0 on one period. Otherwise a SMIL animation
 * that repeats forever loops in a nested timeline of its own and the clip plays for good, while
 * a CSS animation that does is imported as one period, with a warning. Each animated element is
 * entered in `targets` with what it moves, and in `stacks` with its `<animateTransform>`s the clip takes.
 */
export function readAnimations(
  root: Element, warn: (message: string) => void, targets?: Map<Element, Set<string>>, stacks?: Map<Element, TransformStack>,
): Clip | undefined {
  const smil = readSmil(root, warn, targets, stacks);
  const css = readCssAnimations(root, warn, targets);
  if (css.tracks.length === 0) return smil;
  const smilPeriod = smil?.loop === true && typeof smil.duration === 'number' ? smil.duration : undefined;
  const smilTracks = smil?.tracks ?? [];
  const periods = [...css.loops.map((l) => (l.begin === 0 ? l.period : NaN)), ...(smilPeriod === undefined ? [] : [smilPeriod])];
  const looping = css.loops.length + (smilPeriod === undefined ? 0 : smilTracks.length);
  if (looping === smilTracks.length + css.tracks.length && periods.every((p) => p === periods[0])) {
    return { version: 1, tracks: [...smilTracks, ...css.tracks], loop: true, duration: periods[0] };
  }
  if (css.loops.length > 0) {
    warn(`${css.loops.length} CSS animation(s) repeat forever on periods one clip loop cannot hold; each is imported as one period`);
  }
  // The SMIL loop goes on in a nested timeline of its own, beside CSS animations that do not share it.
  const kept: ClipTrack[] = smilPeriod === undefined ? smilTracks
    : [{ kind: 'timeline', at: 0, loop: true, timeline: { tracks: smilTracks, duration: smilPeriod } }];
  const endless = smilPeriod !== undefined || smil?.duration === null;
  return { version: 1, tracks: [...kept, ...css.tracks], ...(endless ? { duration: null } : {}) };
}

/** A document's SMIL and CSS animation read into one clip. */
import type { Clip, ClipTimelineTrack, ClipTrack } from '@weasel-js/animator';
import { readSmil } from './smil';
import { readCssAnimations } from '../cssAnimation/cssAnimation';
import type { CssLoop } from '../cssAnimation/cssStack';
import type { TransformStack } from './smilShapes';

/**
 * The clip of every animation under `root`, SMIL's and CSS's together, or undefined for none.
 * It loops when every track repeats forever from 0 on one period. Otherwise each animation that
 * repeats forever, SMIL's or CSS's, loops in a nested timeline of its own and the clip plays for
 * good. Each animated element is entered in `targets` with what it moves, and in `stacks` with its
 * `<animateTransform>`s the clip takes, and in `cssMoved` where a CSS animation moves its transform.
 */
export function readAnimations(
  root: Element, warn: (message: string) => void, targets?: Map<Element, Set<string>>, stacks = new Map<Element, TransformStack>(),
  cssMoved?: Set<Element>,
): Clip | undefined {
  const smil = readSmil(root, warn, targets, stacks);
  const css = readCssAnimations(root, warn, targets, stacks, cssMoved);
  if (css.tracks.length === 0) return smil;
  const smilPeriod = smil?.loop === true && typeof smil.duration === 'number' ? smil.duration : undefined;
  const smilTracks = smil?.tracks ?? [];
  const cssLoops = [...css.loops.values()];
  const periods = [...cssLoops.map((l) => (l.begin === 0 ? l.period : NaN)), ...(smilPeriod === undefined ? [] : [smilPeriod])];
  const looping = cssLoops.length + (smilPeriod === undefined ? 0 : smilTracks.length);
  if (looping === smilTracks.length + css.tracks.length && periods.every((p) => p === periods[0])) {
    return { version: 1, tracks: [...smilTracks, ...css.tracks], loop: true, duration: periods[0] };
  }
  // The SMIL loop goes on in a nested timeline of its own, beside CSS animations that do not share it.
  const kept: ClipTrack[] = smilPeriod === undefined ? smilTracks
    : [{ kind: 'timeline', at: 0, loop: true, timeline: { tracks: smilTracks, duration: smilPeriod } }];
  const cssTracks = css.tracks.map((t) => {
    const loop = css.loops.get(t);
    return loop ? looped(t, loop) : t;
  });
  const endless = smilPeriod !== undefined || smil?.duration === null || css.endless || cssLoops.length > 0;
  return { version: 1, tracks: [...kept, ...cssTracks], ...(endless ? { duration: null } : {}) };
}

/** A CSS animation running forever as a nested timeline looping its period from where it begins. Before then its clock
 *  stands at its first frame, which it shows where it fills backwards; else it lets the element show its own value. */
function looped(track: ClipTrack, loop: CssLoop): ClipTimelineTrack {
  return {
    kind: 'timeline', label: track.label, at: loop.begin, loop: true, timeline: { tracks: [track], duration: loop.period },
    ...(loop.begin > 0 && !loop.backwards ? { window: [loop.begin, null] as [number, null] } : {}),
  };
}

import type { ReactElement } from 'react';
import type { TimelineHandle } from '@weasel-js/animator';
import { Transport, type TransportProps } from './Transport';
import { useTimelinePlayback } from './useTimelinePlayback';

/** Props for {@link AnimatedTransport}: `<Transport>`'s presentation, less what it reads off `handle`. */
export interface AnimatedTransportProps extends Pick<TransportProps, 'rates' | 'formatRate' | 'timeReadout' | 'formatTime'> {
  handle: TimelineHandle;
  /** `false` leaves out the scrub bar. */
  scrub?: false;
}

const keys = new WeakMap<TimelineHandle, number>();
let lastKey = 0;

/** A key that stays `handle`'s for as long as it lives, so a transport given another handle remounts, ending a
 *  scrub begun on the one before rather than carrying it over. */
function keyOf(handle: TimelineHandle): number {
  let key = keys.get(handle);
  if (key === undefined) {
    key = ++lastKey;
    keys.set(handle, key);
  }
  return key;
}

/** `<Transport>` bound to a live handle: play and pause, reverse, loop, rate, and a scrub bar that seeks it,
 *  each written to the handle, and the playhead read from it every frame it moves. */
export function AnimatedTransport({ handle, scrub, ...rest }: AnimatedTransportProps): ReactElement {
  const { onSeek, ...playback } = useTimelinePlayback(handle);
  return <Transport key={keyOf(handle)} {...rest} {...playback} onSeek={scrub === false ? undefined : onSeek} />;
}

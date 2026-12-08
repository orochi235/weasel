import { useCallback, useMemo, useState, type ReactElement } from 'react';
import { useNotified } from '@weasel-js/react';
import { type TimelineHandle, type Track } from '@weasel-js/animator';
import { Timeline, type TimelineProps } from './Timeline';
import { useTimelinePlayback } from '../Transport/useTimelinePlayback';
import { refill } from './keys';

/** Props for {@link AnimatedTimeline}: `<Timeline>`'s, less what it reads off `handle`. */
export interface AnimatedTimelineProps
  extends Omit<TimelineProps, 'tracks' | 'duration' | 'playhead' | 'onChange' | 'onSeek' | 'transport'> {
  handle: TimelineHandle;
  /** `false` hides the transport, as on `<Timeline>`. */
  transport?: false;
}

/** Binds `<Timeline>` to a live handle.
 *
 *  `handle.tracks()` returns the timeline's own array, not a copy, so an edit
 *  splices it in place inside `edit()`. Assigning a replacement array would
 *  update nothing and raise nothing. */
export function AnimatedTimeline(props: AnimatedTimelineProps): ReactElement {
  const { handle, ...rest } = props;
  const { playhead, duration, onSeek, ...transport } = useTimelinePlayback(handle);

  // `subscribe` fires on `edit` only, so the playhead comes from the frame loop.
  const edits = useNotified(handle);
  // `<Timeline>` tells one track list from the next by identity, and the handle
  // edits its array in place, so every edit hands over a fresh copy.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `edits` is the signal
  const tracks = useMemo(() => handle.tracks().slice(), [handle, edits]);
  // A new handle is another animation: the timeline starts over, so a drag begun on the old one ends unreported.
  const [bound, setBound] = useState({ handle, n: 0 });
  if (bound.handle !== handle) setBound({ handle, n: bound.n + 1 });

  const onChange = useCallback((next: Track[]) => {
    handle.edit(() => {
      const live = handle.tracks() as Track[];
      refill(live, next);
    });
  }, [handle]);

  return (
    <Timeline
      key={bound.n}
      {...rest}
      tracks={tracks}
      duration={duration}
      playhead={playhead}
      onChange={onChange}
      onSeek={onSeek}
      transport={props.transport === false ? false : transport}
    />
  );
}

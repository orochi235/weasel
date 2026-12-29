import { useCallback, useEffect, useReducer, useSyncExternalStore } from 'react';
import { useVisibleRaf } from '@weasel-js/react';
import type { TimelineHandle } from '@weasel-js/animator';
import type { TransportProps } from './Transport';

/** Seeks a timeline standing at the end it plays toward back to where that pass starts: `rearm`
 *  declines to revive one there, so resume alone would do nothing. An endless one played backward
 *  has no end to start from, and one held at a zero rate would not move from the start either, so
 *  each stays where it is. */
function rewind(handle: TimelineHandle): void {
  if (handle.timeScale() === 0) return;
  if (handle.playsBackward()) {
    if (handle.time() <= 0 && Number.isFinite(handle.duration())) handle.seek(handle.duration());
  } else if (handle.time() >= handle.duration()) handle.seek(0);
}

/** `magnitude` with `of`'s sign, a signed zero's included: a handle stopped at `-0` still plays backward. */
const withSignOf = (magnitude: number, of: number): number => (of < 0 || Object.is(of, -0) ? -magnitude : magnitude);

/** Everything the transport shows of `handle`, as one comparable value. */
function playbackKey(handle: TimelineHandle): string {
  return [handle.time(), handle.duration(), handle.timeScale(), handle.playsBackward(), handle.loop(), handle.isPaused(), handle.isCanceled(), handle.advancing()].join('|');
}

/** A live handle read as `<Transport>`'s props, rendering each frame the playhead moves. */
export function useTimelinePlayback(handle: TimelineHandle): Omit<TransportProps, 'onSeek'> & { onSeek: (t: number) => void } {
  const [, bump] = useReducer((n: number) => n + 1, 0);

  // A resume, pause, seek, or edit made on the handle from elsewhere: the render
  // it asks for is what restarts the frame loop below. One made before these
  // attach, in a parent's layout effect, shows as a changed key once they do.
  const subscribe = useCallback((changed: () => void) => {
    const offPlayback = handle.subscribePlayback(changed);
    const offEdit = handle.subscribe(changed);
    return () => { offPlayback(); offEdit(); };
  }, [handle]);
  const key = () => playbackKey(handle);
  useSyncExternalStore(subscribe, key, key);

  // No `onResume`: this loop measures no elapsed time of its own, it only reads
  // the playhead the animator already advanced.
  const raf = useVisibleRaf((_time, raf) => {
    bump();
    if (handle.advancing()) raf.request();
  });
  // Every render, not only mount: an edit can lengthen a finished timeline and
  // set it running again, and `request` does nothing while a frame is pending.
  useEffect(() => {
    if (handle.advancing()) raf.request();
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `handle` is the trigger: it cancels the frame the old one's loop asked for, and the effect above asks again if the new one advances.
  useEffect(() => () => raf.cancel(), [handle, raf]);

  const duration = handle.duration();
  // A canceled timeline never plays again, so nothing on the transport can act on it.
  const canceled = handle.isCanceled();
  return {
    ...(canceled ? { disabled: true, disabledReason: 'The playback was canceled' } : {}),
    playing: handle.advancing(),
    loop: handle.loop(),
    rate: Math.abs(handle.timeScale()),
    reverse: handle.playsBackward(),
    playhead: handle.time(),
    duration,
    onPlayingChange: (next) => {
      if (handle.isCanceled()) return;
      if (!next) {
        handle.pause();
        return;
      }
      handle.resume();
      if (!handle.advancing()) rewind(handle);
      raf.request();
    },
    onLoopChange: (next) => { if (!handle.isCanceled()) handle.setLoop(next); },
    onRateChange: (next) => { if (!handle.isCanceled()) handle.setTimeScale(withSignOf(next, handle.timeScale())); },
    // The handle's own sign flipped, as the animator's direction turns it around too.
    onReverseChange: (next) => { if (!handle.isCanceled() && next !== handle.playsBackward()) handle.setTimeScale(-handle.timeScale()); },
    onSeek: (t) => { if (!handle.isCanceled()) handle.seek(t); },
  };
}

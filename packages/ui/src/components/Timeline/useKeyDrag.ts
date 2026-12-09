import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { sliderAt, spanMap } from '@weasel-js/ui-input';
import { useSnapRadiusPx } from '../../snap';
import type { TimeWindow } from './timeScale';
import { isPrimaryPress, pastDragThreshold } from '@weasel-js/gestures';
import { alongTrack } from '../../alongTrack';

/** What a lane's pointer reads: its track, the window laid across it, and the keys on it. */
export interface KeyDragArgs {
  trackRef: RefObject<HTMLDivElement | null>;
  window: TimeWindow;
  /** Where the row's own time starts on the ruler. */
  offset: number;
  /** The ruler time no key moves past, the end of what the ruler can show. Default `Infinity`. */
  limit?: number;
  /** Ruler times a dragged key is pulled onto, as they are when it is pressed. */
  snapTimes: readonly number[];
  /** The row's key times, in its own time. */
  times: readonly number[];
  onSelect: (keyIndex: number) => void;
  /** Unset: the drag previews only its ghost, and a cancel or a release on its own time calls nothing. */
  onKeyInput?: (keyIndex: number, toMs: number) => void;
  onKeyChange: (keyIndex: number, toMs: number) => void;
  /** A drag was canceled: put its preview back. */
  onRevert?: () => void;
  /** A drag was canceled, after its preview was put back. */
  onCancel?: () => void;
  /** False: a press selects the key and moves nothing, and a drag in flight is canceled. Default true. */
  drags?: boolean;
  /** Asked as the lane unmounts mid-drag: true cancels the drag as Escape does, putting its preview back and reporting
   *  it. Default: an unmounted drag reports nothing, since the tracks it began from may no longer be the consumer's. */
  revertsOnUnmount?: () => boolean;
}

/**
 * A lane as a slider track windowed onto the timeline: `msAt` is the row's own time under a pointer, and
 * `onKeyPointerDown` drags a key along it, pulled onto `snapTimes` unless Alt is held. `drag` is where the dragged
 * key would land, held here so a drag previews whether or not the consumer wires `onKeyInput`, with the key times it
 * began from.
 */
export function useKeyDrag(a: KeyDragArgs) {
  const { trackRef, window: win, offset, limit = Infinity, snapTimes, times, onSelect, onKeyInput, onKeyChange, onRevert, onCancel, drags = true } = a;
  const sessionRef = useRef<PointerSession | null>(null);
  // A drag torn down by an unmount reports nothing, unless `revertsOnUnmount` says its tracks are still the consumer's.
  const gone = useRef(false);
  const reverts = useLatest(a.revertsOnUnmount);
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; sessionRef.current?.cancel(); };
  }, []);
  // A hold that starts mid-drag cancels it, as the graph lane's does.
  useEffect(() => { if (!drags) sessionRef.current?.cancel(); }, [drags]);
  const [drag, setDrag] = useState<{ keyIndex: number; t: number; times: readonly number[] } | null>(null);
  const snapRadiusPx = useSnapRadiusPx();
  const dragPx = useKitSetting('gestures.dragPx');
  // Read as the drag runs: a lane that stops taking edits mid-drag refuses it, as graph mode does.
  const editable = useLatest(drags);

  // The track reads ruler times, which `snapTimes` are; the row's keys are measured from its own start.
  const track = { min: offset, max: Math.max(offset, limit), ...spanMap(win) };
  const msAt = (clientX: number): number => sliderAt(alongTrack(trackRef.current, clientX)?.f ?? 0, track) - offset;
  // Where key `i` would land with the pointer at `ev`, `grabPx` right of the key's center; `null` while the lane has
  // no width to read a place from (hidden mid-drag). Read as the pointer moves, so a window changed mid-drag places
  // the key where its ghost is drawn. The stops are the ones at press: a consumer echoing the preview back would
  // otherwise add the dragged key's own last time to them. A stop on one of the row's keys lands on that key's own
  // time: `stop - offset` can miss it by a rounding error.
  const at = useLatest((
    ev: { clientX: number; altKey: boolean }, grabPx: number, i: number, stops: readonly number[], keyTimes: readonly number[],
  ): number | null => {
    const placed = alongTrack(trackRef.current, ev.clientX - grabPx);
    if (!placed) return null;
    const { f, width } = placed;
    // Under half a pixel from where it began, the key has not moved: mapping its place back to a time is inexact.
    const own = keyTimes[i]!;
    if (Math.abs(f - track.toFraction(own + offset)) * width < 0.5) return own;
    // An empty window puts every time at one place, where every stop would be in reach.
    const free = ev.altKey || !(win.to > win.from);
    // A stop outside the row's reach is no place its key can land.
    const reach = stops.filter((t) => t >= track.min && t <= track.max);
    const ruler = sliderAt(f, { ...track, stops: reach, pull: snapRadiusPx / width, free });
    return keyTimes.find((k) => k + offset === ruler) ?? ruler - offset;
  });

  const onKeyPointerDown = (i: number) => (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!isPrimaryPress(e)) return;
    e.stopPropagation();
    // A key drag belongs to the finger that started it: a second finger's press selects nothing and drags nothing.
    if (sessionRef.current?.active) return;
    onSelect(i);
    if (!drags) return;

    const stops = snapTimes;

    // A press that never travels is a click: it selects and moves nothing.
    const start = { clientX: e.clientX, clientY: e.clientY };
    // The key keeps its place under the pointer: one grabbed off its center moves only as far as the pointer does.
    const pressed = alongTrack(trackRef.current, e.clientX);
    const grabPx = pressed ? (pressed.f - track.toFraction(times[i]! + offset)) * pressed.width : 0;
    let dragging = false;
    let previewed = false;
    // Where the key last had a place to land, kept while the lane has none.
    let landed = times[i]!;
    const traveled = (ev: PointerEvent): boolean => (dragging ||= pastDragThreshold(start, ev, dragPx));
    const landing = (ev: PointerEvent): number => (landed = at.current(ev, grabPx, i, stops, times) ?? landed);

    const end = (): void => {
      setDrag(null);
      sessionRef.current = null;
    };
    // No pointer capture — see `Ruler`, same idiom across the timeline.
    sessionRef.current = openPointerSession(e.currentTarget, e, {
      onMove: (ev) => {
        if (!editable.current) { setDrag(null); return; }
        if (!traveled(ev)) return;
        const t = landing(ev);
        setDrag({ keyIndex: i, t, times });
        if (!onKeyInput) return;
        previewed = true;
        onKeyInput(i, t);
      },
      // A drag released back on its own time changes nothing, so a preview it sent is put back as for a cancel.
      onEnd: (ev) => {
        const t = traveled(ev) && editable.current ? landing(ev) : times[i];
        if (t !== times[i]) onKeyChange(i, t);
        else if (previewed) { onRevert?.(); onCancel?.(); }
        end();
      },
      // The consumer previewed the move through `onKeyInput`; a drag that ends without a release puts it back.
      onCancel: () => {
        end();
        if (!previewed || (gone.current && !reverts.current?.())) return;
        onRevert?.();
        onCancel?.();
      },
    }, { capture: false });
  };

  return { drag, msAt, onKeyPointerDown };
}

import { useLayoutEffect, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import { editRun, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { sliderAt, spanMap, type Edit } from '@weasel-js/ui-input';
import { useSnapRadiusPx } from '../../snap';
import { fromRuler, keyReach, keyTimeAt, toRuler, type RulerMap } from './rulerMap';
import { inWindow, type TimeWindow } from './timeScale';
import { isPrimaryPress } from '@weasel-js/gestures';
import { alongTrack } from '../../alongTrack';
import type { KeyPatch } from './keyPart';
import type { LaneDrag, LaneEdits } from './useTrackEdits';

/** What a lane's pointer reads: its track, the window laid across it, and the keys on it. */
export interface KeyDragArgs {
  trackRef: RefObject<HTMLDivElement | null>;
  window: TimeWindow;
  /** Where the row's own times sit on the ruler. */
  map: RulerMap;
  /** The ruler time no key moves past, the end of what the ruler can show. Default `Infinity`. */
  limit?: number;
  /** Ruler times a dragged key is pulled onto, as they are when it is pressed. */
  snapTimes: readonly number[];
  /** The row's key times, in its own time. */
  times: readonly number[];
  onSelect: (keyIndex: number) => void;
  laneEdits: LaneEdits;
  /** Whether the lane draws its keys as marks to drag, rather than on a graph. */
  marks: boolean;
  own: LaneDrag;
}

/**
 * A lane as a slider track windowed onto the timeline: `msAt` is the row's own time under a pointer, and a key dragged
 * along it is pulled onto `snapTimes` unless Alt is held. `drag` is where the dragged
 * key would land, drawn whether or not the consumer takes previews, with the key times and map it began from.
 */
export function useKeyDrag(a: KeyDragArgs) {
  const { trackRef, window: win, map, limit = Infinity, snapTimes, times, onSelect, laneEdits, marks, own } = a;
  const [placed, setPlaced] = useState<{ edit: Edit<KeyPatch>; keyIndex: number; t: number; times: readonly number[]; map: RulerMap } | null>(null);
  const drag = placed?.edit.open ? placed : null;
  // A closed edit holds the tracks as they were at its press.
  if (placed && !drag) setPlaced(null);
  const snapRadiusPx = useSnapRadiusPx();

  // The track reads ruler times, which `snapTimes` are; the row's keys are in its own.
  const trackOf = (map: RulerMap) => ({ ...keyReach(map, limit), ...spanMap(win) });
  const msAt = (clientX: number): number => fromRuler(map, sliderAt(alongTrack(trackRef.current, clientX)?.f ?? 0, trackOf(map)));
  // Where key `i` would land with the pointer at `clientX`, `grabPx` right of the key's center; `null` while the lane has
  // no width to read a place from (hidden mid-drag), or its window no length to read a time from. Read as the pointer
  // moves, so a window changed mid-drag places the key where its ghost is drawn. The stops are the ones at press: a consumer echoing the preview back would
  // otherwise add the dragged key's own last time to them. A stop on one of the row's keys lands on that key's own
  // time, which mapping the stop back can miss by a rounding error. The map is the one at press too: a timeline played
  // backward starts from its last key, so an echoed preview of that key would move the whole row.
  const at = useLatest((
    clientX: number, alt: boolean, grabPx: number, i: number, stops: readonly number[], keyTimes: readonly number[], map: RulerMap,
  ): number | null => {
    const placed = alongTrack(trackRef.current, clientX - grabPx);
    if (!placed || !(win.to > win.from)) return null;
    const { f, width } = placed;
    const track = trackOf(map);
    // Under half a pixel from where it began, the key has not moved: mapping its place back to a time is inexact.
    const own = keyTimes[i]!;
    if (Math.abs(f - track.toFraction(toRuler(map, own))) * width < 0.5) return own;
    // A stop outside the row's reach is no place its key can land.
    const reach = stops.filter((t) => t >= track.min && t <= track.max && inWindow(win, t));
    const ruler = sliderAt(f, { ...track, stops: reach, pull: snapRadiusPx / width, free: alt });
    return keyTimeAt(map, keyTimes, ruler);
  });

  const begin = (i: number, press: ControlPress): ControlDragRun | null => {
    // A key drag belongs to the finger that started it: a second finger's press selects nothing and drags nothing.
    if (laneEdits.active) return null;
    onSelect(i);
    const edit = laneEdits.begin(i, ['t'], own);
    if (!edit) return null;

    const stops = snapTimes;
    // The key keeps its place under the pointer: one grabbed off its center moves only as far as the pointer does.
    const pressed = alongTrack(trackRef.current, press.at.x);
    const grabPx = pressed ? (pressed.f - trackOf(map).toFraction(toRuler(map, times[i]!))) * pressed.width : 0;
    return editRun(edit, (to, { modifiers }): KeyPatch | null => {
      const t = at.current(to.x, modifiers.alt, grabPx, i, stops, times, map);
      if (t === null) return null;
      setPlaced({ edit, keyIndex: i, t, times, map });
      return { t };
    });
  };
  useLayoutEffect(() => { if (trackRef.current) laneEdits.offer(trackRef.current, marks ? begin : null); });

  return { drag, msAt };
}

/** A key's press is the key's alone, for handlers around it. */
export function keepPress(e: ReactPointerEvent): void {
  if (isPrimaryPress(e)) e.stopPropagation();
}

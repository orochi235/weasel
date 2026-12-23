import { useState } from 'react';
import { instanceRootOf } from '@weasel-js/gestures';
import type { Track } from '@weasel-js/animator';
import type { KeySelection } from './keys';
import { foldsOf } from './lanes';
import { spanClamp } from '@weasel-js/ui-input';
import type { TimeWindow } from './timeScale';

/** A value held here unless `given` is, reporting each change to `onChange` either way. */
export function useHeld<T>(given: T | undefined, initial: T, onChange?: (next: T) => void): [T, (next: T) => void] {
  const [own, setOwn] = useState<T>(initial);
  const set = (next: T): void => {
    if (given === undefined) setOwn(next);
    onChange?.(next);
  };
  return [given !== undefined ? given : own, set];
}

/** The time window a timeline shows: `given` when controlled, else its own, which is the whole duration until zoomed
 *  and is kept inside a duration that shrinks under it. `setWindow` is `undefined` for a window given with no
 *  `onWindowChange`, which nothing can move. */
export function useTimeWindow(given: TimeWindow | undefined, duration: number, onWindowChange?: (w: TimeWindow) => void) {
  // Null until the user zooms in, so the window follows a duration that changes.
  const [own, setOwn] = useState<TimeWindow | null>(null);
  const bounds: TimeWindow = { from: 0, to: duration };
  const setWindow = given !== undefined && !onWindowChange ? undefined : (w: TimeWindow): void => {
    if (given === undefined) setOwn(w.from <= 0 && w.to >= duration ? null : w);
    onWindowChange?.(w);
  };
  return { win: given ?? (own ? spanClamp(own, bounds) : bounds), bounds, setWindow };
}

/** Which nested rows are open, by `LaneRow.fold`, and the folds of `tracks`. Folding one drops a key or segment selection
 *  on a row under it. A track that leaves the tree takes its open rows with it: a later one of its name starts closed. */
export function useFolds(tracks: readonly Track[], sel: {
  selection: KeySelection | null;
  segmentSelection: KeySelection | null;
  selectKey: (sel: KeySelection | null) => void;
  dropSegment: () => void;
}) {
  const [held, setHeld] = useState(() => ({ tracks, folds: foldsOf(tracks), expanded: new Set<string>() as ReadonlySet<string> }));
  let now = held;
  if (held.tracks !== tracks) {
    const kept = new Set<string>();
    const folds = foldsOf(tracks, held.folds, (fold) => kept.add(fold));
    const open = [...held.expanded].filter((fold) => kept.has(fold));
    now = { tracks, folds, expanded: open.length === held.expanded.size ? held.expanded : new Set(open) };
    setHeld(now);
  }
  const { folds, expanded } = now;
  const toggle = (row: { fold: string; key: string }): void => {
    const { fold, key } = row;
    const folding = expanded.has(fold);
    setHeld((prev) => {
      const next = new Set(prev.expanded);
      if (next.has(fold)) next.delete(fold); else next.add(fold);
      return { ...prev, expanded: next };
    });
    if (!folding) return;
    const under = (s: KeySelection | null): boolean => s !== null && isUnder(s.trackPath.join('.'), key);
    if (under(sel.selection)) sel.selectKey(null);
    else if (under(sel.segmentSelection)) sel.dropSegment();
  };
  return { expanded, folds, toggle };
}

/** Whether the row at dotted path `rowKey` is nested under the row at `key`. */
const isUnder = (rowKey: string, key: string): boolean => rowKey.startsWith(`${key}.`);

/** Marks a timeline's root, so a timeline nested inside another (in its key editor) keeps its lanes to itself. */
export const TIMELINE_ROOT = 'data-timeline-root';

/** The lane `el` is in, when that lane belongs to the timeline at `root` rather than to one nested inside it. */
export function ownLaneOf(el: Element, root: Element): Element | null {
  const lane = el.closest?.('[data-lane-key]') ?? null;
  return lane && instanceRootOf(lane, `[${TIMELINE_ROOT}]`) === root ? lane : null;
}

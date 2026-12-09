import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { arrowMove } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';
import { isPrimaryPress } from '@weasel-js/gestures';
import { openPointerSession, type PointerSession } from '@weasel-js/routing';
import type { Track } from '@weasel-js/animator';
import { samePath, type KeyEdit, type KeySelection } from './keys';
import { trackAtPath } from './lanes';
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

/**
 * A timeline's selected key, held unless `given`, and its selected segment, always held here. A key and a segment are
 * one selection: taking either gives up the other, and a key selection arriving through `given` drops the segment.
 * Either is dropped once its track changes by an edit the timeline did not send through `send`, which may have moved
 * its index onto another key; a key selection so dropped is reported as `null`, and stays dropped, the edit undone or
 * not, until another is given. A key the timeline's own edit moved
 * reads as it did before that edit while the consumer has yet to apply it, or declines it, and as it reads after once
 * the tracks show the edit. `inspected` is the selection as it reads in a key drag's preview, once the tracks show it:
 * the preview can re-sort the dragged key to another index.
 */
export function useKeyAndSegment(
  given: KeySelection | null | undefined, tracks: readonly Track[], onSelectionChange?: (sel: KeySelection | null) => void,
) {
  const [held, setHeld] = useHeld<KeySelection | null>(given, null, onSelectionChange);
  // How the held key's track read when it was taken or last seen, and, for one an edit moved, the selection as it read
  // before that edit, kept until the tracks show the edit.
  const [keyPin, setKeyPin] = useState<KeyPin | null>(null);
  const [segment, setSegment] = useState<{ sel: KeySelection; reads: string } | null>(null);
  // The tracks this timeline last sent out: a track reading as it does there changed by the timeline's own edit.
  const [sent, setSent] = useState<readonly Track[] | null>(null);
  const [previewed, setPreviewed] = useState<KeyEdit | null>(null);
  const [givenKey, setGivenKey] = useState(selectionKey(given));
  const nextGivenKey = selectionKey(given);
  if (nextGivenKey !== givenKey) {
    setGivenKey(nextGivenKey);
    if (given) setSegment(null);
  }
  /** How the track at `path` reads now, or `null` when something other than the timeline changed it from `reads`. */
  const readsOwn = (path: readonly number[], reads: string): string | null => {
    const now = trackReading(tracks, path);
    return now === reads || (sent !== null && trackReading(sent, path) === now) ? now : null;
  };

  let stale: string | null = null;
  let selection = held;
  if (held) {
    const id = selectionKey(held);
    const pin = keyPin?.id === id ? keyPin : null;
    const now = pin ? readsOwn(held.trackPath, pin.reads) : trackReading(tracks, held.trackPath);
    if (pin?.dropped) stale = id;
    else if (pin?.before && now !== pin.reads && trackReading(tracks, pin.before.path) === pin.before.reads) selection = pin.before.sel;
    else if (now === null) {
      stale = id;
      setKeyPin({ id, reads: pin!.reads, dropped: true });
    }
    else if (!pin || pin.reads !== now || pin.before) setKeyPin({ id, reads: now });
  } else if (keyPin) setKeyPin(null);
  let segmentNow = segment;
  if (segment) {
    const now = readsOwn(segment.sel.trackPath, segment.reads);
    if (now === null) {
      segmentNow = null;
      setSegment(null);
    }
    else if (now !== segment.reads) setSegment({ ...segment, reads: now });
  }
  const drop = useLatest(() => setHeld(null));
  useEffect(() => { if (stale !== null) drop.current(); }, [stale, drop]);
  // A segment taken while a given key stays given, its consumer not clearing it, is the selection on its own.
  if (stale !== null || segmentNow) selection = null;
  const pv = previewed?.selection;
  const inspected = selection && pv && samePath(pv.trackPath, selection.trackPath)
    && trackReading(tracks, pv.trackPath) === trackReading(previewed.tracks, pv.trackPath) ? pv : selection;
  const shown = useLatest({ inspected, tracks });

  /** Selects `sel`, as it reads in `after` when the same edit changes the tracks. */
  const selectKey = (sel: KeySelection | null, after: readonly Track[] = tracks): void => {
    setHeld(sel);
    setSegment(null);
    setPreviewed(null);
    if (!sel) { setKeyPin(null); return; }
    const was = shown.current;
    const path = (was.inspected ?? sel).trackPath;
    const before = after === tracks ? undefined : { sel: was.inspected, path, reads: trackReading(was.tracks, path) };
    setKeyPin({ id: selectionKey(sel), reads: trackReading(after, sel.trackPath), before });
  };
  const selectSegment = (sel: KeySelection): void => {
    setSegment({ sel, reads: trackReading(tracks, sel.trackPath) });
    if (selection) setHeld(null);
  };
  const dropSegment = (): void => setSegment(null);
  return { selection, inspected, segmentSelection: segmentNow?.sel ?? null, selectKey, selectSegment, dropSegment, send: setSent, preview: setPreviewed };
}

interface KeyPin {
  id: string;
  reads: string;
  before?: { sel: KeySelection | null; path: readonly number[]; reads: string };
  /** Its track changed from outside: the selection is gone, though a selection given may still name it. */
  dropped?: true;
}

/** Which nested rows are open, by `LaneRow.fold`. Folding one drops a key or segment selection on a row under it.
 *  `foldedAway` says whether a row whose lane is unmounting went with a fold, rather than with its track. */
export function useFolds(sel: {
  selection: KeySelection | null;
  segmentSelection: KeySelection | null;
  selectKey: (sel: KeySelection | null) => void;
  dropSegment: () => void;
}) {
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  // The rows folded since the last commit: their lanes unmount in it, before this is cleared.
  const shut = useRef<string[]>([]);
  useEffect(() => { shut.current = []; });
  const toggle = (row: { fold: string; key: string }): void => {
    const { fold, key } = row;
    const folding = expanded.has(fold);
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(fold)) next.delete(fold); else next.add(fold);
      return next;
    });
    if (!folding) return;
    shut.current.push(key);
    const under = (s: KeySelection | null): boolean => s !== null && isUnder(s.trackPath.join('.'), key);
    if (under(sel.selection)) sel.selectKey(null);
    else if (under(sel.segmentSelection)) sel.dropSegment();
  };
  const foldedAway = (rowKey: string): boolean => shut.current.some((key) => isUnder(rowKey, key));
  return { expanded, toggle, foldedAway };
}

/** Whether the row at dotted path `rowKey` is nested under the row at `key`. */
const isUnder = (rowKey: string, key: string): boolean => rowKey.startsWith(`${key}.`);

const selectionKey = (sel: KeySelection | null | undefined): string =>
  (sel ? `${sel.trackPath.join('.')}:${sel.keyIndex}` : String(sel));

/** A track's kind, label, what it animates, and key or event times, with the values of keys sharing a time, which a
 *  reorder among them would otherwise leave unseen: what an index into it is read against. */
function trackReading(tracks: readonly Track[], path: readonly number[]): string {
  const track = trackAtPath(tracks, path);
  if (!track) return '';
  if (track.kind !== 'sampled') {
    const times = track.kind === 'event' ? track.events.map((e) => e.t) : [];
    return `${track.kind}:${track.label ?? ''}:${times.join(',')}`;
  }
  const times = track.keys.map((k, i, keys) => (keys[i - 1]?.t === k.t || keys[i + 1]?.t === k.t ? `${k.t}=${valueReading(k.value)}` : k.t));
  const target = track.target ? `#${valueIdOf(track.target)}` : '';
  return `${track.kind}:${track.label ?? ''}:${JSON.stringify(track.targetName ?? null)}${target}:${times.join(',')}`;
}

let nextValueId = 0;
/** An id for a value that cannot be written out, so two such values still read apart. */
const valueIdOf = createPart((_value: object): number => nextValueId++);

/** A key's value as text: equal values read alike, though rebuilt each render. */
function valueReading(value: unknown): string {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return JSON.stringify(String(value));
  try {
    const text = JSON.stringify(value);
    if (text !== undefined) return text;
  } catch { /* a cycle or a BigInt: read by identity below */ }
  return `#${valueIdOf(value)}`;
}

/**
 * Refuses key edits from the keyboard while a press on the lanes is held: the drag's release commits its track as it
 * began from, and would undo them. `onPointerDownCapture` goes on the lanes, `onKeyDownCapture` on the root, and
 * `pressHeld` says whether one is held, for the edits that come from elsewhere. A press
 * counts as held by the same rules as the drag it starts (a pen's eraser, a blur, a missed release), and is let go
 * once the timeline unmounts.
 */
export function useKeyEditsHeldByPress() {
  // Each pointer pressed on the lanes and not yet let go, so a second finger lifting leaves the first one's drag held.
  const pressed = useRef(new Map<number, PointerSession>());
  useEffect(() => {
    const held = pressed.current;
    return () => {
      for (const session of [...held.values()]) session.cancel();
    };
  }, []);
  const onPointerDownCapture = (e: ReactPointerEvent): void => {
    if (!isPrimaryPress(e)) return;
    const id = e.pointerId;
    const letGo = (): void => { if (pressed.current.get(id) === session) pressed.current.delete(id); };
    // Opened ahead of the drag's own session, so the press lets go before the drag's release commits.
    const session = openPointerSession(e.currentTarget, e, { onEnd: letGo, onCancel: letGo }, { capture: false, escape: false });
    pressed.current.set(id, session);
  };
  const onKeyDownCapture = (e: ReactKeyboardEvent): void => {
    if (pressed.current.size === 0) return;
    if (e.target !== e.currentTarget && !ownLaneOf(e.target as Element, e.currentTarget)) return;
    if (arrowMove(e.key, e.shiftKey) || e.key === 'Delete' || e.key === 'Backspace') e.stopPropagation();
  };
  const pressHeld = (): boolean => pressed.current.size > 0;
  return { onPointerDownCapture, onKeyDownCapture, pressHeld };
}

/** Marks a timeline's root, so a timeline nested inside another (in its key editor) keeps its lanes to itself. */
export const TIMELINE_ROOT = 'data-timeline-root';

/** The lane `el` is in, when that lane belongs to the timeline at `root` rather than to one nested inside it. */
export function ownLaneOf(el: Element, root: Element): Element | null {
  const lane = el.closest?.('[data-lane-key]') ?? null;
  return lane && lane.closest(`[${TIMELINE_ROOT}]`) === root ? lane : null;
}

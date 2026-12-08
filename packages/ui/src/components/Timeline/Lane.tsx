import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type RefObject } from 'react';
import { type Keyframe, type SampledTrack, type TimelineTrack } from '@weasel-js/animator';
import { DisclosureMark } from '../Disclosure';
import type { FocusHoldAttrs } from '../Disabled/controlHold';
import s from './Timeline.module.css';
import { toPercent, windowRun, type TimeWindow } from './timeScale';
import { arrowMove } from '@weasel-js/quantity';
import { steppedWithin } from '../CurveEditor/keyframeEdits';
import { LaneGraph } from './LaneGraph';
import { rowTimes, timelineSpan, type LaneRow } from './lanes';
import { useKeyDrag } from './useKeyDrag';
import { KeyGhost, KeyMarks, SegmentMarks, type MarkHold } from './LaneMarks';

/** One arrow-key step, in ms; shift multiplies by ten. */
const KEY_STEP_MS = 10;

/** How the timeline's hold reaches a lane. */
export interface LaneHold {
  /** Keys move, insert, and delete. */
  edits: boolean;
  /** Keys and segments select, and the row folds. */
  looks: boolean;
  /** Every mark's: -1 takes them out of the tab order. */
  tabIndex: 0 | -1;
  /** On every mark. */
  focus: FocusHoldAttrs;
}

const FREE: LaneHold = { edits: true, looks: true, tabIndex: 0, focus: {} };

export interface LaneProps {
  row: LaneRow;
  window: TimeWindow;
  mode: 'dope' | 'graph';
  /** Index of the selected key on THIS row, or null. */
  selection: number | null;
  onSelectionChange: (keyIndex: number) => void;
  /** Live during a dope-sheet drag. Unset, a canceled drag calls nothing. */
  onKeyInput?: (keyIndex: number, toMs: number) => void;
  /** A dope-sheet drag was canceled: hand back the tracks it began from. */
  onKeyRevert?: () => void;
  /** Once, at the end of a dope-sheet gesture. */
  onKeyChange: (keyIndex: number, toMs: number) => void;
  /** Live during a graph-mode key drag: the row's whole key list, and the dragged key's index in it, or none once the
   *  drag's preview is put back. Unset, a canceled drag calls nothing. */
  onKeysInput?: (keys: readonly Keyframe<number>[], keyIndex?: number) => void;
  /** Once per graph-mode edit: the row's whole key list, and the selected key's index in it. */
  onKeysChange?: (keys: readonly Keyframe<number>[], keyIndex: number | null) => void;
  /** A drag in either mode was canceled, after its preview was put back. */
  onCancel?: () => void;
  onInsert: (atMs: number) => void;
  onExpandedChange: (next: boolean) => void;
  expanded: boolean;
  /** Times a dragged key snaps to. */
  snapTimes: readonly number[];
  /** The ruler time no key is dragged, stepped, or inserted past: the timeline's duration. Default `Infinity`. */
  limit?: number;
  /** Index of the key a selected segment runs INTO, or null. */
  selectedSegment?: number | null;
  onSelectSegment?: (keyIndex: number) => void;
  /** A press on the lane that lands on no key, segment, or handle. */
  onPressEmpty?: () => void;
  /** Default: nothing held. */
  hold?: LaneHold;
  /** Asked as the lane unmounts mid-drag: true when the timeline folded it away, so the drag is put back and canceled
   *  as for Escape. Default: an unmounted drag reports nothing. */
  foldedAway?: () => boolean;
}

export function Lane(props: LaneProps): ReactElement {
  const {
    row, window: win, mode, selection, onKeyInput, onKeyChange, onInsert, expanded, snapTimes,
    limit = Infinity, selectedSegment = null, hold = FREE,
  } = props;
  const { onSelect, onSelectSegment, onPressEmpty, toggleExpanded, mark } = gated(props, hold);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const times = rowTimes(row);
  // Only a numeric sampled row has an honest value axis to graph.
  const graph = mode === 'graph' && row.numeric;
  const refocusRef = useFocusFollowsKey(trackRef, selection);
  const going = useGoing();
  // A drag can re-sort the key to another index, as an arrow step can.
  const onDragEnd = (i: number, t: number): void => { refocusRef.current = true; onKeyChange(i, t); };
  const { drag, msAt, onKeyPointerDown } = useKeyDrag({
    trackRef, window: win, offset: row.offset, limit, snapTimes, times, onSelect, onKeyInput, onKeyChange: onDragEnd, onRevert: props.onKeyRevert, onCancel: props.onCancel, drags: hold.edits && !graph,
    revertsOnUnmount: props.foldedAway,
  });
  const pct = (ms: number): string => toPercent(win, ms + row.offset);
  // A drag draws its keys where they were at press, which a consumer echoing the preview back would otherwise re-sort.
  const shownTimes = drag?.times ?? times;
  const sampledKeys = row.kind === 'sampled' ? (row.track as SampledTrack<number>).keys : [];

  const deletes = hold.edits && row.kind === 'sampled';

  const onKeyDown = markKeys({ edits: hold.edits, last: Math.max(0, limit - row.offset), onKeyChange, onSelect, refocus: refocusRef });

  return (
    <div className={s.lane} data-lane-key={row.key} data-depth={row.depth} data-mode={mode} data-graph={graph ? 'true' : undefined}>
      <LaneLabel row={row} mark={mark} expanded={expanded} toggleExpanded={toggleExpanded} />
      <div
        className={s.laneTrack}
        ref={trackRef}
        data-testid="timeline-lane-track"
        onPointerDown={(e) => {
          if ((e.target as Element).closest('[data-keyframe-index], [data-handle-index], [data-segment-index]')) return;
          onPressEmpty?.();
        }}
        onKeyDown={(e) => {
          // The timeline deletes the key as this bubbles up; focus goes to the key it selects in its place.
          if (deletes && (e.key === 'Delete' || e.key === 'Backspace') && (e.target as Element).closest('[data-keyframe-index]')) refocusRef.current = true;
        }}
        onDoubleClick={(e) => {
          if (row.kind !== 'sampled' || !hold.edits) return;
          if ((e.target as Element).closest('[data-keyframe-index], [data-handle-index]')) return;
          onInsert(msAt(e.clientX));
        }}
      >
        <AfterEnd end={row.end} win={win} />
        {graph ? (
          <LaneGraph
            keys={sampledKeys}
            label={row.label}
            window={win}
            offset={row.offset}
            limit={limit}
            played={{ from: row.start, to: row.end }}
            snapTimes={snapTimes}
            selection={selection}
            selectedSegment={selectedSegment}
            onSelect={onSelect}
            onSelectSegment={onSelectSegment}
            // Not held back with `edits`, which refuses new previews: a hold arriving mid-drag still puts one back.
            onKeysInput={props.onKeysInput}
            // A drag can re-sort the key, as in the dope sheet.
            onKeysChange={(keys, keyIndex) => {
              if (!hold.edits) return;
              refocusRef.current = true;
              props.onKeysChange?.(keys, keyIndex);
            }}
            onCancel={props.onCancel}
            edits={hold.edits}
            mark={mark}
            putsBack={() => !going.current || (props.foldedAway?.() ?? false)}
          />
        ) : (
          <>
            {row.kind === 'timeline' ? <NestedBar track={row.track as TimelineTrack} row={row} win={win} /> : null}
            {row.kind === 'sampled' ? (
              <SegmentMarks
                times={shownTimes} label={row.label} offset={row.offset} win={win} mark={mark}
                selectedSegment={selectedSegment} onSelectSegment={onSelectSegment}
              />
            ) : null}
            <KeyMarks
              row={row} times={shownTimes} win={win} pct={pct} mark={mark} selection={selection} draggedIndex={drag?.keyIndex}
              onKeyPointerDown={onKeyPointerDown} onKeyDown={onKeyDown} onSelect={onSelect}
            />

            {drag ? <KeyGhost event={row.kind === 'event'} left={pct(drag.t)} /> : null}
          </>
        )}
      </div>
    </div>
  );
}

const ignore = (): void => {};

/** The lane's presses that only choose or look, refused while it is disabled, and what each mark carries of the hold. */
function gated(props: LaneProps, hold: LaneHold) {
  return {
    onSelect: hold.looks ? props.onSelectionChange : ignore,
    onSelectSegment: hold.looks ? props.onSelectSegment : undefined,
    onPressEmpty: hold.looks ? props.onPressEmpty : undefined,
    toggleExpanded: hold.looks ? () => props.onExpandedChange(!props.expanded) : ignore,
    mark: { tabIndex: hold.tabIndex, ...hold.focus },
  };
}

/** A key mark's keys: the arrows step it, unless the lane refuses edits, and Enter or Space selects it. `refocus` is
 *  set only for a key that will change, or a render for another reason would pull focus to the selected key. */
function markKeys({ edits, last, onKeyChange, onSelect, refocus }: {
  edits: boolean;
  /** The latest time, in the row's own, a step lands on. */
  last: number;
  onKeyChange: LaneProps['onKeyChange'];
  onSelect: (keyIndex: number) => void;
  refocus: { current: boolean };
}) {
  return (i: number, t: number) => (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const dx = arrowMove(e.key, e.shiftKey)?.dx ?? 0;
    if (dx !== 0 && edits) {
      e.preventDefault();
      const to = steppedWithin(t, t + dx * KEY_STEP_MS, [0, last]);
      if (to !== t) {
        refocus.current = true;
        onKeyChange(i, to);
      }
    }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(i); }
  };
}

/** The row's name, and for a nested timeline the disclosure that folds it. */
function LaneLabel({ row, mark, expanded, toggleExpanded }: {
  row: LaneRow;
  mark: MarkHold;
  expanded: boolean;
  toggleExpanded: () => void;
}) {
  const labelId = useId();
  return (
    <div className={s.laneLabel} style={{ '--depth': row.depth } as CSSProperties}>
      {row.kind === 'timeline' ? (
        <span
          role="button"
          {...mark}
          aria-labelledby={labelId}
          aria-expanded={expanded}
          data-testid="timeline-disclosure"
          className={s.disclosure}
          onClick={toggleExpanded}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleExpanded(); } }}
        >
          <DisclosureMark open={expanded} />
        </span>
      ) : null}
      <span id={labelId} className={s.laneName}>{row.label}</span>
    </div>
  );
}

/** A collapsed nested timeline's run on the ruler, cut where the timelines around it start and stop playing it; an
 *  endless one runs off the window's end. */
function NestedBar({ track, row, win }: { track: TimelineTrack; row: LaneRow; win: TimeWindow }) {
  const start = row.offset + track.at;
  const stop = Math.min(start + timelineSpan(track.timeline), row.end);
  return <div className={s.nestedBar} data-testid="timeline-nested" style={windowRun(win, Math.max(start, row.start), stop)} />;
}

/** The stretch of a lane past where its timelines stop playing it. */
function AfterEnd({ end, win }: { end: number; win: TimeWindow }) {
  if (!(end < win.to)) return null;
  return <div aria-hidden="true" className={s.afterEnd} data-testid="timeline-after-end" style={{ left: toPercent(win, Math.max(end, win.from)), right: 0 }} />;
}

/** Set as the lane unmounts, ahead of its children's cleanups: a drag they cancel then may be on tracks no longer the
 *  consumer's. */
function useGoing() {
  const going = useRef(false);
  useLayoutEffect(() => {
    going.current = false;
    return () => { going.current = true; };
  }, []);
  return going;
}

/** A keyboard move can re-sort the key to another index, and a delete selects another: set `refocus` and focus follows
 *  the selected key there once the lane renders, or with none, the nearest focusable element around the lane. */
function useFocusFollowsKey(trackRef: RefObject<HTMLDivElement | null>, selection: number | null) {
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const marks = trackRef.current?.querySelectorAll<HTMLElement | SVGElement>('[data-keyframe-index]');
    // Not from wherever focus went since: a key that asked for this may have changed nothing.
    const at = document.activeElement;
    if (at !== null && at !== document.body && ![...(marks ?? [])].includes(at as HTMLElement)) return;
    const next = selection === null ? undefined : [...(marks ?? [])].find((m) => m.getAttribute('data-keyframe-index') === String(selection));
    // With no key left to take it, focus stays inside the timeline rather than falling to the page.
    (next ?? trackRef.current?.closest<HTMLElement>('[tabindex]'))?.focus();
  });
  return refocus;
}

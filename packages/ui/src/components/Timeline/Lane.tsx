import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactElement, type RefObject } from 'react';
import type { SampledTrack } from '@weasel-js/animator';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { DisclosureMark } from '../Disclosure';
import type { FocusHoldAttrs } from '../Disabled/controlHold';
import s from './Timeline.module.css';
import { inWindow, toPercent, windowRun, type TimeWindow } from './timeScale';
import { arrowMove } from '@weasel-js/quantity';
import { steppedWithin } from '../CurveEditor/keyframeEdits';
import { LaneGraph } from './LaneGraph';
import { nestedSpan, playedWindow, rowTimes, type LaneRow } from './lanes';
import { keyBounds, toRuler } from './rulerMap';
import { keepPress, useKeyDrag } from './useKeyDrag';
import { useDrawn, type LaneEdits } from './useTrackEdits';
import { KeyGhost, KeyMarks, SegmentMarks, type MarkHold } from './LaneMarks';

/** One arrow-key step along the ruler, in ms; shift multiplies by ten. */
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
  laneEdits: LaneEdits;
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
}

export function Lane(props: LaneProps): ReactElement {
  const {
    row, window: win, mode, selection, laneEdits, expanded, snapTimes,
    limit = Infinity, selectedSegment = null, hold = FREE,
  } = props;
  const { onSelect, onSelectSegment, onPressEmpty, toggleExpanded, mark } = gated(props, hold);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const times = rowTimes(row);
  // Only a numeric sampled row has an honest value axis to graph.
  const graph = mode === 'graph' && row.numeric;
  const refocusRef = useFocusFollowsKey(trackRef, selection);
  // An edit can re-sort the key to another index.
  const onLanded = (): void => { refocusRef.current = true; };
  const drawsKeys = useDrawn(!graph);
  const { drag, msAt } = useKeyDrag({
    trackRef, window: win, map: row.map, limit, snapTimes, times, onSelect, laneEdits, marks: !graph,
    own: { live: () => drawsKeys.current, landed: onLanded },
  });
  // A drag draws its keys where they were at press, which a consumer echoing the preview back would otherwise re-sort,
  // or, on a timeline played backward from its last key, move out from under the pointer.
  const map = drag?.map ?? row.map;
  const pct = (ms: number): string => toPercent(win, toRuler(map, ms));
  const shownTimes = drag?.times ?? times;
  const sampledKeys = row.kind === 'sampled' ? (row.track as SampledTrack<number>).keys : [];

  const deletes = hold.edits && row.kind === 'sampled';

  const onKeyDown = markKeys({
    edits: hold.edits, bounds: keyBounds(row.map, times, limit), step: KEY_STEP_MS / row.map.scale, onSelect,
    onStep: (i, t) => laneEdits.step(i, { t }, onLanded),
  });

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
          if (deletes && !laneEdits.active && (e.key === 'Delete' || e.key === 'Backspace') && (e.target as Element).closest('[data-keyframe-index]')) refocusRef.current = true;
        }}
        onDoubleClick={(e) => {
          if (row.kind !== 'sampled' || !hold.edits) return;
          if ((e.target as Element).closest('[data-keyframe-index], [data-handle-index]')) return;
          laneEdits.insert(msAt(e.clientX));
        }}
      >
        <AfterEnd end={row.end} win={win} />
        {graph ? (
          <LaneGraph
            keys={sampledKeys}
            label={row.label}
            window={win}
            map={row.map}
            limit={limit}
            played={playedWindow(row)}
            snapTimes={snapTimes}
            selection={selection}
            selectedSegment={selectedSegment}
            onSelect={onSelect}
            onSelectSegment={onSelectSegment}
            laneEdits={laneEdits}
            onLanded={onLanded}
            edits={hold.edits}
            mark={mark}
          />
        ) : (
          <>
            {row.kind === 'timeline' ? <NestedBar row={row} win={win} /> : null}
            {row.kind === 'sampled' ? (
              <SegmentMarks
                times={shownTimes} label={row.label} map={map} win={win} mark={mark}
                selectedSegment={selectedSegment} onSelectSegment={onSelectSegment}
              />
            ) : null}
            <KeyMarks
              row={row} times={shownTimes} map={map} win={win} pct={pct} mark={mark} selection={selection} draggedIndex={drag?.keyIndex}
              onKeyPointerDown={keepPress} onKeyDown={onKeyDown} onSelect={onSelect}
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

/** A key mark's keys: the arrows step it, unless the lane refuses edits, and Enter or Space selects it. */
function markKeys({ edits, bounds, step, onStep, onSelect }: {
  edits: boolean;
  /** The times, in the row's own, a step lands between. */
  bounds: readonly [number, number];
  /** One step to the right, in the row's own time: below 0 on a row played backward. */
  step: number;
  onStep: (keyIndex: number, toMs: number) => void;
  onSelect: (keyIndex: number) => void;
}) {
  return (i: number, t: number) => (e: ReactKeyboardEvent<HTMLDivElement>): void => {
    const dx = arrowMove(e.key, e.shiftKey)?.dx ?? 0;
    if (dx !== 0 && edits) {
      e.preventDefault();
      const to = steppedWithin(t, t + dx * step, bounds);
      if (to !== t) onStep(i, Math.max(0, to));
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

/** A nested timeline's run on the ruler, cut where its window and the timelines around it stop playing it; an
 *  endless one runs off the window's end, and an empty one is drawn as a mark at its time. */
function NestedBar({ row, win }: { row: LaneRow; win: TimeWindow }) {
  const span = nestedSpan(row);
  if (!span) return null;
  const [from, to] = span;
  const shows = from === to ? inWindow(win, from) : Math.max(from, win.from) < Math.min(to, win.to);
  if (!shows) return null;
  return <div className={s.nestedBar} data-testid="timeline-nested" style={windowRun(win, ...span)} />;
}

/** The stretch of a lane past where its timelines stop playing it. */
function AfterEnd({ end, win }: { end: number; win: TimeWindow }) {
  if (!(end < win.to)) return null;
  return <div aria-hidden="true" className={s.afterEnd} data-testid="timeline-after-end" style={{ left: toPercent(win, Math.max(end, win.from)), right: 0 }} />;
}

/** A keyboard move can re-sort the key to another index, and a delete selects another: set `refocus` and focus follows
 *  the selected key there once the lane renders, or with none, the nearest focusable element around the lane. */
function useFocusFollowsKey(trackRef: RefObject<HTMLDivElement | null>, selection: number | null) {
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const track = trackRef.current;
    if (!track) return;
    const marks = [...track.querySelectorAll<HTMLElement | SVGElement>('[data-keyframe-index]')];
    // Not from wherever focus went since: a key that asked for this may have changed nothing.
    if (!focusIsNowhere(track) && !marks.includes(activeNear(track) as HTMLElement)) return;
    const next = selection === null ? undefined : marks.find((m) => m.getAttribute('data-keyframe-index') === String(selection));
    // With no key left to take it, focus stays inside the timeline rather than falling to the page.
    (next ?? track.closest<HTMLElement>('[tabindex]'))?.focus();
  });
  return refocus;
}

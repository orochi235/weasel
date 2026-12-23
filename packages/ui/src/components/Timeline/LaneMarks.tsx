import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import type { MarkHold } from '../Disabled/controlHold';
import s from './Timeline.module.css';
import { useFieldLocale } from '../../useFieldLocale';
import { inWindow, markPlacesOf, markTimeText, windowRun, type TimeWindow } from './timeScale';
import { playedWindow, type LaneRow } from './lanes';
import { rulerSpan, toRuler, type RulerMap } from './rulerMap';

export type { MarkHold };

/** One focusable segment per pair of neighboring keys, named by the key it runs into, cut to the window so no part of it
 *  hangs into the label column. One wholly outside the window leaves the tab order. */
export function SegmentMarks({ times, label, map, win, mark, selectedSegment, onSelectSegment }: {
  /** The row's key times, the same list its key marks are drawn from. */
  times: readonly number[];
  label: string;
  /** Where the row's own times sit on the ruler, which its names read. */
  map: RulerMap;
  win: TimeWindow;
  mark: MarkHold;
  selectedSegment: number | null;
  onSelectSegment?: (keyIndex: number) => void;
}): ReactElement {
  const locale = useFieldLocale();
  return (
    <>
      {times.slice(1).map((t, idx) => {
        const i = idx + 1;
        const [from, to] = rulerSpan(map, times[i - 1], t);
        return (
          <div
            key={`seg-${i}`}
            role="button"
            {...mark}
            tabIndex={to < win.from || from > win.to ? -1 : mark.tabIndex}
            aria-label={`${label} segment into ${markTimeText(toRuler(map, t), locale, markPlacesOf(win))}`}
            aria-current={selectedSegment === i ? 'true' : undefined}
            data-testid="timeline-segment"
            data-segment-index={i}
            className={s.segment}
            style={windowRun(win, from, to)}
            onClick={() => onSelectSegment?.(i)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectSegment?.(i); } }}
          />
        );
      })}
    </>
  );
}

/** One focusable mark per key or event on a row, at its time. One outside the window takes no presses and leaves the tab
 *  order: the part the track's clip margin still draws hangs over the label column or past the track's end. */
export function KeyMarks({ row, times, map, win, pct, mark, selection, draggedIndex, onKeyPointerDown, onKeyDown, onSelect }: {
  row: LaneRow;
  times: readonly number[];
  map: RulerMap;
  win: TimeWindow;
  pct: (ms: number) => string;
  mark: MarkHold;
  selection: number | null;
  draggedIndex: number | undefined;
  onKeyPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onKeyDown: (i: number, t: number) => (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  /** A click with no press behind it, as assistive technology sends to activate a button. */
  onSelect: (i: number) => void;
}): ReactElement {
  const event = row.kind === 'event';
  const locale = useFieldLocale();
  const played = playedWindow(row);
  return (
    <>
      {times.map((t, i) => {
        const at = toRuler(map, t);
        return <div
          key={i}
          role="button"
          {...mark}
          tabIndex={inWindow(win, at) ? mark.tabIndex : -1}
          aria-label={`${row.label} ${event ? 'event' : 'key'} at ${markTimeText(at, locale, markPlacesOf(win))}`}
          aria-current={selection === i ? 'true' : undefined}
          data-testid={event ? 'timeline-event' : 'timeline-key'}
          data-keyframe-index={i}
          data-dragging={draggedIndex === i ? 'true' : undefined}
          data-past={at < played.from || at > played.to ? 'true' : undefined}
          data-off-window={inWindow(win, at) ? undefined : 'true'}
          className={event ? s.eventMark : s.key}
          style={{ left: pct(t) }}
          onPointerDown={onKeyPointerDown}
          onClick={(e) => { if (e.detail === 0) onSelect(i); }}
          onDoubleClick={(e) => e.stopPropagation()}
          onKeyDown={onKeyDown(i, t)}
        />;
      })}
    </>
  );
}

/** Where a dragged key would land, drawn over the committed key it moves from. */
export function KeyGhost({ event, left }: { event: boolean; left: string }) {
  return <div aria-hidden="true" data-testid="timeline-key-ghost" className={event ? s.eventGhost : s.keyGhost} style={{ left }} />;
}

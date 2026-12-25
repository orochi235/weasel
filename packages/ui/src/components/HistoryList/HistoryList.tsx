import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { observeLaidOut } from '@weasel-js/react';
import { ownMatches } from '@weasel-js/gestures';
import type { DisableableProps } from '../Disabled';
import { ItemList, type ItemListRow } from '../ItemList';
import { revealInBox } from '../../revealInBox';
import s from './HistoryList.module.css';

/** Marks a history's scrolling box, so one drawn inside another keeps its rows to itself. */
const HISTORY_ROOT = 'data-history-list';

/** One state the list can jump to. */
export interface HistoryListEntry {
  /** Stable identity, the row's React key. */
  id: string;
  label: ReactNode;
}

/** Props for {@link HistoryList}. Disabled, it still shows its rows and jumps to none of them. */
export interface HistoryListProps extends DisableableProps {
  /** Every state, oldest first. A history whose base state has no entry of its
   *  own puts one first ("Initial"), so the list can unwind all the way. */
  entries: readonly HistoryListEntry[];
  /** Index into `entries` of the state in effect. Entries after it are
   *  redoable: present, but not applied. */
  current: number;
  /** A row was picked: go to the state at `index`. */
  onJump(index: number): void;
  /** Names the list. Default `'History'`. */
  'aria-label'?: string;
  /** Shown in place of the rows when there are none. */
  empty?: ReactNode;
  /** Class on the outermost element, the scrolling box. */
  className?: string;
}

/**
 * An undo history as a list, oldest on top. The current state is selected and
 * rules a line under itself, and the redoable states after it are dimmed.
 * Picking a row, by click or Enter, jumps there.
 */
export function HistoryList({
  entries, current, onJump, 'aria-label': ariaLabel = 'History', empty, className, disabled, disabledReason,
}: HistoryListProps) {
  const rows: ItemListRow[] = entries.map((entry, i) => ({
    id: entry.id,
    label: entry.label,
    muted: i > current,
    selected: i === current,
    className: i === current ? `${s.row} ${s.current}` : s.row,
    rowProps: { 'data-row-index': i },
  }));
  const scroller = useRef<HTMLDivElement>(null);
  const ids = entries.map((entry) => entry.id).join('\n');
  const count = entries.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `ids` is a trigger, not a read: replaced entries move the row.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    // A row bounds the search as a history does: its label may hold anything, marked the same or not. An empty
    // history has no rows, whatever its empty state holds.
    const rows = count === 0 ? [] : ownMatches(box, '[data-row-index]', `[${HISTORY_ROOT}], [data-row-index]`);
    const row = rows.find((r) => r.dataset.rowIndex === String(current));
    if (!row) return;
    const reveal = (): void => revealInBox(row, box);
    reveal();
    if (typeof ResizeObserver === 'undefined') return;
    // A pane that turns visible, or rows that wrap anew, move the row with no change to the entries.
    const observer = new ResizeObserver(reveal);
    observeLaidOut(observer, box);
    for (const r of rows) observeLaidOut(observer, r);
    return () => observer.disconnect();
  }, [current, ids, count]);
  return (
    <div ref={scroller} {...{ [HISTORY_ROOT]: '' }} className={className ? `${s.scroller} ${className}` : s.scroller}>
      <ItemList
        rows={rows}
        empty={empty}
        disabled={disabled}
        disabledReason={disabledReason}
        selectionMode="single"
        onAction={(_id, i) => onJump(i)}
        containerProps={{ 'aria-label': ariaLabel }}
      />
    </div>
  );
}

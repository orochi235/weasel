import { shownLayoutOf } from '@weasel-js/gestures';
import { useLayoutEffect, useRef, useState } from 'react';
import { sameList, useLatest, watchResize } from '@weasel-js/react';
import type { ReorderGhost } from '../../useReorderDragList';
import { DragGhost } from '../DragGhost';
import { ghostCopy } from '../DragGhost/ghostCopy';
import s from './DataGrid.module.css';

interface DataGridGhostProps {
  ghost: ReorderGhost;
  /** The grid's table, whose header row the ghost's columns are measured against. */
  from: HTMLTableElement;
  /** The dragged rows' live `<tr>`s, in the order they are drawn. */
  rows: () => readonly HTMLTableRowElement[];
  /** Changes whenever the grid's columns do, which takes the copy again. */
  columns: readonly unknown[];
  colCount: number;
}

/**
 * The dragged rows drawn again under the pointer: static copies of their live `<tr>`s, so a cell's component does not
 * mount a second time, its columns as wide as the grid's header cells are now, its drag handle and disclosure cells
 * left empty.
 */
export function DataGridGhost({ ghost, from, rows, columns, colCount }: DataGridGhostProps) {
  const { widths, layoutWidth } = useTableWidths(from, columns, colCount);
  const body = useRef<HTMLTableSectionElement>(null);
  const liveRows = useLatest(rows);
  const dragged = ghost.ids.join('\n');
  useLayoutEffect(() => {
    body.current?.replaceChildren(...liveRows.current().map(ghostRow));
  }, [liveRows, dragged, columns, colCount]);
  return (
    <DragGhost at={{ ...ghost, layoutWidth }} from={from}>
      <table className={`${s.table} ${s.ghostTable}`}>
        <colgroup>
          {/* Each width is measured off the live grid, known only at runtime. */}
          {widths.map((w, i) => <col key={i} style={{ width: w }} />)}
        </colgroup>
        <tbody ref={body} />
      </table>
    </DragGhost>
  );
}

/** The grid's own drag state comes off a copied row, and its handle and disclosure cells are emptied. */
const DRAG_CLASSES = [s.dragging, s.dropBefore, s.dropAfter];
const EMPTIED_CELLS = [s.handleCell, s.detailCell];

function ghostRow(tr: HTMLTableRowElement): HTMLTableRowElement {
  const copy = ghostCopy(tr);
  copy.classList.remove(...DRAG_CLASSES.filter(Boolean));
  for (const cell of copy.cells) {
    if (EMPTIED_CELLS.some((c) => c && cell.classList.contains(c))) cell.replaceChildren();
  }
  return copy;
}

/** `table`'s header cells. */
function headerCells(table: HTMLTableElement): HTMLTableCellElement[] {
  return Array.from(table.tHead?.rows[0]?.cells ?? []);
}

function measureTable(table: HTMLTableElement) {
  return {
    widths: headerCells(table).map((cell) => cell.offsetWidth),
    layoutWidth: shownLayoutOf(table).width,
  };
}

function useTableWidths(table: HTMLTableElement, columns: readonly unknown[], colCount: number) {
  const [size, setSize] = useState(() => measureTable(table));
  useLayoutEffect(() => {
    const read = () => {
      const next = measureTable(table);
      setSize((prev) => prev.layoutWidth === next.layoutWidth && sameList(prev.widths, next.widths) ? prev : next);
    };
    read();
    return watchResize([table, ...headerCells(table)], read, { box: 'border-box' });
  }, [table, columns, colCount]);
  return size;
}

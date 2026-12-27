import type { KeyboardEvent } from 'react';
import { walkControls } from '../../rowControls';
import { CONTROLS_ATTR } from './TreeRowControls';

/**
 * A key pressed inside a treegrid row's control cell, with the row as `currentTarget`. Up and Down still move
 * between rows, by `go`, unless Alt, Ctrl, or Meta is held; Left, Right and Escape walk the controls, and step back to the row past the first.
 * Returns whether the key came from the cell: every other key there, and one a control has already prevented the
 * default of, is the control's own, and not the tree's.
 */
export function controlCellKey(e: KeyboardEvent<HTMLElement>, go: (delta: -1 | 1, extend: boolean) => void): boolean {
  const cell = (e.target as Element).closest<HTMLElement>(`[${CONTROLS_ATTR}]`);
  if (!cell || !e.currentTarget.contains(cell)) return false;
  if (e.defaultPrevented) return true;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (e.altKey || e.ctrlKey || e.metaKey) return true;
    e.preventDefault();
    go(e.key === 'ArrowDown' ? 1 : -1, e.shiftKey);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Escape') {
    walkControls(e, cell, e.currentTarget, false);
  }
  return true;
}

/** Right on a leaf or an open branch steps into the row's controls, as a treegrid steps into a row's cells. A closed
 *  branch opens first; a row with no controls, or none in reach, is left to the tree's keys. */
export function enterControls(e: KeyboardEvent<HTMLElement>, closedBranch: boolean): boolean {
  if (closedBranch) return false;
  const cell = e.currentTarget.querySelector<HTMLElement>(`[${CONTROLS_ATTR}]`);
  return !!cell && walkControls(e, cell, e.currentTarget, true);
}

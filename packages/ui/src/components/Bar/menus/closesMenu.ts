import type { KeyboardEvent } from 'react';
import { BAR_HOST } from '../reorder/barMarks';
import type { BarFold } from '../fold/useBarFold';

/**
 * Whether `e` is Escape in a cell a bar's open More menu holds, closing the menu if so. The cell's events pass through
 * the bar rather than the menu's popover, which so never hears them.
 */
export function closesMenu(e: KeyboardEvent<HTMLElement>, fold: Pick<BarFold, 'open' | 'setOpen'>): boolean {
  if (e.key !== 'Escape' || !fold.open || e.defaultPrevented || e.nativeEvent.isComposing || e.repeat) return false;
  const target = e.target as Element;
  if (e.currentTarget.contains(target) || target.closest(`[${BAR_HOST}]`) === null) return false;
  e.preventDefault();
  e.stopPropagation();
  fold.setOpen(false);
  return true;
}

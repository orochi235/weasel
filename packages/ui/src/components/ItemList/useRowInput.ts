import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { isElement, isInControlWithin, modHeld, pressedElementOf } from '@weasel-js/gestures';
import type { ListMode } from '@weasel-js/ui-logic';
import { modsOf } from '../../useReorderDragList';
import { useRowNavigation } from '../../useRowNavigation';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { walkControls } from '../../rowControls';
import { inlineDirection } from '../../useRovingTabIndex';
import type { ItemListProps, ItemListRow } from './ItemList';
import s from './ItemList.module.css';
import { CUT_SLOT_ATTR } from './cutDrag';

/** Selects a grid row's cell of controls. */
export const TRAILING_CELL = `.${s.trailing}`;

function trailingCellOf(row: HTMLElement | null): HTMLElement | null {
  return row?.querySelector<HTMLElement>(`:scope > ${TRAILING_CELL}`) ?? null;
}

const ROW_KEYS_Y = ['ArrowUp', 'ArrowDown'] as const;
const ROW_KEYS_X = ['ArrowLeft', 'ArrowRight'] as const;
const WALK_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape']);

/** What a list's row input reads, as of this render. */
export interface RowInputs extends Pick<ItemListProps, 'onAction' | 'onNudge' | 'onSelectRange'> {
  rows: readonly ItemListRow[];
  mode: ListMode;
  /** Activation and range moves report: the list is not disabled. */
  looks: boolean;
  /** Rows move by key: the list is neither disabled nor read-only. */
  moves: boolean;
  /** Shift+Up/Down and Shift+Home/End report a range, in a multi-select list. */
  ranges: boolean;
  /** Which way the rows run: `x` moves between rows with Left and Right, and into a grid row's controls with Down. */
  axis: 'x' | 'y';
  /** Mod+Enter on a row: start a group at it. Unset, the key activates as Enter does. */
  onCutAbove?(id: string): void;
}

/**
 * How an item list's rows take input: which element of each takes focus, moving between rows and into a grid row's
 * controls by key, and activating a row by click or key with the modifiers held. A row's own handler runs first, and
 * `preventDefault()` in it keeps the list out.
 */
export function useRowInput({ rows, mode, looks, moves, ranges, axis, onAction, onNudge, onSelectRange, onCutAbove }: RowInputs) {
  /** The element of each row that takes focus: the row itself, or in a grid its label cell. */
  const targets = useRef(new Map<string, HTMLElement>());
  const detachedFocus = useRef<{ id: string; el: HTMLElement } | null>(null);
  useLayoutEffect(() => {
    const previous = detachedFocus.current;
    detachedFocus.current = null;
    if (!previous) return;
    const next = targets.current.get(previous.id);
    if (next && next !== previous.el && (activeNear(next) === previous.el || focusIsNowhere(next))) next.focus();
  });
  const indexOf = (id: string): number => rows.findIndex((r) => r.id === id);
  /** The row a Shift press is about to focus, when that press extends a range: its focus keeps the anchor. */
  const extendingPress = useRef<string | null>(null);
  /** Whether a click or Space with `shift` held extends the range, so the anchor stays: a list has one anchor, whichever
   *  input extends from it. With no anchor among the rows, the pressed row becomes it. */
  const extendsRange = (shift: boolean) => ranges && shift && rows.some((r) => r.id === nav.anchor.current);
  const nav = useRowNavigation<HTMLDivElement>({
    rows,
    isSelected: (id) => !!rows.find((r) => r.id === id)?.selected,
    target: (id) => targets.current.get(id),
    anchorOnFocus: true,
    orientation: axis === 'x' ? 'horizontal' : 'vertical',
    ...(ranges && onSelectRange ? {
      onExtend: (to: string, from: string) => {
        let at = rows.findIndex((r) => r.id === nav.anchor.current);
        if (at < 0) {
          nav.anchor.current = from;
          at = indexOf(from);
        }
        const end = indexOf(to);
        onSelectRange(rows.slice(Math.min(at, end), Math.max(at, end) + 1).map((r) => r.id), rows[at]?.id ?? from);
      },
    } : {}),
    ...(onNudge && moves ? { onNudge: (id: string, delta: -1 | 1) => onNudge(id, indexOf(id), delta) } : {}),
    onAction: (id, mods) => {
      if (!extendsRange(mods.shiftKey)) nav.anchor.current = id;
      if (looks) onAction?.(id, indexOf(id), mods);
    },
  });

  const onKeyDown = (row: ItemListRow, i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    row.rowProps?.onKeyDown?.(e);
    if (e.defaultPrevented) return;
    const target = targets.current.get(row.id);
    if (!target) return;
    const onTarget = e.target === target;
    const controlCell = mode === 'grid'
      ? trailingCellOf(e.currentTarget)
      : null;
    if (!onTarget && !controlCell?.contains(e.target as Node)) return;

    if (onTarget && onCutAbove && e.key === 'Enter' && modHeld(e) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      onCutAbove(row.id);
      return;
    }
    if (onTarget && nav.onKeyDown(row.id, e)) return;
    const [back, on] = axis === 'y' ? ROW_KEYS_Y
      : inlineDirection(e.currentTarget) === 'rtl' ? [ROW_KEYS_X[1], ROW_KEYS_X[0]] : ROW_KEYS_X;
    if (e.key === back || e.key === on) {
      // From a row's controls, the keys along the list still move between rows.
      e.preventDefault();
      nav.go(row.id, i + (e.key === on ? 1 : -1), e.shiftKey);
      return;
    }
    if (controlCell && (WALK_KEYS.has(e.key))) walkControls(e, controlCell, target, onTarget, axis === 'x' ? 'vertical' : 'horizontal');
  };

  const onClick = (row: ItemListRow, i: number) => (e: MouseEvent<HTMLDivElement>) => {
    extendingPress.current = null;
    row.rowProps?.onClick?.(e);
    const pressed = pressedElementOf(e.nativeEvent);
    if (e.defaultPrevented || isInControlWithin(pressed, e.currentTarget)) return;
    // React bubbles a click from a portal its controls opened (a menu) through the row; it is not a press on it.
    if (!e.currentTarget.contains(e.target as Node)) return;
    const nested = isElement(pressed) && pressed.closest(
      `.${s.row}:is([role="row"], [role="option"]), [${CUT_SLOT_ATTR}][tabindex]`,
    );
    if (nested && nested !== e.currentTarget && e.currentTarget.contains(nested)) return;
    if (!extendsRange(e.shiftKey)) nav.anchor.current = row.id;
    if (looks) onAction?.(row.id, i, modsOf(e));
  };

  // A press focuses its row before it clicks. Capture, so a child that stops the press still has it noted.
  const onPointerDownCapture = (row: ItemListRow) => (e: PointerEvent<HTMLDivElement>) => {
    row.rowProps?.onPointerDownCapture?.(e);
    extendingPress.current = extendsRange(e.shiftKey) ? row.id : null;
  };

  const onFocus = (row: ItemListRow) => (e: FocusEvent<HTMLDivElement>) => {
    row.rowProps?.onFocus?.(e);
    const keep = extendingPress.current === row.id;
    extendingPress.current = null;
    if (e.defaultPrevented || e.target !== targets.current.get(row.id)) return;
    const anchor = nav.anchor.current;
    nav.onFocus(row.id);
    if (keep) nav.anchor.current = anchor;
  };

  const targetRef = (id: string) => (el: HTMLElement | null) => {
    if (el) targets.current.set(id, el);
    else {
      const previous = targets.current.get(id);
      if (previous && activeNear(previous) === previous) detachedFocus.current = { id, el: previous };
      targets.current.delete(id);
    }
  };

  return { nav, tabStop: nav.tabStop, rowRef: nav.rowRef, targetRef, onKeyDown, onClick, onPointerDownCapture, onFocus };
}

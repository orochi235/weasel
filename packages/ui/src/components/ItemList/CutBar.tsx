import type { KeyboardEvent, ReactNode } from 'react';
import { inlineDirection } from '../../useRovingTabIndex';
import { REORDER_SKIP } from '../../useReorderDragList';
import { DragGrip } from '../DragGrip';
import { Spinner } from '../Spinner';
import { CUT_SLOT_ATTR } from './cutDrag';
import s from './CutBar.module.css';

/** What a key on a focused cut asks for: a gap to move to, or its removal. */
export type CutKey = { kind: 'move'; gap: number } | { kind: 'remove' };

/** The key a focused cut answers, or `null`: the arrows along the list step one gap, Home and End go to the ends of
 *  its range, Delete and Backspace remove it. */
export function cutKeyOf(
  e: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>,
  range: { gap: number; min: number; max: number },
  axis: 'x' | 'y',
  dir: 'ltr' | 'rtl' = 'ltr',
): CutKey | null {
  if (e.altKey || e.ctrlKey || e.metaKey) return null;
  const [back, on] = axis === 'y' ? ['ArrowUp', 'ArrowDown'] : dir === 'rtl' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
  switch (e.key) {
    case back: return { kind: 'move', gap: range.gap - 1 };
    case on: return { kind: 'move', gap: range.gap + 1 };
    case 'Home': return { kind: 'move', gap: range.min };
    case 'End': return { kind: 'move', gap: range.max };
    case 'Delete':
    case 'Backspace': return { kind: 'remove' };
    default: return null;
  }
}

export interface CutBarProps {
  slot: number;
  range: { gap: number; min: number; max: number };
  axis: 'x' | 'y';
  /** Drawn over the line, and the bar's name. */
  label?: string | undefined;
  /** A change to it is under way: a spinner beside the label, and `aria-busy`. */
  busy?: boolean | undefined;
  /** The cuts can be edited: the bar has a grip. */
  editable: boolean;
  /** In the tab order. */
  reachable: boolean;
  /** Moves and removal are taken; otherwise the keys are left alone. */
  movable: boolean;
  /** Being dragged. */
  dragging: boolean;
  held: { 'aria-disabled'?: boolean | undefined; 'aria-describedby'?: string | undefined };
  onKey(key: CutKey): void;
  barRef(el: HTMLDivElement | null): void;
}

/**
 * A cut between two groups of a list's rows: a thin row of its own with a grip, `role="separator"`, whose value is
 * the gap it sits in. It is dragged by the list's `list.cut.move`, which finds it by its slot.
 */
export function CutBar({ slot, range, axis, label, busy, editable, reachable, movable, dragging, held, onKey, barRef }: CutBarProps): ReactNode {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!movable) return;
    const key = cutKeyOf(e, range, axis, inlineDirection(e.currentTarget));
    if (!key) return;
    e.preventDefault();
    e.stopPropagation();
    onKey(key);
  };
  return (
    <div
      ref={barRef}
      className={s.cut}
      role="separator"
      aria-orientation={axis === 'y' ? 'horizontal' : 'vertical'}
      {...(editable ? { 'aria-valuenow': range.gap, 'aria-valuemin': range.min, 'aria-valuemax': range.max } : {})}
      aria-label={label || 'Cut'}
      aria-busy={busy || undefined}
      tabIndex={editable ? (reachable ? 0 : -1) : undefined}
      onKeyDown={onKeyDown}
      data-axis={axis}
      data-dragging={dragging ? 'true' : undefined}
      data-movable={movable ? 'true' : undefined}
      {...{ [CUT_SLOT_ATTR]: slot, [REORDER_SKIP]: '' }}
      {...held}
    >
      {editable ? <DragGrip size={10} className={s.grip} /> : null}
      <span className={s.line} />
      {label ? <span className={s.label}>{label}</span> : null}
      {busy ? <Spinner size={10} className={s.spinner} /> : null}
      {label || busy ? <span className={s.line} /> : null}
    </div>
  );
}

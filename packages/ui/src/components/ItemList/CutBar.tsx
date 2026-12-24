import type { KeyboardEvent, ReactNode } from 'react';
import { CUT_GRIP_SIZE, CUT_SPINNER_SIZE } from '@weasel-js/ui-logic';
import { cutKey, type CutKey } from '@weasel-js/ui-input';
import { inlineDirection } from '../../useRovingTabIndex';
import { DragGrip } from '../DragGrip';
import { Spinner } from '../Spinner';
import { CUT_SLOT_ATTR } from './cutDrag';
import s from './CutBar.module.css';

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
 * A cut between two groups of a list's rows: a thin bar with a grip, `role="separator"`, whose value is
 * the gap it sits in. It is dragged by the list's `list.cut.move`, which finds it by its slot.
 */
export function CutBar({ slot, range, axis, label: givenLabel, busy, editable, reachable, movable, dragging, held, onKey, barRef }: CutBarProps): ReactNode {
  const label = givenLabel && /[^ \t\n\r\f]/.test(givenLabel) ? givenLabel : undefined;
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!movable) return;
    const key = cutKey(e, range, axis, inlineDirection(e.currentTarget));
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
      {...{ [CUT_SLOT_ATTR]: slot }}
      {...held}
    >
      {editable ? <DragGrip size={CUT_GRIP_SIZE} className={s.grip} /> : null}
      <span className={s.line} />
      {label ? <span className={s.label}>{label}</span> : null}
      {busy ? <Spinner size={CUT_SPINNER_SIZE} className={s.spinner} /> : null}
      {label || busy ? <span className={s.line} /> : null}
    </div>
  );
}

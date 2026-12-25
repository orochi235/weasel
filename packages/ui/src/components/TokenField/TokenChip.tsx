import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { dropSide } from '@weasel-js/ui-input';
import type { ReorderDragState } from '../../useReorderDragList';
import { Badge } from '../Badge';
import s from './TokenField.module.css';

interface TokenChipProps {
  /** The chip's text; empty reads as `Empty` to assistive tech. */
  text: string;
  /** What is wrong with the token, if anything. */
  problem?: string;
  tooltip?: ReactNode;
  /** The chip's id in the list a drag reads. */
  id: string;
  index: number;
  count: number;
  drag: ReorderDragState;
  /** The badge, which takes focus. Badge replaces its root when `onRemove` comes or goes. */
  chipRef: Ref<HTMLElement>;
  /** The chip's slot, the same element for as long as the chip is drawn, and the same box as the badge. */
  slotRef: Ref<HTMLElement>;
  /** Opens the token's editor; without it the chip is no button. */
  onEdit?: () => void;
  onRemove?: () => void;
  /** Takes focus even with no editor, so its value can be read, moved, or removed from the keyboard. */
  reachable: boolean;
  labelProps: HTMLAttributes<HTMLElement>;
}

/** One token: a badge in a slot that shows where a dragged token would land against it. */
export function TokenChip({ text, problem, tooltip, id, index, count, drag, chipRef, slotRef, onEdit, onRemove, reachable, labelProps }: TokenChipProps) {
  const name = text === '' ? 'Empty' : text;
  const side = dropSide(drag.targetIndex, index, count);
  // A chip that is no button still names its value; one holding its remove button is a group, since an image hides it.
  // Unreachable, it stays out of the tab order even where a tooltip would make it a focusable trigger; the tooltip
  // still shows on hover.
  const still = onEdit === undefined && reachable
    ? { tabIndex: 0, role: onRemove ? 'group' : 'img', ...labelProps }
    : reachable ? labelProps : { ...labelProps, tabIndex: -1 };
  return (
    <span
      ref={slotRef}
      data-token=""
      className={s.slot}
      data-drop-before={side === 'before' ? '' : undefined}
      data-drop-after={side === 'after' ? '' : undefined}
      data-dragging={drag.draggedIds?.includes(id) ? '' : undefined}
    >
      <Badge
        ref={chipRef}
        className={s.token}
        variant="subtle"
        grade={problem === undefined ? undefined : 'danger'}
        aria-label={problem === undefined ? name : `${name}, ${problem}`}
        tooltip={problem === undefined ? tooltip : <>{tooltip}{tooltip != null && <br />}{problem}</>}
        onClick={onEdit}
        onRemove={onRemove}
        removeLabel={`Remove ${name}`}
        labelProps={still}
      >
        {text === '' ? ' ' : text}
      </Badge>
    </span>
  );
}

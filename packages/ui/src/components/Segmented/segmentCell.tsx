import type { ReactElement, ReactNode } from 'react';
import { controlSizeBelow } from '@weasel-js/ui-logic';
import { ControlSizeScope, type ControlSize } from '../ControlSize';
import { segmentClassName, segmentPlaceProps, type SegmentPlace, type SegmentState } from './segmentedRow';
import s from './segmentedControl.module.css';

/** The attribute on a segment's slot, the part of its cell that is not its button. */
export const SLOT_ATTR = 'data-segment-slot';

/** Props for {@link SegmentCell}. */
export interface SegmentCellProps {
  state: SegmentState;
  place: SegmentPlace | undefined;
  disabled?: boolean;
  /** What the slot holds. `null`, `undefined` and booleans draw no slot. */
  after: ReactNode;
  /** The bar's size. The slot's content draws one step below it. */
  size: ControlSize;
  /** The segment's button. */
  children: ReactElement;
}

/**
 * A segment drawn as a cell holding its button and, beside it, a slot: the cell wears the segment's look and place,
 * so a lit segment reads as one pill around both. The slot sits outside the button, since buttons cannot nest, and
 * comes and goes without remounting the button.
 */
export function SegmentCell({ state, place, disabled, after, size, children }: SegmentCellProps): ReactElement {
  const shown = after !== null && after !== undefined && typeof after !== 'boolean';
  return (
    <span className={`${segmentClassName(state, place)} ${s.cell}`} {...segmentPlaceProps(place)} data-disabled={disabled ? '' : undefined}>
      {children}
      {shown && (
        <span className={s.slot} {...{ [SLOT_ATTR]: '' }}>
          <ControlSizeScope size={controlSizeBelow(size)}>{after}</ControlSizeScope>
        </span>
      )}
    </span>
  );
}

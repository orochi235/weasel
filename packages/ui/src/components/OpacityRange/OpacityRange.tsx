import type { ReactElement } from 'react';
import type { EditPart } from '@weasel-js/ui-input';
import { InlineRange } from '../InlineRange';
import s from './OpacityRange.module.css';
import type { HoldProps } from '../Disabled';
import { useControlEdits } from '../../useControlEdits';

/** Props for {@link OpacityRange}. Alphas are 0..1 at 1% resolution. */
export interface OpacityRangeProps extends HoldProps {
  value: number;
  /** Names what the opacity belongs to; the slider is `<label> opacity`. */
  'aria-label'?: string;
  onInput?: (alpha01: number) => void;
  /** One call per drag or key step, and none for one that moved nothing. */
  onChange: (alpha01: number) => void;
  /** A drag ended with nothing to keep, after `onInput` got its exact starting alpha back. */
  onCancel?: () => void;
}

const percent = (alpha: number): number => Math.round(alpha * 100);

/** An alpha as the whole percent the range moves it by. The percent an edit began on writes the exact alpha it began
 *  from, so a cancel, or a drag back to the start, does not round it; and a caller that rounds a preview, to 8-bit alpha
 *  say, still holds the percent it was sent. */
function percentPart(previews: boolean): EditPart<number, number> {
  let from: number | null = null;
  return {
    read: (alpha) => {
      from ??= alpha;
      return previews ? percent(alpha) : alpha * 100;
    },
    write: (_, pct) => (from !== null && pct === percent(from) ? from : pct / 100),
  };
}

/**
 * The opacity slider and its percent readout, as two inline items for the
 * caller's own row. `ColorField` puts it beside a swatch; `PaintInput` puts it
 * under a paint with no single color to carry an alpha.
 */
export function OpacityRange(props: OpacityRangeProps): ReactElement {
  const { value, disabled, disabledReason, readOnly, readOnlyReason, onInput, onChange, onCancel } = props;
  const label = props['aria-label'];
  // Drawn here rather than inside the range, so the readout follows a commit-only caller's drag too.
  const { shown, edits } = useControlEdits<number>(value, { onInput, onChange, onCancel });
  const range = edits.nested(edits, () => edits.begin(percentPart(onInput !== undefined), { drawn: percent(value) }));
  const pct = percent(shown);

  return (
    <>
      <InlineRange
        className={s.range}
        min={0}
        max={100}
        step={1}
        value={pct}
        disabled={disabled}
        disabledReason={disabledReason}
        readOnly={readOnly}
        readOnlyReason={readOnlyReason}
        aria-label={label ? `${label} opacity` : 'Opacity'}
        onValueInput={range.onInput}
        onValueChange={range.onChange}
        onValueCancel={range.onCancel}
      />
      <span className={s.readout} aria-hidden="true">{pct}%</span>
    </>
  );
}

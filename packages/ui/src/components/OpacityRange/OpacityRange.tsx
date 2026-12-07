import { useRef, type ReactElement } from 'react';
import { InlineRange } from '../InlineRange';
import s from './OpacityRange.module.css';
import type { HoldProps } from '../Disabled';
import { useEditDraft } from '../../useEditDraft';

/** Props for {@link OpacityRange}. Alphas are 0..1 at 1% resolution. */
export interface OpacityRangeProps extends HoldProps {
  value: number;
  /** Names what the opacity belongs to; the slider is `<label> opacity`. */
  'aria-label'?: string;
  onInput?: (alpha01: number) => void;
  /** One call per drag or key step, and none for one that moved nothing. */
  onChange: (alpha01: number) => void;
  /** A drag was abandoned with Escape or an unmount, after `onInput` got its exact starting alpha back. */
  onCancel?: () => void;
}

/**
 * The opacity slider and its percent readout, as two inline items for the
 * caller's own row. `ColorField` puts it beside a swatch; `PaintInput` puts it
 * under a paint with no single color to carry an alpha.
 */
export function OpacityRange(props: OpacityRangeProps): ReactElement {
  const { value, disabled, disabledReason, readOnly, readOnlyReason, onInput, onChange, onCancel } = props;
  const label = props['aria-label'];
  // The exact alpha an edit began from and the last one sent. Its whole percent comes back as that alpha, so Escape's
  // restore, or a drag back to where it began, does not round it. A value at the last-sent alpha's percent is its echo,
  // though a caller may have rounded it (to 8-bit alpha, say); any other is a new edit's start.
  const start = useRef<{ pct: number; value: number; sent: number } | null>(null);
  const echoes = (at: { value: number; sent: number }): boolean =>
    Object.is(value, at.value) || Object.is(value, at.sent) || Math.round(value * 100) === Math.round(at.sent * 100);
  const alphaAt = (pct: number): number => {
    let at = start.current;
    if (at === null || !echoes(at))
      at = start.current = { pct: Math.round(value * 100), value, sent: value };
    at.sent = pct === at.pct ? at.value : pct / 100;
    return at.sent;
  };
  // Drawn here rather than inside the range, so the readout follows a commit-only caller's drag too.
  const edit = useEditDraft<number>(Math.round(value * 100), {
    onInput: onInput && ((pct) => onInput(alphaAt(pct))),
    onChange: (pct) => {
      start.current = null;
      onChange(pct / 100);
    },
    onCancel: () => {
      start.current = null;
      onCancel?.();
    },
  }, Object.is);
  const pct = edit.shown;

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
        onValueInput={edit.onInput}
        onValueChange={edit.onChange}
        onValueCancel={edit.onCancel}
      />
      <span className={s.readout} aria-hidden="true">{pct}%</span>
    </>
  );
}

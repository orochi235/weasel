import { useRef } from 'react';
import { useLabelledByText, useNativeLabel } from '../../useNativeLabel';
import { withAlpha01 } from '@weasel-js/paint';
import { OpacityRange } from '../OpacityRange/OpacityRange';
import { ColorChip, useRecordApplied, type AppliedColor } from './ColorChip';
import { ClearColor } from './ClearColor';
import s from './ColorField.module.css';
import { holdScope, type HoldProps } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import { useColorDraft } from './useColorDraft';
import { FieldScope, useFieldControl } from '../Field/fieldSemantics';

/**
 * Props for {@link ColorField}. `onInput` fires throughout a gesture and
 * `onChange` once at its end.
 */
export interface ColorFieldProps extends HoldProps {
  /** Current color, `#rrggbb`, `#rrggbbaa` or any color CSS writes. Omitted, the field is `unset`. One that cannot be
   *  read here (`var(…)`, `lab(…)`) is held as given: drawn black, its opacity locked until a color is picked, and
   *  given back on a cancel. */
  value?: string;
  /** Indeterminate presentation (multi-selection with differing colors):
   *  checkered chip, empty value. The first color edit produces a real
   *  value; the opacity slider stays disabled until then (an alpha-only
   *  edit would otherwise commit a value composed against the
   *  placeholder black). */
  mixed?: boolean;
  /** No color is held, and whatever paints comes from a fallback: drawn as `mixed` is, without saying the
   *  values disagree, so an opacity edit cannot write the placeholder back as a color. */
  unset?: boolean;
  /** Show the opacity slider; emitted values are `#rrggbbaa`. A color pick on a `mixed` or `unset` field, or one with
   *  no `value`, emits `#rrggbb` until the slider moves: the opacity is each target's own, and the consumer keeps it. A
   *  pick over a `value` that cannot be read replaces one held color, so it emits `#rrggbbff`. Without it, a
   *  pick emits `#rrggbb`, or `#rrggbbaa` keeping the alpha of a translucent `value`. */
  alpha?: boolean;
  /** Draw the opacity slider inert, for a consumer that drops alpha. */
  alphaDisabled?: boolean;
  /** Given, a clear button beside the swatch unsets the color by calling this: for a field that may hold no color.
   *  It is drawn inert while the field is `unset`. */
  onClear?: () => void;
  /** Live value during interaction (picker drag, slider drag). Optional —
   *  wire it for live preview; omit it for commit-only consumers. */
  onInput?: (hex: string) => void;
  /** Committed value — picker close or blur, or slider release. One call
   *  per user gesture; pair with an undoable write. Return the color actually
   *  applied when it differs, and the recent colors record that instead. */
  onChange: (hex: string) => AppliedColor;
  /** A gesture ended with nothing to commit, after `onInput` got its starting color back (none on a `mixed` or `unset`
   *  field): an opacity drag abandoned by Escape or an unmount, a pick abandoned by an unmount or a hold, or a pick
   *  that closed on the color it began from. */
  onCancel?: () => void;
  /** Id for the color input, for a `<label htmlFor>` outside it. */
  id?: string;
  /** Names the field, over any `<label>` of its input. With neither, it is "Color". The clear button and the opacity
   *  slider are named after whichever names it. */
  'aria-label'?: string;
  className?: string;
}

/**
 * Compact color editor: native color input + optional opacity slider.
 * Commit semantics are gesture-based (see `onChange`) because native
 * color/range inputs fire `change` continuously during interaction —
 * commit-on-change would emit one undo entry per tick.
 */
export function ColorField(props: ColorFieldProps) {
  const { value, mixed = false, unset = false, alpha = false, alphaDisabled = false, id, className } = props;
  const hold = useNativeHold(props, { readonlyRole: false, changes: true });
  const { onInput, onChange, onCancel, onClear } = hold.callbacks({
    onInput: props.onInput, onChange: props.onChange, onCancel: props.onCancel, onClear: props.onClear,
  });
  const {
    blank, placeholder, picked, visibleRgb, visibleAlpha, alphaLocked, pickOwner,
    previewPick, previewAlpha, commitPick, commitAlpha, cancelPick, cancelAlpha,
  } = useColorDraft({ value, mixed, unset, alpha, onInput, onCancel });

  // One name for every part, the first of: `aria-label`, the field's label, a `<label>` of the input, "Color". The
  // clear button and the slider are named after it by its text; the input by the attribute that gives it.
  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const explicit = props['aria-label'];
  // Inside a `Field`, the chip takes the field's id, label, description and error, as every single-value control does.
  const field = useFieldControl({ id, 'aria-label': explicit, 'aria-describedby': hold.attrs['aria-describedby'] });
  const fieldLabel = explicit === undefined ? field['aria-labelledby'] : undefined;
  const fieldText = useLabelledByText(input, fieldLabel);
  const native = useNativeLabel(input, explicit === undefined && fieldLabel === undefined, { asText: true, frame: root });
  const labelled = explicit ?? (fieldText || undefined) ?? (native?.text || undefined) ?? 'Color';
  // A label outside the field names the input itself; one wrapped around it would take in the clear button's name, so
  // the input gets the label's clean reading instead.
  const inputLabel = explicit ?? (fieldLabel !== undefined || (native !== null && !native.wraps && native.text !== '')
    ? undefined
    : (native?.text || 'Color'));

  const recordApplied = useRecordApplied();
  const apply = (next: string) => onChange(next) ?? next;

  const swatch = hold.wrap(
    <span className={s.chip}>
      <ColorChip
        inputRef={input}
        className={s.color}
        value={visibleRgb}
        placeholder={placeholder}
        editOwner={pickOwner}
        refuses={hold.refuses}
        {...hold.attrs}
        {...field}
        aria-label={inputLabel}
        onInput={previewPick}
        onChange={(rgb) => apply(commitPick(rgb))}
        onCancel={cancelPick}
      />
    </span>,
  );

  return (
    <span
      ref={root}
      className={[s.root, className].filter(Boolean).join(' ')}
      {...(mixed && picked === null ? { 'data-mixed': '' } : {})}
      {...(blank && !mixed && picked === null ? { 'data-unset': '' } : {})}
    >
      {/* One parent whether or not the field clears, so giving or taking `onClear` does not remount the input. */}
      <span className={s.swatch}>
        {swatch}
        {onClear && <ClearColor name={labelled} onClear={onClear} disabled={(blank && !mixed) || hold.refuses} />}
      </span>
      {/* The slider names itself after the chip, and takes none of the field's semantics, which are the chip's. */}
      {alpha && holdScope(props, (
        <FieldScope value={null}>
          <OpacityRange
            value={visibleAlpha}
            disabled={alphaLocked || alphaDisabled}
            aria-label={labelled}
            onInput={previewAlpha}
            onChange={(a01) => {
              const next = commitAlpha(a01);
              recordApplied(apply(next), next);
            }}
            onCancel={cancelAlpha}
          />
        </FieldScope>
      ))}
    </span>
  );
}

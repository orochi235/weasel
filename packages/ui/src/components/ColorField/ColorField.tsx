import { useRef, useState } from 'react';
import { useLabelledByText, useNativeLabel } from '../../useNativeLabel';
import { hexAlpha, withAlpha01 } from '@weasel-js/paint';
import { OpacityRange } from '../OpacityRange/OpacityRange';
import { ColorChip, useRecordApplied, type AppliedColor } from './ColorChip';
import { ClearColor } from './ClearColor';
import s from './ColorField.module.css';
import { holdScope, type HoldProps } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';
import { readHex8 } from './readHex8';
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
 * `value` as `#rrggbbaa`, which is all the native picker shows. A color written any other way CSS has (`rgba()`,
 * `hsl()`, a name) is read as the color it names; one that cannot be read here (`rgb(from …)`, `lab()`) is black.
 */
function hex8Of(value: string): string {
  return readHex8(value) ?? '#000000ff';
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
  const hex8 = hex8Of(value ?? '#000000');
  const rgb6 = hex8.slice(0, 7);
  const alpha01 = hexAlpha(hex8);
  // An omitted value holds no color, as `unset` says.
  const blank = unset || value === undefined;
  // The black in `hex8` stands in for a color: none is held, they differ, or the one held cannot be read here.
  const placeholder = mixed || value === undefined || unset || readHex8(value) === null;

  // The chip holds the color through a pick; this is the pick it last reported, until it commits, so the
  // opacity slider composes against it and an indeterminate chip stops looking indeterminate once edited. Each draft
  // keeps the part of the value it was made over: once the owner writes another, the owner's wins, and a value that
  // later returns does not revive the draft.
  // A real black written over a placeholder is another value, though its hex is the same.
  const [pickDraft, setPickDraft] = useState<{ rgb: string; over: string; overPlaceholder: boolean } | null>(null);
  const [alphaHeld, setAlphaHeld] = useState<{ a01: number; over: number; overPlaceholder: boolean } | null>(null);
  const pickStands = pickDraft !== null && pickDraft.over === rgb6 && pickDraft.overPlaceholder === placeholder;
  const alphaStands = alphaHeld !== null && alphaHeld.over === alpha01 && alphaHeld.overPlaceholder === placeholder;
  if (pickDraft !== null && !pickStands) setPickDraft(null);
  if (alphaHeld !== null && !alphaStands) setAlphaHeld(null);
  const picked = pickStands ? pickDraft.rgb : null;
  const alphaDraft = alphaStands ? alphaHeld.a01 : null;
  const setPicked = (rgb: string | null): void =>
    setPickDraft(rgb === null ? null : { rgb, over: rgb6, overPlaceholder: placeholder });
  const setAlphaDraft = (a01: number | null): void =>
    setAlphaHeld(a01 === null ? null : { a01, over: alpha01, overPlaceholder: placeholder });
  const visibleRgb = picked ?? rgb6;
  // The slider moves in whole percents; an alpha it has not moved keeps its exact byte.
  const visibleAlpha = alphaDraft ?? alpha01;

  // Without the slider an alpha the value already holds is kept, and an opaque one stays `#rrggbb`.
  const compose = (rgb: string, a01: number): string =>
    alpha || a01 < 1 ? withAlpha01(rgb, a01) : rgb;

  // A placeholder with no color edit yet: the alpha slider has nothing real to compose against, so keep it disabled
  // until the first color edit lands.
  const alphaLocked = placeholder && picked === null;
  // A pick that began where the opacity is each target's own (mixed, unset, no value) stays RGB-only, though a preview
  // has since made the field determinate. A value that cannot be read is one held color, black only as a stand-in, so a
  // pick over it composes as any other.
  const targetsOwnOpacity = mixed || blank;
  const pickBegan = useRef<boolean | null>(null);
  const pickRgb = (rgb: string): string => {
    pickBegan.current ??= targetsOwnOpacity;
    return pickBegan.current && alphaDraft === null ? rgb : compose(rgb, visibleAlpha);
  };

  // The value the gesture in flight began from. A preview of that same color sends it as the caller wrote it, so a
  // cancel's restore, or a drag back to the start, gives back `rgba(…)` or a name rather than its hex.
  const start = useRef<{ value: string | undefined } | null>(null);
  const preview = (next: string): void => {
    start.current ??= { value: mixed || blank ? undefined : value };
    const from = start.current.value;
    onInput?.(from !== undefined && readHex8(from) === readHex8(next) ? from : next);
  };
  const settle = (): void => { start.current = null; };
  // A canceled gesture gives `onInput` its start back before `onCancel`. A readable start the chip or the slider has
  // already restored; one that cannot be read has no hex for them to restore, so it goes back here as given.
  const cancel = (): void => {
    const from = start.current?.value;
    settle();
    if (from !== undefined && readHex8(from) === null) onInput?.(from);
    onCancel?.();
  };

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
  const labelled = explicit ?? (fieldText || undefined) ?? (native?.text || undefined);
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
        refuses={hold.refuses}
        {...hold.attrs}
        {...field}
        aria-label={inputLabel}
        onInput={(rgb) => {
          setPicked(rgb);
          preview(pickRgb(rgb));
        }}
        onChange={(rgb) => {
          const next = pickRgb(rgb);
          pickBegan.current = null;
          settle();
          setPicked(null);
          setAlphaDraft(null);
          return apply(next);
        }}
        onCancel={() => {
          pickBegan.current = null;
          setPicked(null);
          cancel();
        }}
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
        {onClear && <ClearColor name={labelled ?? 'Color'} onClear={onClear} disabled={(blank && !mixed) || hold.refuses} />}
      </span>
      {/* The slider names itself after the chip, and takes none of the field's semantics, which are the chip's. */}
      {alpha && holdScope(props, (
        <FieldScope value={null}>
          <OpacityRange
            value={visibleAlpha}
            disabled={alphaLocked || alphaDisabled}
            aria-label={labelled}
            onInput={(a01) => {
              setAlphaDraft(a01);
              preview(compose(visibleRgb, a01));
            }}
            onChange={(a01) => {
              settle();
              setAlphaDraft(null);
              setPicked(null);
              const next = compose(visibleRgb, a01);
              recordApplied(apply(next), next);
            }}
            onCancel={() => {
              setAlphaDraft(null);
              cancel();
            }}
          />
        </FieldScope>
      ))}
    </span>
  );
}

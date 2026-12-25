import { useRef, useState } from 'react';
import { useNativeLabel } from '../../useNativeLabel';
import { normalizeHex, parseColor, rgbaToHex, hexAlpha, withAlpha01 } from '@weasel-js/paint';
import { OpacityRange } from '../OpacityRange/OpacityRange';
import { ColorChip, useRecordApplied, type AppliedColor } from './ColorChip';
import { ClearColor } from './ClearColor';
import s from './ColorField.module.css';
import { holdScope, type HoldProps } from '../Disabled';
import { useNativeHold } from '../Disabled/nativeHold';

/**
 * Props for {@link ColorField}. `onInput` fires throughout a gesture and
 * `onChange` once at its end.
 */
export interface ColorFieldProps extends HoldProps {
  /** Current color, `#rrggbb` or `#rrggbbaa`. Omit when `mixed` or `unset`. */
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
  /** Show the opacity slider; emitted values are `#rrggbbaa`. A color pick on a `mixed` or `unset` field emits
   *  `#rrggbb` until the slider moves: the opacity is each target's own, and the consumer keeps it. Without it, a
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

/** `value` as `#rrggbbaa`, or null where it cannot be read here. */
function readHex8(value: string): string | null {
  try {
    return normalizeHex(rgbaToHex(parseColor(value)), 'rgba');
  } catch {
    return null;
  }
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

  // The chip holds the color through a pick; this is the pick it last reported, until it commits, so the
  // opacity slider composes against it and an indeterminate chip stops looking indeterminate once edited. Each draft
  // keeps the part of the value it was made over: once the owner writes another, the owner's wins, and a value that
  // later returns does not revive the draft.
  const [pickDraft, setPickDraft] = useState<{ rgb: string; over: string } | null>(null);
  const [alphaHeld, setAlphaHeld] = useState<{ a01: number; over: number } | null>(null);
  if (pickDraft !== null && pickDraft.over !== rgb6) setPickDraft(null);
  if (alphaHeld !== null && alphaHeld.over !== alpha01) setAlphaHeld(null);
  const picked = pickDraft !== null && pickDraft.over === rgb6 ? pickDraft.rgb : null;
  const alphaDraft = alphaHeld !== null && alphaHeld.over === alpha01 ? alphaHeld.a01 : null;
  const setPicked = (rgb: string | null): void => setPickDraft(rgb === null ? null : { rgb, over: rgb6 });
  const setAlphaDraft = (a01: number | null): void => setAlphaHeld(a01 === null ? null : { a01, over: alpha01 });
  const visibleRgb = picked ?? rgb6;
  // The slider moves in whole percents; an alpha it has not moved keeps its exact byte.
  const visibleAlpha = alphaDraft ?? alpha01;

  // Without the slider an alpha the value already holds is kept, and an opaque one stays `#rrggbb`.
  const compose = (rgb: string, a01: number): string =>
    alpha || a01 < 1 ? withAlpha01(rgb, a01) : rgb;

  // Mixed with no color edit yet: the alpha slider has nothing real to
  // compose against (rgb6 is the placeholder black), so keep it disabled
  // until the first color edit lands.
  const alphaLocked = (mixed || unset) && picked === null;
  // A pick that began on a placeholder stays RGB-only, though a preview has since made the field determinate.
  const pickRgb = (rgb: string, began: boolean): string => (began && alphaDraft === null ? rgb : compose(rgb, visibleAlpha));

  // The value the gesture in flight began from. A preview of that same color sends it as the caller wrote it, so a
  // cancel's restore, or a drag back to the start, gives back `rgba(…)` or a name rather than its hex.
  const start = useRef<{ value: string | undefined } | null>(null);
  const preview = (next: string): void => {
    start.current ??= { value: mixed || unset ? undefined : value };
    const from = start.current.value;
    onInput?.(from !== undefined && readHex8(from) === readHex8(next) ? from : next);
  };
  const settle = (): void => { start.current = null; };

  // A `<label>` of the input names it, and the clear button and the slider after it; `aria-label` overrides it.
  const root = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const native = useNativeLabel(input, props['aria-label'] === undefined, { asText: true, frame: root });
  const labelled = props['aria-label'] ?? (native?.text || undefined);

  const recordApplied = useRecordApplied();
  const apply = (next: string) => onChange(next) ?? next;

  const swatch = hold.wrap(
    <span className={s.chip}>
      <ColorChip
        id={id}
        inputRef={input}
        className={s.color}
        value={visibleRgb}
        placeholder={mixed || unset}
        refuses={hold.refuses}
        {...hold.attrs}
        aria-label={labelled === undefined ? 'Color' : props['aria-label']}
        onInput={(rgb, began) => {
          setPicked(rgb);
          preview(pickRgb(rgb, began));
        }}
        onChange={(rgb, began) => {
          settle();
          setPicked(null);
          setAlphaDraft(null);
          return apply(pickRgb(rgb, began));
        }}
        onCancel={() => {
          settle();
          setPicked(null);
          onCancel?.();
        }}
      />
    </span>,
  );

  return (
    <span
      ref={root}
      className={[s.root, className].filter(Boolean).join(' ')}
      {...(mixed && picked === null ? { 'data-mixed': '' } : {})}
      {...(unset && !mixed && picked === null ? { 'data-unset': '' } : {})}
    >
      {/* One parent whether or not the field clears, so giving or taking `onClear` does not remount the input. */}
      <span className={s.swatch}>
        {swatch}
        {onClear && <ClearColor name={labelled ?? 'Color'} onClear={onClear} disabled={(unset && !mixed) || hold.refuses} />}
      </span>
      {alpha && holdScope(props, (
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
            settle();
            setAlphaDraft(null);
            onCancel?.();
          }}
        />
      ))}
    </span>
  );
}

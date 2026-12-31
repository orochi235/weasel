import { useRef } from 'react';
import { hexAlpha, withAlpha01 } from '@weasel-js/paint';
import { ColorField } from '../../ColorField';
import { readHex8 } from '../../ColorField/readHex8';
import { PaintField } from '../../PaintField';
import { PaintInput } from '../../PaintInput';
import type { PropertyColorFieldProps, PropertyPaintFieldProps } from './fieldTypes';
import s from '../Properties.module.css';
import { useFieldControl } from '../../Field/fieldSemantics';
import { useNameText } from './nameOf';
import { useHoldReason } from '../../Disabled/HoldReason';
import { inertWhen } from '../../../inertWhen';

/** A color, read as `ColorField` reads it, as the `#rrggbb` it paints and the 0..1 alpha beside it.
 *  Anything unreadable is opaque black, which is what a swatch would show for
 *  it anyway. */
function splitAlpha(value: string | undefined): { rgb: string; alpha: number } {
  const eight = readHex8(value?.trim() ?? '');
  if (eight === null) return { rgb: '#000000', alpha: 1 };
  return { rgb: eight.slice(0, 7).toLowerCase(), alpha: hexAlpha(eight) };
}

export function ColorControl(p: PropertyColorFieldProps) {
  const text = useNameText(p.name);
  // The chip, which the row's label points at; its name is text, which the opacity slider beside it builds on.
  const { id } = useFieldControl({ id: p.id });
  const withAlpha = p.alpha !== undefined && p.alpha !== false;
  const apart = typeof p.alpha === 'number';
  const split = splitAlpha(p.value);
  const alpha = apart ? (p.alpha as number) : split.alpha;
  // A color the field cannot read stands for one it shows as black: it goes through as written, never composed into
  // that black, and a pick on it of black too is a change.
  const unreadable = p.value === undefined || readHex8(p.value.trim()) === null;

  // `ColorField` holds alpha in the hex. One kept in a channel of its own goes
  // in with the color and comes back out of it, each half to its own callback.
  // Each half is judged against where the gesture began, recorded on its first
  // report: a caller following the live callbacks has moved `value` and `alpha`
  // by the time the next report or the settle arrives.
  // `shown` is the opacity the field was drawing: the alpha of its own, or opaque over a color the field cannot read,
  // whose `#rrggbbff` pick leaves the alpha alone until the slider moves.
  type Start = { rgb: string; shown: number; blank: boolean; moved: { rgb: boolean; alpha: boolean } };
  const began = useRef<Start | null>(null);
  const percent = (a: number): number => Math.round(a * 100) / 100;
  const route =
    (write: (hex: string) => void, own: ((a: number) => void) | undefined, settles: boolean) => (hex: string) => {
      if (!apart) {
        write(hex);
        return;
      }
      const from = (began.current ??= {
        rgb: split.rgb, shown: unreadable ? 1 : alpha, blank: p.mixed === true || p.unset === true || unreadable,
        moved: { rgb: false, alpha: false },
      });
      if (settles) began.current = null;
      // The field giving back a start it cannot read, as on a cancel: the color goes back as written.
      if (readHex8(hex) === null) {
        write(hex);
        return;
      }
      const next = splitAlpha(hex);
      // Read back at the track's percent, which is all a hex byte can hold of it; a half back where it began gets
      // its exact start, so a cancel's restore, or a drag back to the start, puts 0.375 back and not 0.38.
      const a = percent(next.alpha) === percent(from.shown) ? from.shown : percent(next.alpha);
      // A `#rrggbb` from the field leaves the opacity alone: it is a pick on a mixed or unset color.
      const kept = /^#[0-9a-f]{6}$/i.test(hex);
      // A mixed or unset color shows no color, so any pick on it, black too, is one.
      const half = {
        rgb: from.moved.rgb || from.blank || next.rgb !== from.rgb,
        alpha: from.moved.alpha || (!kept && a !== from.shown),
      };
      from.moved = half;
      if (half.rgb) write(next.rgb);
      if (half.alpha) own?.(a);
    };
  const live = route((hex) => p.onInput?.(hex), p.onAlphaInput, false);
  const settled = route(p.onChange, p.onAlphaChange, true);
  return (
    <ColorField
      id={id}
      className={p.className ? `${s.colorField} ${p.className}` : s.colorField}
      // Only an alpha of its own is composed in: an alpha kept in the value goes through as the caller wrote it,
      // which the field reads and gives back on a cancel.
      value={p.mixed || p.unset ? undefined : apart && !unreadable ? withAlpha01(split.rgb, alpha) : p.value}
      mixed={p.mixed}
      unset={p.unset}
      alpha={withAlpha}
      alphaDisabled={p.alphaDisabled}
      disabled={p.disabled}
      disabledReason={p.disabledReason}
      onInput={live}
      onChange={settled}
      onCancel={() => {
        began.current = null;
        p.onCancel?.();
      }}
      onClear={p.onClear}
      aria-label={text}
    />
  );
}

export function PaintControl(p: PropertyPaintFieldProps) {
  const text = useNameText(p.name);
  const why = useHoldReason(p.disabled ? p.disabledReason : undefined);
  if (p.control !== 'inline') {
    // The callbacks stay given while held: the field closes its editor as it becomes held, and the edit that was open
    // then reports its cancel through them.
    return (
      <PaintField
        className={p.className} value={p.value} mixed={p.mixed} unset={p.unset} kinds={p.kinds} allowNone={p.allowNone} alpha={p.alpha}
        inherit={p.inherit} disabled={p.disabled} disabledReason={p.disabled ? p.disabledReason : undefined}
        onChange={p.onChange} onInput={p.onInput} onCancel={p.onCancel} aria-label={text}
      />
    );
  }
  const disabled = p.disabled === true;
  // The inline editor is a stack of controls, and a kind's editor may be a consumer's: drawn inert, it keeps
  // the height it has enabled, so the rows under it do not move when a condition flips. Enabled or not, the tree
  // is the same, so a flip does not remount the editor and lose its state.
  return why.wrap(
    <div
      className={disabled ? (p.className ? `${s.paintDisabled} ${p.className}` : s.paintDisabled) : s.paintEnabled}
      role={disabled ? 'group' : undefined}
      aria-label={disabled ? text : undefined}
      aria-disabled={disabled || undefined}
      aria-describedby={why.describedBy}
    >
      <div ref={inertWhen(disabled)} className={s.paintDisabledBody}>
        <PaintInput
          className={disabled ? undefined : p.className}
          value={p.value}
          mixed={p.mixed}
          unset={p.unset}
          kinds={p.kinds}
          allowNone={p.allowNone}
          alpha={p.alpha}
          inherit={p.inherit}
          onChange={p.onChange}
          onInput={p.onInput}
          onCancel={p.onCancel}
          aria-label={text}
        />
      </div>
    </div>,
  );
}

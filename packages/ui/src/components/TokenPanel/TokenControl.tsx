import { type CSSProperties, useLayoutEffect, useMemo, useState } from 'react';
import { useIsSSR } from 'react-aria';
import { useNativeHold } from '../Disabled/nativeHold';
import { Input } from '../Input';
import { Select } from '../Select';
import { AmountField } from './AmountField';
import { keepAlpha, toHex } from './color';
import s from './TokenPanel.module.css';
import { bezierPoints, splitUnit, type TokenEntry } from './tokenTypes';
import { blurredWithWindow } from './useStillSections';

const WEIGHTS = ['100', '200', '300', '400', '500', '600', '700', '800', '900'];

function Curve({ points, label }: { points: readonly [number, number, number, number]; label: string }) {
  const [x1, y1, x2, y2] = points;
  // y is flipped so the curve rises, and the box grows to hold an overshoot.
  const top = Math.min(0, 1 - y1, 1 - y2);
  const bottom = Math.max(1, 1 - y1, 1 - y2);
  return (
    <svg className={s.curve} viewBox={`-0.1 ${top - 0.1} 1.2 ${bottom - top + 0.2}`} role="img" aria-label={label}>
      <path d={`M0 1 C${x1} ${1 - y1} ${x2} ${1 - y2} 1 0`} fill="none" stroke="currentColor" strokeWidth={0.08} />
    </svg>
  );
}

/** The nine weights, and each other weight the token has had while this is drawn, so a pick can be taken back. */
function WeightSelect({ name, value, set }: { name: string; value: string; set: (value: string) => void }) {
  const [custom, setCustom] = useState<readonly string[]>([]);
  const isNew = value !== '' && !WEIGHTS.includes(value) && !custom.includes(value);
  if (isNew) setCustom([...custom, value]);
  return (
    <Select
      aria-label={name}
      width="fit"
      placeholder="unset"
      selectedKey={value || null}
      options={[...WEIGHTS, ...custom, ...(isNew ? [value] : [])].map((weight) => ({ value: weight, label: weight }))}
      onSelectionChange={(next) => next !== null && set(next)}
    />
  );
}

/** The control a token's type edits it with. */
export function TokenControl({ token, set }: { token: TokenEntry; set: (value: string) => void }) {
  const { name, type, value } = token;
  const [textFocused, setTextFocused] = useState(false);

  if (type === 'dimension' || type === 'duration' || type === 'number') {
    const split = splitUnit(value);
    if (split && !textFocused) {
      return (
        <>
          <AmountField label={`${name} value`} value={split.amount} onChange={(amount) => set(`${amount}${split.unit}`)} />
          {split.unit ? <span className={s.unit}>{split.unit}</span> : null}
        </>
      );
    }
  }

  if (type === 'fontWeight') return <WeightSelect key={name} name={name} value={value} set={set} />;

  return <TextEditor token={token} set={set} onEditing={setTextFocused} />;
}

/** Text typed into a field: what it was typed over, and the value that typing came back as once the token took it. */
interface Typing {
  readonly text: string;
  readonly from: string;
  readonly echo: string | null;
}

/**
 * A token's value as text, with a curve or a swatch beside it, telling `onEditing` while focus is in it. Each keystroke is
 * written, but the field keeps showing the text typed while the token holds what that typing wrote: a consumer that
 * normalizes the value (trimming `0 ` to `0`, reading `Inter,` as one family) would otherwise take the space or the comma
 * back under the next key. Blur, or any other change to the value, shows the value again.
 */
function TextEditor({ token, set, onEditing }: { token: TokenEntry; set: (value: string) => void; onEditing: (editing: boolean) => void }) {
  const { name, type, value } = token;
  const [typing, setTyping] = useState<Typing | null>(null);
  let live = typing;
  if (typing !== null) {
    if (typing.echo === null && value !== typing.from) setTyping((live = { ...typing, echo: value }));
    else if (typing.echo !== null && value !== typing.echo) setTyping((live = null));
  }
  // Hydration has to draw what the server did, which has no canvas to convert with.
  const parsedOnly = useIsSSR();
  const hex = useMemo(() => (type === 'color' ? toHex(value, parsedOnly) : null), [type, value, parsedOnly]);
  const points = type === 'cubicBezier' ? bezierPoints(value) : null;
  // A focused input that is replaced sends no blur.
  useLayoutEffect(() => () => onEditing(false), [onEditing]);
  return (
    <>
      {points ? <Curve points={points} label={`${name} curve`} /> : null}
      <Input
        className={s.field}
        aria-label={`${name} value`}
        value={live?.text ?? value}
        placeholder="unset"
        onChange={(text) => {
          setTyping({ text, from: value, echo: null });
          set(text);
        }}
        onFocus={() => onEditing(true)}
        onBlur={(event) => {
          if (blurredWithWindow(event)) return;
          setTyping(null);
          onEditing(false);
        }}
        leadingAdornment={
          type !== 'color' ? undefined : hex ? (
            <ColorInput name={name} hex={hex} set={(picked) => set(keepAlpha(picked, value))} />
          ) : (
            <span className={s.chip} style={{ '--token-color': value } as CSSProperties} aria-hidden="true" />
          )
        }
      />
    </>
  );
}

/** The swatch beside a color's text, a native picker held as the panel is. */
function ColorInput({ name, hex, set }: { name: string; hex: string; set: (value: string) => void }) {
  const hold = useNativeHold({}, { readonlyRole: false, changes: true });
  const { onChange } = hold.callbacks({ onChange: set });
  return hold.wrap(
    <input
      type="color"
      className={s.swatchInput}
      aria-label={`${name} color`}
      value={hex}
      {...hold.attrs}
      // Held, the picker does not open: it could pick nothing.
      onClick={(event) => { if (hold.refuses) event.preventDefault(); }}
      onChange={(event) => onChange(event.target.value)}
    />,
  );
}

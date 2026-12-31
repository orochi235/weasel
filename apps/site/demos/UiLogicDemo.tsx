import { useState } from 'react';
import { expandVars } from '@weasel-js/theme';
import { useTints } from '@weasel-js/theme/react';
import { measureButton, UNBOUNDED, type ButtonSize, type FontSpec, type MeasureEnv } from '@weasel-js/ui-logic';
import { Button, buttonFaceOf } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { Field } from '@weasel-js/ui/components/Field';
import { Icon } from '@weasel-js/ui/components/Icon';
import { Input } from '@weasel-js/ui/components/Input';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import { Slider } from '@weasel-js/ui/components/Slider';
import { icon } from '../icons.gen';
import s from './UiLogicDemo.module.css';

const SIZES = (['xs', 'sm', 'md'] as const).map((value) => ({ value, label: value }));

const STAR = icon('shape:star');

const SCALE = 2;
const PAD = 8;

const context = document.createElement('canvas').getContext('2d')!;

function measureText(text: string, font: FontSpec) {
  context.font = `${font.weight ?? 400} ${font.size}px ${font.family ?? 'sans-serif'}`;
  const { width, fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = context.measureText(text);
  return { width, ascent, descent };
}

/** A target with no CSS of its own, as a canvas is: tokens from the theme's resolved record, text from a 2D context. */
function useThemeMeasureEnv(): MeasureEnv {
  const tokens: Readonly<Record<string, string>> = useTints().resolved;
  return {
    token: (name) => (Object.hasOwn(tokens, name) ? expandVars(tokens[name]!, tokens) : undefined),
    text: measureText,
  };
}

export function UiLogicDemo() {
  const env = useThemeMeasureEnv();
  const [label, setLabel] = useState('Export');
  const [size, setSize] = useState<ButtonSize>('md');
  const [leading, setLeading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [maxWidth, setMaxWidth] = useState(240);

  // The face the DOM button reads from these props, so an empty label is no label in both.
  const button = { size, loading, leadingIcon: leading ? <Icon name={STAR} size={14} /> : undefined, children: label };
  const { width, height, layout } = measureButton(buttonFaceOf(button), { ...UNBOUNDED, maxWidth }, env);

  return (
    <div className={s.demo}>
      <div className={s.controls}>
        <Input aria-label="Label" value={label} onChange={setLabel} className={s.label} />
        <SegmentedBar aria-label="Size" size="sm" items={SIZES} value={size} onChange={(v) => v && setSize(v)} />
        <Checkbox isSelected={leading} onChange={setLeading}>leading icon</Checkbox>
        <Checkbox isSelected={loading} onChange={setLoading}>loading</Checkbox>
      </div>
      <Field label="max width" orientation="row" output={`${maxWidth} px`}>
        <Slider min={40} max={240} step={1} thumbs={[{ value: maxWidth }]} onInput={(ts) => setMaxWidth(ts[0]!.value)} readoutPlacement="none" />
      </Field>
      <svg
        className={s.drawing}
        width={(width + PAD * 2) * SCALE}
        height={(height + PAD * 2 + 10) * SCALE}
        viewBox={`${-PAD} ${-PAD} ${width + PAD * 2} ${height + PAD * 2 + 10}`}
        role="img"
        aria-label={`measured ${width.toFixed(1)} by ${height.toFixed(1)}`}
      >
        <rect className={s.box} width={width} height={height} rx={3} />
        {layout.parts.map(({ part, rect }) => (
          <g key={part}>
            <rect className={s.part} x={rect.x} y={rect.y} width={rect.width} height={rect.height} />
            <text className={s.partName} x={rect.x} y={height + 7}>{part}</text>
          </g>
        ))}
      </svg>
      <div className={s.dom}>
        <Button {...button} style={{ maxWidth, boxSizing: 'border-box' }} />
        <span className={s.readout}>measureButton: {width.toFixed(1)} × {height.toFixed(1)}</span>
      </div>
    </div>
  );
}

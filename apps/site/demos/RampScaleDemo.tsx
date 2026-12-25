import { useState, type CSSProperties } from 'react';
import { colorSampler, rgbaToHex, type ColorRamp } from '@weasel-js/paint';
import { linearScale, logScale, rampScale } from '@weasel-js/scale';
import { Field } from '@weasel-js/ui/components/Field';
import { RampSwatch } from '@weasel-js/ui/components/RampSwatch';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import s from './RampScaleDemo.module.css';

const RAMP: ColorRamp = { stops: ['#fdf3d0', '#f7a072', '#c86bb0'], interpolate: 'oklch' };
const colorAt = colorSampler(RAMP);

const SCALES = { linear: linearScale, log: logScale };
type ScaleName = keyof typeof SCALES;
const PICKS: { value: ScaleName; label: string }[] = [
  { value: 'linear', label: 'linearScale' },
  { value: 'log', label: 'logScale' },
];

/** Three rows of nine: 1 to 9, 10 to 90, and 100 to 900. */
const VALUES = [1, 10, 100].flatMap((ten) => Array.from({ length: 9 }, (_, i) => (i + 1) * ten));

export function RampScaleDemo() {
  const [name, setName] = useState<ScaleName>('log');
  const heat = rampScale({ domain: [1, 1000], scale: SCALES[name], sample: (t) => rgbaToHex(colorAt(t)) });
  return (
    <div className={s.demo}>
      <Field orientation="row" label="scale">
        <SegmentedBar items={PICKS} value={name} onChange={(v) => { if (v) setName(v); }} size="sm" />
      </Field>
      <div className={s.grid}>
        {VALUES.map((v) => <span key={v} className={s.cell} style={{ background: heat.map(v) }}>{v}</span>)}
      </div>
      <div className={s.legend} role="group" aria-label="legend">
        <RampSwatch ramp={RAMP} className={s.ramp} />
        <div className={s.ticks}>
          {heat.ticks().map((t) => (
            <span key={t} className={s.tick} style={{ '--at': heat.position(t) } as CSSProperties}>{heat.format(t)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

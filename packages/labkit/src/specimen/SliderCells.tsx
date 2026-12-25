import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Slider, type Thumb, type ThumbShape, useDetents } from '@weasel-js/ui/components/Slider';
import { useState } from 'react';
import { Cell } from './Cell';

const RATES = [0.25, 0.5, 1, 2, 4];

// Each thumb of a two-thumb slider is named for the bound it edits, after the slider's own name; the thumbs draw
// nothing inside, as unlabeled thumbs do, so the name stays out of sight.
const UNLETTERED: ThumbShape = { render: () => null };

export function SliderCells() {
  const [thumbs, setThumbs] = useState<Thumb[]>([
    { value: 0.25, label: 'Minimum' },
    { value: 0.75, label: 'Maximum' },
  ]);
  const [span, setSpan] = useState<Thumb[]>([
    { value: 20, label: 'Minimum' },
    { value: 80, label: 'Maximum' },
  ]);
  const [level, setLevel] = useState<Thumb[]>([{ value: 75 }]);
  const [rate, setRate] = useState(1);
  const [width, setWidth] = useState(6);
  const detents = useDetents({
    items: RATES,
    value: rate,
    onInput: setRate,
    formatLabel: (r) => `${r}×`,
  });
  return (
    <>
      <Cell label="Field, Slider">
        <Field label="Range" output={span.map((t) => Math.round(t.value)).join(' – ')}>
          <Slider
            min={0}
            max={100}
            step={1}
            constraint="ordered"
            thumbs={span}
            onInput={setSpan}
            thumbShape={UNLETTERED}
          />
        </Field>
        <Field label="Opacity" output={`${Math.round(level[0]?.value ?? 0)}%`}>
          <Slider min={0} max={100} step={1} thumbs={level} onInput={setLevel} />
        </Field>
        <Slider
          aria-label="Pair"
          min={0}
          max={1}
          step={0.01}
          constraint="ordered"
          thumbs={thumbs}
          onInput={setThumbs}
          thumbShape={UNLETTERED}
          readoutPlacement="inline-after"
        />
      </Cell>
      <Cell label="useDetents, InlineRange">
        <Slider aria-label="Playback rate" trackHeight={8} {...detents} />
        <InlineRange aria-label="Width" min={0} max={20} value={width} onValueInput={setWidth} />
      </Cell>
    </>
  );
}

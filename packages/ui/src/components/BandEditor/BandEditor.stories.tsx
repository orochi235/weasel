import { useState, type ComponentType, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import {
  fraction,
  percent,
  present,
  rarityTones,
  withTones,
  type DecimalDisplay,
  type FractionDisplay,
  type PercentDisplay,
  type Tone,
  type Tones,
} from '@weasel-js/quantity';
import { linearScale, logScale, type ContinuousScaleFactory } from '@weasel-js/scale';
import { BandEditor } from '@weasel-js/ui/components/BandEditor';
import type { Band, BandEditorProps } from '@weasel-js/ui/components/BandEditor';
import s from './BandEditor.stories.module.css';

/** Each band's payload: the name of the layout a wedge uses across it. */
type Slice = { name: string };

const MIN = 1 / 64;
const MAX = 1 / 2;

const TICKS = [1 / 45, 1 / 30, 1 / 24, 1 / 18, 1 / 12, 1 / 6, 1 / 3].map((at) => ({ at }));

const LADDER: Band<Slice>[] = [
  { from: MIN, data: { name: 'Radial' } },
  { from: 1 / 12, data: { name: 'Name plate' } },
];

const FOUR: Band<Slice>[] = [
  { from: MIN, data: { name: 'Icon' } },
  { from: 1 / 24, data: { name: 'Radial' } },
  { from: 1 / 12, data: { name: 'Name plate' } },
  { from: 1 / 4, data: { name: 'Full' } },
];

/** `Display` is open to any kind, so the displays a story offers are named for forge to build their controls from. */
type Props = Omit<BandEditorProps<Slice>, 'display'> & { display?: FractionDisplay | DecimalDisplay | PercentDisplay };

const TypedBandEditor: ComponentType<Props> = BandEditor<Slice>;

const meta: Meta<typeof TypedBandEditor> = {
  title: 'ui/BandEditor',
  component: TypedBandEditor,
  args: {
    min: MIN,
    max: MAX,
    scale: 'log',
    snap: true,
    ticks: TICKS,
    display: fraction(),
  },
  argTypes: {
    scale: { control: 'inline-radio' },
    value: { table: { disable: true } },
  },
};

export default meta;
type Story = StoryObj<typeof TypedBandEditor>;

/** State a control seeds, set again whenever the control changes. */
function useSeeded<V>(arg: V): [V, (next: V) => void] {
  const [seed, setSeed] = useState(arg);
  const [state, setState] = useState(arg);
  if (!Object.is(seed, arg)) {
    setSeed(arg);
    setState(arg);
  }
  return [state, setState];
}

type Edited = { min: number; max: number; bands: Band<Slice>[] };

/** `bands` moved from `was`'s range to `now`'s, each seam keeping its place along the track. */
function refit(bands: Band<Slice>[], was: [number, number], now: [number, number], scale: Props['scale']): Band<Slice>[] {
  const factory: ContinuousScaleFactory = typeof scale === 'function' ? scale : scale === 'linear' ? linearScale : logScale;
  const from = factory({ domain: was, range: [0, 1] });
  const to = factory({ domain: now, range: [0, 1] });
  return bands.map((band, i) => ({ ...band, from: i === 0 ? now[0] : to.invert(from.position(band.from)) }));
}

/** The range and bands a story edits, seeded by the `min` and `max` controls; moving one refits the bands to it. */
function useEdited(initial: Band<Slice>[], min: number, max: number, scale: Props['scale']): [Edited, (next: Edited) => void] {
  const [seed, setSeed] = useState({ min, max });
  const [edited, setEdited] = useState<Edited>({ min, max, bands: initial });
  if (Object.is(seed.min, min) && Object.is(seed.max, max)) return [edited, setEdited];
  const lo = Object.is(seed.min, min) ? edited.min : min;
  const hi = Object.is(seed.max, max) ? edited.max : max;
  const next = { min: lo, max: hi, bands: refit(edited.bands, [edited.min, edited.max], [lo, hi], scale) };
  setSeed({ min, max });
  setEdited(next);
  return [next, setEdited];
}

type WrapperProps = Omit<Props, 'value' | 'onChange'> & { initial: Band<Slice>[] };

function Wrapper({ initial, selectedIndex, min, max, ...rest }: WrapperProps) {
  const [edited, setEdited] = useEdited(initial, min, max, rest.scale);
  const [selected, setSelected] = useSeeded(selectedIndex ?? null);
  return (
    <BandEditor<Slice>
      renderBand={(band) => band.data.name}
      bandLabel={(band) => band.data.name}
      {...rest}
      min={edited.min}
      max={edited.max}
      value={edited.bands}
      onChange={(bands) => setEdited({ ...edited, bands })}
      selectedIndex={selected}
      onSelectionChange={setSelected}
    />
  );
}

export const DragASeam: Story = {
  args: { label: 'Drag the seam between the two bands to resize both.' },
  render: (args) => <Wrapper {...args} initial={LADDER} />,
};

export const DragABandBody: Story = {
  args: {
    label:
      'Drag an interior band body — both its seams move and its drawn width holds: its span on a linear scale, its ratio on a log one. The first and last bands are pinned to min and max.',
  },
  render: (args) => <Wrapper {...args} initial={FOUR} />,
};

export const ClickTheRulerToSplit: Story = {
  args: { label: 'Click the tick ruler to split the band underneath.' },
  render: (args) => <Wrapper {...args} initial={LADDER} />,
};

export const ClickABandToSelect: Story = {
  args: { label: 'Click a band to select it; the selection is published.' },
  render: (args) => <Wrapper {...args} initial={FOUR} />,
};

export const MergeWithDeleteOrX: Story = {
  args: {
    label:
      'Select a band, then press x or Delete to merge it into its left neighbor, which keeps its payload. The first band cannot be merged away.',
  },
  render: (args) => <Wrapper {...args} initial={FOUR} />,
};

export const StepASeamWithArrows: Story = {
  args: { label: 'Tab to a seam and press ← or → to step it; shift for ten steps.' },
  render: (args) => <Wrapper {...args} initial={FOUR} />,
};

export const LinearScale: Story = {
  args: {
    scale: 'linear',
    label:
      'The same ladder on a linear scale — the narrow stops pile into the left of the track, which is why log is the default.',
  },
  render: (args) => <Wrapper {...args} initial={FOUR} />,
};

export const SplitMintsAPayload: Story = {
  args: { label: 'splitBand names the new band instead of duplicating the one it came from. Click the ruler.' },
  render: (args) => <Wrapper {...args} initial={LADDER} splitBand={(_at, from) => ({ name: `${from.name} (narrow)` })} />,
};

function RangeWrapper({ initial, selectedIndex, min, max, ...rest }: WrapperProps) {
  const [edited, setEdited] = useEdited(initial, min, max, rest.scale);
  const [selected, setSelected] = useSeeded(selectedIndex ?? null);
  return (
    <BandEditor<Slice>
      renderBand={(band) => band.data.name}
      bandLabel={(band) => band.data.name}
      {...rest}
      value={edited.bands}
      min={edited.min}
      max={edited.max}
      onChange={(bands) => setEdited({ ...edited, bands })}
      onRangeChange={(min, max, bands) => setEdited({ min, max, bands })}
      selectedIndex={selected}
      onSelectionChange={setSelected}
    />
  );
}

export const RescaleTheRange: Story = {
  args: {
    limits: [1 / 256, 1],
    label:
      'Drag either end of the strip to rescale the whole sequence; pull past the track and the axis squeezes to fit. Right-click a band, or select it and press l, to lock it: a locked band is hatched and holds its length while the rest stretch.',
  },
  render: (args) => <RangeWrapper {...args} initial={[FOUR[0], FOUR[1], { ...FOUR[2], locked: true }, FOUR[3]]} />,
};

const RARITY = rarityTones();
const SAMPLES = [0.12, 0.4, 0.62, 0.8, 0.95];

/** `data-tone` rules colored from the ramp itself, so the stylesheet and the tones can't disagree. */
function toneSheet(tones: Tones): string {
  return tones.stops.map(({ data }) => `.${s.tones} [data-tone="${data.name}"] { color: ${data.color}; }`).join('\n');
}

function TonesWrapper({ label }: { label?: ReactNode }) {
  const [stops, setStops] = useState<Band<Tone>[]>(() => [...RARITY.stops]);
  const display = withTones(percent(), { ...RARITY, stops });
  return (
    <div className={s.tones}>
      <style>{toneSheet(RARITY)}</style>
      <BandEditor<Tone>
        label={label}
        min={0}
        max={1}
        scale="linear"
        display={percent()}
        value={stops}
        onChange={setStops}
        renderBand={(band) => <span data-tone={band.data.name}>{band.data.name}</span>}
        bandLabel={(band) => band.data.name ?? ''}
      />
      <p className={s.samples}>
        {SAMPLES.map((v) => {
          const shown = present(v, display);
          return <data key={v} value={v} data-tone={shown.tone?.name}>{shown.text}</data>;
        })}
      </p>
    </div>
  );
}

export const EditATonesRamp: Story = {
  args: { label: 'A rarity ramp from `rarityTones()`: drag a seam and the sample scores below change tone.' },
  // The ramp is a fixed 0…1 percent scale, so the controls that would move it are not offered.
  argTypes: {
    min: { table: { disable: true } },
    max: { table: { disable: true } },
    scale: { table: { disable: true } },
    snap: { table: { disable: true } },
    ticks: { table: { disable: true } },
    display: { table: { disable: true } },
  },
  render: (args) => <TonesWrapper label={args.label} />,
};

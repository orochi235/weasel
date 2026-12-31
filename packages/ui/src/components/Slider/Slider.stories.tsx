import { useState } from 'react';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { useArgs } from '@weasel-js/forge/preview-api';
import { sameList } from '@weasel-js/react';
import { endlessAt, withInfinity, unit } from '@weasel-js/quantity';
import { Along } from '@weasel-js/ui/components/Along';
import { logScale } from '@weasel-js/scale';
import { Slider, type Thumb } from '@weasel-js/ui/components/Slider';
import { Button } from '@weasel-js/ui/components/Button';
import { paintGradientTrack } from '@weasel-js/ui/paint-gradient-track';
import { oklchDegToHex } from '@weasel-js/paint';
import st from './Slider.stories.module.css';
import { clamp, lerp, trimNumber } from '@weasel-js/geom';
import { attract } from '@weasel-js/ui-input';
import { useScale, useSpan } from './useSpan';

const meta: Meta<typeof Slider> = {
  title: 'ui/Slider',
  component: Slider,
  args: {
    min: 0,
    max: 1,
    step: 0.01,
    constraint: 'free',
    trackHeight: 8,
    readoutPlacement: 'inline-after',
    allowShiftAll: false,
    'aria-label': 'slider',
  } as never,
  argTypes: {
    min: { control: { type: 'number' } },
    max: { control: { type: 'number' } },
    step: { control: { type: 'range', min: 0.001, max: 0.5, step: 0.001 } },
    constraint: { control: 'inline-radio', options: ['free', 'ordered'] },
    trackHeight: { control: { type: 'range', min: 2, max: 40, step: 1 } },
    readoutPlacement: {
      control: 'inline-radio',
      options: ['none', 'inline-after', 'below-thumb'],
    },
    allowShiftAll: { control: 'boolean' },
    showStops: { control: 'boolean' },
    trackClick: { control: 'inline-radio', options: ['none', 'move-nearest'] },
    snap: { control: 'inline-radio', options: ['magnetic', 'strict'] },
    spacing: { control: 'inline-radio', options: ['linear', 'even'] },
    stopLabels: { control: 'inline-radio', options: ['all', 'ends', 'none'] },
    thumbFit: { control: 'inline-radio', options: ['inside', 'overhang'] },
    'aria-label': { control: 'text' },
    stops: { table: { disable: true } },
    thumbs: { table: { disable: true } },
    onInput: { table: { disable: true } },
    onChange: { table: { disable: true } },
    onAddThumb: { table: { disable: true } },
    onRemoveThumb: { table: { disable: true } },
    renderTrack: { table: { disable: true } },
    renderReadout: { table: { disable: true } },
    renderRegion: { table: { disable: true } },
    scale: { table: { disable: true } },
    className: { table: { disable: true } },
  } as never,
};

export default meta;
type Story = StoryObj<typeof Slider>;

type SliderControls = Pick<Parameters<typeof Slider>[0], 'min' | 'max' | 'constraint' | 'endless' | 'stops' | 'spacing' | 'snap' | 'scale'>;

/** `thumbs` kept to a story's controls by the slider's own rule: each inside the span the track runs over (`min`–`max`,
 *  or first usable stop to last under `spacing: 'even'`), or at infinity past an endless end; on the stop nearest along
 *  the track under `snap: 'strict'`; and in value order under `ordered`. The same list when nothing changes. */
function keptTo(thumbs: Thumb[], { constraint, endless, snap }: SliderControls, span: ReturnType<typeof useSpan>, along: (value: number) => number): Thumb[] {
  const { min: from, max: to, stops } = span;
  const lo = endlessAt(endless, -1) ? -Infinity : from;
  const hi = endlessAt(endless, 1) ? Infinity : to;
  let next = thumbs.map((t) => {
    if (!Number.isFinite(t.value) && (t.value === lo || t.value === hi)) return t;
    const inside = clamp(t.value, from, to);
    const value = snap === 'strict' && stops.length > 0 ? attract(inside, stops, Infinity, along) : inside;
    return value === t.value ? t : { ...t, value };
  });
  if (constraint === 'ordered') next = next.sort((a, b) => a.value - b.value);
  return sameList(next, thumbs) ? thumbs : next;
}

let identified = 0;
/** `thumb` with an id no other has had, so a drag and focus stay on it as the list around it changes. */
const withId = (thumb: Thumb): Thumb => ({ ...thumb, id: `thumb-${++identified}` });

/** A story's thumbs, kept to its controls as they are edited. */
function useThumbs(initial: (span: ReturnType<typeof useSpan>) => Thumb[], controls: SliderControls) {
  const span = useSpan(controls);
  const { valueToFraction } = useScale(span, controls.snap === 'strict', undefined, { scale: controls.scale });
  const [thumbs, setThumbs] = useState<Thumb[]>(() => initial(span).map(withId));
  const next = keptTo(thumbs, controls, span, valueToFraction);
  if (next !== thumbs) setThumbs(next);
  return [next, setThumbs, span] as const;
}

function linearDomainOf(min: number, max: number): { min: number; max: number } {
  const low = Number.isFinite(min) ? min : 0;
  const high = Number.isFinite(max) ? max : 1;
  if (low !== high) return { min: Math.min(low, high), max: Math.max(low, high) };
  const span = Math.max(1, Math.abs(low) * Number.EPSILON);
  return low >= 0 ? { min: low - span, max: low } : { min: low, max: low + span };
}

function Wrapper({ initial, ...rest }: { initial: Thumb[] } & Omit<Parameters<typeof Slider>[0], 'thumbs' | 'onInput'>) {
  const args = { ...rest, ...linearDomainOf(rest.min, rest.max) };
  const [thumbs, setThumbs] = useThumbs(() => initial, args);
  return <Slider {...args} thumbs={thumbs} onInput={setThumbs} />;
}

export const Single: Story = {
  render: (args) => <Wrapper {...args} initial={[{ value: 0.4 }]} />,
};

export const Pair: Story = {
  args: { constraint: 'ordered' },
  render: (args) => <Wrapper {...args} initial={[{ value: 0.25 }, { value: 0.75 }]} />,
};

export const ThreeStops: Story = {
  render: (args) => (
    <Wrapper
      {...args}
      initial={[
        { value: 0, label: 'A' },
        { value: 0.5, label: 'B' },
        { value: 1, label: 'C' },
      ]}
    />
  ),
};

/** Stops are attractors: a drag within a few pixels of one lands on it, and
 *  the arrow keys move stop to stop. `step` still quantizes in between. */
export const SnapsToStops: Story = {
  args: { step: 0.01, stops: [0, 0.25, 0.5, 0.75, 1], readoutPlacement: 'below-thumb' },
  render: (args) => <Wrapper {...args} initial={[{ value: 0.32 }]} />,
};

/** A dot-thumbed slider on the row tokens, with its values below the thumbs. The readout row takes
 *  the text's height whatever the thumb's size, so a small thumb leaves no gap under it. */
export const DotWithReadoutsBelow: Story = {
  args: { thumbShape: 'dot', trackHeight: 'var(--wzl-slider-track-h)', thumbSize: 'var(--wzl-slider-thumb-size)', readoutPlacement: 'below-thumb', step: 0.01 },
  argTypes: { trackHeight: { table: { disable: true } } } as never,
  render: (args) => <Wrapper {...args} initial={[{ value: 0.32 }, { value: 0.75 }]} />,
};

/** The top stop stands for infinity: a thumb there reports `Infinity`, and
 *  the readout shows the display's word for it. */
export const EndlessEnd: Story = {
  args: { min: 0, max: 5000, step: 50, endless: 'max', display: withInfinity(unit('ms'), 'never') },
  argTypes: { step: { control: { type: 'range', min: 1, max: 500, step: 1 } } } as never,
  render: (args) => <Wrapper {...args} initial={[{ value: Infinity }]} />,
};

/** The marks are the stops. Turning them off leaves the same snapping with
 *  nothing on screen to explain it — only worth it when the track's own paint
 *  already reads as the stops. */
export const StopsWithoutMarks: Story = {
  args: { step: 0.01, stops: [0, 0.25, 0.5, 0.75, 1], showStops: false, readoutPlacement: 'below-thumb' },
  render: (args) => <Wrapper {...args} initial={[{ value: 0.32 }]} />,
};

/** Hides the Thumb shape control where every thumb names its own shape, which wins over it. */
const OWN_SHAPES = { thumbShape: { table: { disable: true } } } as never;

const RATE_STOPS = [0.25, 0.5, 1, 2, 4].map(r => ({ value: r, label: `${r}×` }));

/** Evenly spaced, labeled rate stops that attract without confining: the
 *  thumb can rest at 1.3× between them. */
export const EvenMagneticStops: Story = {
  args: {
    min: 0.25,
    max: 4,
    step: 0.05,
    stops: RATE_STOPS,
    spacing: 'even',
    trackClick: 'move-nearest',
    readoutPlacement: 'inline-after',
  },
  render: (args) => <Wrapper {...args} initial={[{ value: 1.3 }]} />,
};

/** The same stops as detents: every drag and press lands on one. */
export const EvenStrictStops: Story = {
  args: { ...EvenMagneticStops.args, snap: 'strict' },
  render: (args) => <Wrapper {...args} initial={[{ value: 1 }]} />,
};

/** Strict snapping on a linear track: the detents sit where their values fall,
 *  which crowds a geometric list — `spacing: 'even'` is the answer to that. */
export const StrictStopsLinearSpacing: Story = {
  args: { ...EvenMagneticStops.args, spacing: 'linear', snap: 'strict' },
  render: (args) => <Wrapper {...args} initial={[{ value: 1 }]} />,
};

const MIX_STOPS = [
  { value: 0, label: 'None' },
  { value: 0.25 },
  { value: 0.5, label: 'Half' },
  { value: 0.75 },
  { value: 1, label: 'Full' },
];

/** Labels are per stop: a stop with no label of its own still marks the track
 *  and still attracts. */
export const LabeledAndBareStops: Story = {
  args: { step: 0.01, stops: MIX_STOPS, readoutPlacement: 'none' },
  render: (args) => <Wrapper {...args} initial={[{ value: 0.32 }]} />,
};

/** `stopLabels: 'ends'` keeps the extent of the range readable without a label
 *  under every mark. The end labels sit inside the track so a wide one cannot
 *  spill past the control. */
export const EndStopLabelsOnly: Story = {
  args: { ...EvenMagneticStops.args, stopLabels: 'ends' },
  render: (args) => <Wrapper {...args} initial={[{ value: 1.3 }]} />,
};

/** `stopLabels: 'none'` drops the row, leaving the marks to speak for
 *  themselves — what a tight control row wants. */
export const NoStopLabels: Story = {
  args: { ...EvenMagneticStops.args, stopLabels: 'none' },
  render: (args) => <Wrapper {...args} initial={[{ value: 1.3 }]} />,
};

/** Labels under a multi-thumb track. A label highlights while a thumb rests on
 *  its stop. */
export const LabeledStopsWithTwoThumbs: Story = {
  args: { ...EvenMagneticStops.args, constraint: 'ordered', readoutPlacement: 'none' },
  render: (args) => <Wrapper {...args} initial={[{ value: 0.5 }, { value: 2 }]} />,
};

/** A press on bare track sends the nearest thumb there and keeps dragging.
 *  Off by default, since on a multi-thumb editor it would yank a stop the
 *  user was not aiming at. */
export const TrackClickMovesNearest: Story = {
  args: { step: 0.01, trackClick: 'move-nearest', readoutPlacement: 'below-thumb' },
  render: (args) => <Wrapper {...args} initial={[{ value: 0.25 }, { value: 0.75 }]} />,
};

export const HueGradientTrack: Story = {
  args: { step: 0.001, trackHeight: 20 },
  argTypes: OWN_SHAPES,
  render: (args) => (
    <Wrapper
      {...args}
      initial={[{ value: 0.5, shape: 'notched' }]}
      renderTrack={paintGradientTrack({
        gradient: (t) => oklchDegToHex(0.7, 0.18, t * 360),
        samples: 24,
      })}
    />
  ),
};

/** `thumbFit` side by side, thumbs at both ends. `'inside'` (the default)
 *  pads the track by half a thumb at each end, so an end thumb sits flush with
 *  the edge and the ramp runs between the two thumb centers; `'overhang'` runs
 *  the ramp edge to edge and hangs an end thumb half over it. */
export const ThumbFit: Story = {
  args: { step: 0.001, trackHeight: 20, readoutPlacement: 'none' },
  // Both settings are always shown, one per slider.
  argTypes: { thumbFit: { table: { disable: true } } } as never,
  render: (args) => {
    const hue = paintGradientTrack({ gradient: (t) => oklchDegToHex(0.7, 0.18, t * 360), samples: 24 });
    const { min, max } = linearDomainOf(args.min, args.max);
    const domain = `${min}–${max}`;
    const ends: Thumb[] = [{ value: min }, { value: lerp(min, max, 0.5) }, { value: max }];
    return (
      <div className={st.stack}>
        <Wrapper key={`inside-${domain}`} {...args} aria-label={`${args['aria-label']} (inside)`} thumbFit="inside" initial={ends} renderTrack={hue} />
        <Wrapper key={`overhang-${domain}`} {...args} aria-label={`${args['aria-label']} (overhang)`} thumbFit="overhang" initial={ends} renderTrack={hue} />
      </div>
    );
  },
};

function ActiveRangeHatchStory({ args: controls }: { args: Omit<Parameters<typeof Slider>[0], 'thumbs' | 'onInput' | 'renderTrack'> }) {
  const args = { ...controls, ...linearDomainOf(controls.min, controls.max) };
  const [thumbs, setThumbs] = useThumbs(() => [
    { value: 0.3, shape: 'notched' },
    { value: 0.75, shape: 'notched' },
  ], args);
  const activeRange: [number, number] = [thumbs[0].value, thumbs[1].value];
  return (
    <Slider
      {...args}
      thumbs={thumbs}
      onInput={setThumbs}
      renderTrack={paintGradientTrack({
        gradient: (t) => oklchDegToHex(0.7, 0.18, t * 360),
        samples: 24,
        activeRange,
      })}
    />
  );
}

export const ActiveRangeHatch: Story = {
  args: { step: 0.001, trackHeight: 20, constraint: 'ordered' },
  argTypes: OWN_SHAPES,
  render: (args) => <ActiveRangeHatchStory args={args} />,
};

/** A log scale's domain from the Min and Max controls: both above zero, Max above Min. */
function logDomainOf(min: number, max: number): { min: number; max: number } {
  const lo = Number.isFinite(min) && min > 0 ? min : 1;
  return { min: lo, max: Number.isFinite(max) && max > lo ? max : lo * 1000 };
}

/** A positive `value` in a domain `span` wide, to enough places to tell it from its neighbors. An endless end's is infinite. */
function regionEdge(value: number, span: number): string {
  if (!Number.isFinite(value)) return value > 0 ? '∞' : '−∞';
  return trimNumber(value, 2 - Math.floor(Math.log10(Math.min(value, span))));
}

/** Regions between ordered thumbs on a log track: drag the middle one to carry both of its thumbs. */
export const RegionsOnALogScale: Story = {
  args: { min: 1, max: 1000, step: 0, constraint: 'ordered', trackHeight: 28, regionDrag: true, readoutPlacement: 'below-thumb' } as never,
  // Regions run between neighbors in list order, so thumbs free to cross would turn the middle one inside out.
  argTypes: { constraint: { table: { disable: true } }, step: { control: { type: 'range', min: 0, max: 100, step: 1 } } } as never,
  render: (args) => {
    const domain = logDomainOf(args.min, args.max);
    // A third and two thirds of the way along the track (10 and 100 on 1–1000), placed again when the domain changes.
    const along = (k: number) => Number((domain.min * (domain.max / domain.min) ** k).toPrecision(12));
    return (
      <Wrapper
        key={`${domain.min}–${domain.max}`}
        {...args}
        {...domain}
        scale={logScale}
        initial={[{ value: along(1 / 3) }, { value: along(2 / 3) }]}
        renderRegion={({ index, from, to }) => (
          // Only a region between two thumbs drags; the two outer ones are held by the track's ends.
          <span className={index === 1 ? `${st.region} ${st.draggable}` : st.region}>{`${regionEdge(from, domain.max - domain.min)}–${regionEdge(to, domain.max - domain.min)}`}</span>
        )}
      />
    );
  },
};

export const NotchedThumbs: Story = {
  argTypes: OWN_SHAPES,
  render: (args) => (
    <Wrapper
      {...args}
      initial={[{ value: 0.2, shape: 'notched' }, { value: 0.8, shape: 'notched' }]}
    />
  ),
};

const ZOOM_STOPS = [2, 4, 8, 16].map((v) => ({ value: v, label: `${v}×` }));

type CurvedStoryArgs = Omit<Parameters<typeof Slider>[0], 'thumbs' | 'onInput' | 'renderTrack'>;

/** What each curved story draws fixes its min and max, so their controls are hidden there. */
const FIXED_DOMAIN = { min: { table: { disable: true } }, max: { table: { disable: true } } };

function ZoomAlongALensRimStory({ args }: { args: CurvedStoryArgs }) {
  const [thumbs, setThumbs] = useThumbs(() => [{ value: 4 }], args);
  return (
    <div className={st.lens}>
      <Along arc={{ start: 240, end: 120, direction: 'ccw', inset: 16 }}>
        <Slider {...args} renderReadout={(t) => `${t.value}×`} thumbs={thumbs} onInput={setThumbs} />
      </Along>
    </div>
  );
}

/** A lens's zoom along its bottom rim: detents at 2×, 4×, 8× and 16×, the labels hanging outside the circle. */
export const ZoomAlongALensRim: Story = {
  args: { min: 2, max: 16, stops: ZOOM_STOPS, spacing: 'even', snap: 'strict', readoutPlacement: 'below-thumb', trackHeight: undefined },
  argTypes: { ...FIXED_DOMAIN, trackHeight: { table: { disable: true } } } as never,
  render: (args) => <ZoomAlongALensRimStory args={args} />,
};

function HueAlongADialStory({ args }: { args: CurvedStoryArgs }) {
  const [thumbs, setThumbs] = useThumbs(() => [{ value: 0.2 }, { value: 0.65 }], args);
  const hue = paintGradientTrack({ gradient: (t) => oklchDegToHex(0.7, 0.18, t * 360), samples: 24, activeRange: [thumbs[0]!.value, thumbs[1]!.value] });
  return (
    <div className={st.lens}>
      <Along arc={{ start: 225, end: 135, inset: 16 }}>
        <Slider {...args} renderTrack={hue} thumbs={thumbs} onInput={setThumbs} />
      </Along>
    </div>
  );
}

/** A hue ramp round three quarters of a dial, hatched outside the two thumbs. */
export const HueAlongADial: Story = {
  args: { min: 0, max: 1, step: 0.01, constraint: 'ordered', trackHeight: 14 },
  argTypes: FIXED_DOMAIN,
  render: (args) => <HueAlongADialStory args={args} />,
};

/** In a right-to-left locale the values run from the right end, straight or curved, and ArrowRight steps down. */
export const RightToLeft: Story = {
  args: { min: 2, max: 16, stops: ZOOM_STOPS, spacing: 'even', snap: 'strict', readoutPlacement: 'below-thumb', trackHeight: undefined },
  argTypes: { ...FIXED_DOMAIN, trackHeight: { table: { disable: true } } } as never,
  render: (args) => (
    <div dir="rtl">
      <Wrapper {...args} aria-label={`${args['aria-label']} (straight)`} renderReadout={(t) => `${t.value}×`} initial={[{ value: 4 }]} />
      <ZoomAlongALensRimStory args={{ ...args, 'aria-label': `${args['aria-label']} (curved)` }} />
    </div>
  ),
};

function evenlySpacedThumbs(n: number, min: number, max: number): Thumb[] {
  if (n <= 1) return [{ value: (min + max) / 2 }];
  return Array.from({ length: n }, (_, i) => ({ value: lerp(min, max, i / (n - 1)) }));
}

/** `thumbs` with one more, halfway across the widest gap between neighboring finite values or a value and an end, and
 *  placed in the list before the first thumb above it, so a list in value order stays in value order. A thumb at an
 *  endless end bounds no gap: its midpoint with anything is infinite. */
function withThumbInWidestGap(thumbs: readonly Thumb[], min: number, max: number): Thumb[] {
  const edges = [min, ...thumbs.map((t) => t.value).filter(Number.isFinite).sort((a, b) => a - b), max];
  let at = 0;
  for (let i = 1; i < edges.length - 1; i++) if (edges[i + 1]! - edges[i]! > edges[at + 1]! - edges[at]!) at = i;
  const value = (edges[at]! + edges[at + 1]!) / 2;
  const before = thumbs.findIndex((t) => t.value > value);
  const i = before < 0 ? thumbs.length : before;
  return [...thumbs.slice(0, i), withId({ value }), ...thumbs.slice(i)];
}

/** `count` of `thumbs`, added in the widest gaps or removed from the end, so dragging during a count change doesn't yank a
 *  different thumb. */
function countedTo(thumbs: Thumb[], count: number, min: number, max: number): Thumb[] {
  let next = thumbs;
  while (next.length < count) next = withThumbInWidestGap(next, min, max);
  return next.length > count ? next.slice(0, count) : next;
}

function PlaygroundView({
  thumbCount,
  setCount,
  ...controls
}: {
  thumbCount: number;
  setCount: (n: number) => void;
} & Omit<Parameters<typeof Slider>[0], 'thumbs' | 'onInput'>) {
  const sliderArgs = { ...controls, ...linearDomainOf(controls.min, controls.max) };
  const [kept, setThumbs, span] = useThumbs(({ min, max }) => evenlySpacedThumbs(thumbCount, min, max), sliderArgs);
  const thumbs = countedTo(kept, thumbCount, span.min, span.max);
  if (thumbs !== kept) setThumbs(thumbs);
  return (
    <div className={st.stack}>
      <Slider {...sliderArgs} thumbs={thumbs} onInput={setThumbs} />
      <div className={st.controls}>
        <Button size="sm" disabled={thumbCount <= 1} onClick={() => setCount(thumbCount - 1)}>− Remove</Button>
        <Button size="sm" disabled={thumbCount >= 8} onClick={() => setCount(thumbCount + 1)}>+ Add</Button>
        <span>{thumbs.length} thumb{thumbs.length === 1 ? '' : 's'}</span>
      </div>
    </div>
  );
}

export const Playground: Story = {
  // `thumbCount` is the Playground's own arg, not a Slider prop.
  args: { trackHeight: 12, readoutPlacement: 'below-thumb', thumbCount: 3 } as never,
  argTypes: {
    thumbCount: {
      name: 'Thumb count',
      description: 'How many thumbs the slider starts with.',
      control: { type: 'range', min: 1, max: 8, step: 1 },
    },
  } as never,
  render: (args) => {
    const [, updateArgs] = useArgs();
    const { thumbCount, ...sliderArgs } = args as unknown as { thumbCount: number } & Omit<
      Parameters<typeof Slider>[0],
      'thumbs' | 'onInput'
    >;
    return (
      <PlaygroundView
        {...sliderArgs}
        thumbCount={thumbCount ?? 3}
        setCount={(n) => updateArgs({ thumbCount: Math.max(1, Math.min(8, n)) })}
      />
    );
  },
};

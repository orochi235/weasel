import { ANGLE_RADIANS } from '@weasel-js/core';
import type { Meta, StoryObj } from '@weasel-js/forge';
import { DEG_TO_RAD } from '@weasel-js/geom';
import { f, resolveConfigSchema, withConfigValueAt } from '@weasel-js/labkit/config';
import { ControlPanel, type ControlPanelProps } from '@weasel-js/labkit/controls';
import {
  type PrefGroup,
  type PrefNumberUnit,
  type PrefValueBase,
  prefUnit,
} from '@weasel-js/prefs';
import { compact } from '@weasel-js/quantity';
import { UnitField } from '@weasel-js/ui/components/NumberField';
import type { LeafContext } from '@weasel-js/ui/components/PrefsSource';
import { PropertyRow } from '@weasel-js/ui/components/Properties';
import { useState } from 'react';
import type { ConfigRule, ConfigSchema } from '../config/types';
import '../frames.stories.less';

const meta: Meta<typeof ControlPanel> = {
  title: 'labkit/Controls/ControlPanel',
  component: ControlPanel,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof ControlPanel>;

const everyKind = f.schema({
  frequency: f.number(2).range(0.1, 10).step(0.1),
  amplitude: f.number(0.5).range(0, 1).step(0.05),
  showGrid: f.boolean(true),
  wave: f.enum('sine', [
    { value: 'sine', label: 'Sine' },
    { value: 'square', label: 'Square' },
    { value: 'triangle', label: 'Triangle' },
  ]),
  samples: f.number(256).range(16, 4096).step(16).input(),
  title: f.string('My experiment').placeholder('Title…'),
  tint: f.color('#3a86ff'),
});

function Harness({
  built,
  ...args
}: Partial<ControlPanelProps<Record<string, unknown>>> & {
  built: ConfigSchema<Record<string, unknown>>;
}) {
  const schema = resolveConfigSchema(built, []);
  const [config, setConfig] = useState<Record<string, unknown>>(built.defaults());
  return (
    <ControlPanel
      {...args}
      schema={schema}
      config={config}
      setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
    />
  );
}

export const Default: Story = {
  render: (args) => <Harness {...args} built={everyKind} />,
};

export const Minimal: Story = {
  render: (args) => (
    <Harness
      {...args}
      built={f.schema({ speed: f.number(5).range(0, 10), enabled: f.boolean(true) })}
    />
  ),
};

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    vector2: PrefValueBase<'vector2', { x: number; y: number }>;
  }
}

const sectioned = f.schema({
  showGrid: f.boolean(true),
  cellSize: f.number(20).range(5, 80).step(5).label('Grid spacing'),
  seed: f.number(1).section('Advanced'),
  jitter: f.number(0).range(0, 1).step(0.05).section('Advanced'),
  label: f.string('untitled').section('Advanced').placeholder('name this run'),
  offset: f.custom('vector2', { x: 0, y: 0 }).section('Advanced').label('Offset'),
});

function SchemaHarness({
  rules = [],
  ...args
}: Partial<ControlPanelProps<Record<string, unknown>>> & {
  rules?: readonly ConfigRule[];
}) {
  const schema = resolveConfigSchema(sectioned, rules);
  const [config, setConfig] = useState<Record<string, unknown>>(sectioned.defaults());
  return (
    <ControlPanel
      {...args}
      schema={schema}
      config={config}
      setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
    />
  );
}

/** Sections, and a kind no control is registered for — the placeholder names
 *  the gap rather than dropping the row. */
export const Sections: Story = {
  render: (args) => <SchemaHarness {...args} />,
};

const detents = f.schema({
  level: f.number(0.04).range(-0.12, 0.12).step(0.001).suffix('em').stops([0]),
  wallDepth: f
    .number(0.3)
    .range(0, 1)
    .step(0.01)
    .unit({ suffix: '%', scale: 0.01, places: 0 })
    .stops([0.5]),
});

function StopsHarness(args: Partial<ControlPanelProps<Record<string, unknown>>>) {
  const schema = resolveConfigSchema(detents);
  const [config, setConfig] = useState<Record<string, unknown>>(detents.defaults());
  const [writes, setWrites] = useState(0);
  const draft = (path: string, value: unknown) =>
    setConfig((prev) => withConfigValueAt(prev, path, value));
  return (
    <>
      <ControlPanel
        {...args}
        schema={schema}
        config={config}
        draftConfig={draft}
        setConfig={(path, value) => {
          draft(path, value);
          setWrites((n) => n + 1);
        }}
      />
      <output>setConfig calls: {writes}</output>
    </>
  );
}

/** Stops on a schema slider, declared in the stored unit. The drag drafts
 *  through `draftConfig` and writes `setConfig` once, on release: the count
 *  below is one per drag. */
export const Stops: Story = {
  render: (args) => <StopsHarness {...args} />,
};

/** The same schema with a control supplied for `vector2`: two of the kit's number fields in one row, each named for its
 *  coordinate. They keep what is typed as a draft until it reads as a number, and the panel's hold reaches them. */
export const CustomControl: Story = {
  render: (args) => (
    <SchemaHarness
      {...args}
      renderers={{
        vector2: ({ pref, value, setValue, disabled }: LeafContext) => {
          const v = value as { x: number; y: number };
          const name = (pref as { name: string }).name;
          return (
            <PropertyRow label={name} group disabled={disabled}>
              <UnitField
                aria-label={`${name} X`}
                value={v.x}
                onChange={(x) => setValue({ ...v, x })}
              />
              <UnitField
                aria-label={`${name} Y`}
                value={v.y}
                onChange={(y) => setValue({ ...v, y })}
              />
            </PropertyRow>
          );
        },
      }}
    />
  ),
};

const described = f.schema({
  frequency: f
    .number(2)
    .range(0.1, 10)
    .step(0.1)
    .describe('Cycles per second the oscillator runs at.'),
  amplitude: f.number(0.5).range(0, 1).step(0.05),
  showGrid: f.boolean(true).describe('Draw the alignment grid behind the plot.'),
  wave: f
    .enum('sine', [
      { value: 'sine', label: 'Sine' },
      { value: 'square', label: 'Square' },
    ])
    .describe('Waveform the generator emits.'),
  title: f.string('My experiment'),
  tint: f.color('#3a86ff').describe('Plot line color.'),
});

/** A leaf with a `describe(...)` shows the text in a tooltip off its label;
 *  leaves without one stay bare. */
export const Described: Story = {
  render: (args) => {
    const schema = resolveConfigSchema(described, []);
    const [config, setConfig] = useState<Record<string, unknown>>(described.defaults());
    return (
      <ControlPanel
        {...args}
        schema={schema}
        config={config}
        setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
      />
    );
  },
};

const conditional = f.schema({
  showGrid: f.boolean(true),
  cellSize: f.number(20).range(5, 80).step(5).label('Grid spacing').showIf({ path: 'showGrid' }),
  // What a condition cannot say stays a function: this one does arithmetic.
  fineStep: f
    .number(1)
    .label('Fine step')
    .showIf((c) => c.showGrid === true && (c.cellSize as number) % 10 === 0),
});

/** `showIf` hides the row while the value stays in config. Toggle the
 *  checkbox to watch the slider come and go: its condition is data,
 *  `{ path: 'showGrid' }`, which the resolved schema carries. "Fine step"
 *  takes a function, and shows only at a spacing that is a multiple of ten. */
export const Conditional: Story = {
  render: (args) => {
    const schema = resolveConfigSchema(conditional, []);
    const [config, setConfig] = useState<Record<string, unknown>>(conditional.defaults());
    return (
      <ControlPanel
        {...args}
        schema={schema}
        config={config}
        setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
      />
    );
  },
};

const gated = f.schema({
  snap: f.boolean(false).label('Snap'),
  tolerance: f.number(6).range(1, 24).slider().label('Tolerance').enableIf({ path: 'snap' }),
  target: f.enum('grid', ['grid', 'guides']).label('Snap to').enableIf({ path: 'snap' }),
  guides: f
    .group({
      color: f.color('#3a86ff').label('Color'),
      smart: f.boolean(true).label('Smart guides'),
    })
    .label('Guides')
    .enableIf((c) => c.snap === true && c.target === 'guides'),
});

/** `enableIf` keeps a row drawn and disables its control. With Snap off,
 *  Tolerance and Snap to take no input; the Guides group, whose condition is a
 *  function, enables every row under it only while snapping to guides. */
export const EnableIf: Story = {
  render: (args) => {
    const schema = resolveConfigSchema(gated, []);
    const [config, setConfig] = useState<Record<string, unknown>>(gated.defaults());
    return (
      <ControlPanel
        {...args}
        schema={schema}
        config={config}
        setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
      />
    );
  },
};

const nested = f.schema({
  showGrid: f.boolean(true),
  grid: f
    .group({
      size: f.number(20).range(5, 80).step(5).label('Cell size'),
      color: f.color('#3a86ff'),
    })
    .describe('Written at config.grid.size and config.grid.color.'),
  export: f.group({
    format: f.enum('png', ['png', 'svg']),
    scale: f.number(2).range(1, 4).step(1),
  }),
});

/** `f.group` nests the value as well as the heading: these rows write to
 *  `grid.size` and `export.scale`, not to `size` and `scale`. */
export const Nested: Story = {
  render: (args) => {
    const schema = resolveConfigSchema(nested, []);
    const [config, setConfig] = useState<Record<string, unknown>>(nested.defaults());
    return (
      <>
        <ControlPanel
          {...args}
          schema={schema}
          config={config}
          setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
        />
        <pre>{JSON.stringify(config, null, 2)}</pre>
      </>
    );
  },
};

const degrees = prefUnit(ANGLE_RADIANS, 'deg', { places: 1 });

const presentation = f.schema({
  x: f.number(120).label('X').pair({ with: 'y', label: 'Offset' }),
  y: f.number(-40).label('Y'),
  spin: f
    .number(Math.PI / 4)
    .range(0, Math.PI * 2)
    .unit(degrees)
    .label('Rotation'),
  nudge: f
    .number(1 * DEG_TO_RAD)
    .input()
    .unit(degrees)
    .label('Nudge'),
  tint: f.color('#3a86ffcc').alpha().label('Tint'),
  opaque: f.color('#3a86ff').label('Grid'),
});

/** The three presentation fields a leaf can declare: `pair` puts `X` and `Y`
 *  on one row the pair names, `unit` stores radians and edits degrees, and
 *  `alpha` gives the swatch an opacity track and stores `#rrggbbaa`. The dump
 *  shows what each control actually wrote. */
export const Presentation: Story = {
  render: (args) => {
    const schema = resolveConfigSchema(presentation, []);
    const [config, setConfig] = useState<Record<string, unknown>>(presentation.defaults());
    return (
      <>
        <ControlPanel
          {...args}
          schema={schema}
          config={config}
          setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
        />
        <pre>{JSON.stringify(config, null, 2)}</pre>
      </>
    );
  },
};

const inline = f.schema({
  folderPad: f.number(1.1).range(0, 4).step(0.1).label('Folder pad'),
  glyphs: f.number(1_000_000).range(0, 2_000_000).display(compact()),
  names: f.number(60).range(0, 100),
  labels: f.number(0).range(0, 100),
  placement: f.enum('spread', ['spread', 'stack', 'ring']),
  lift: f.number(0.2).range(0, 1).step(0.05),
  opacity: f.number(0.45).range(0, 1).step(0.05),
  iconSet: f.enum('small', ['small', 'large']).label('Icon set'),
  drawAsIcons: f
    .list(['**/node_modules/**', '**/dist/**', 'package-lock.json'])
    .label('Draw as icons'),
  detail: f.number(1200).range(0, 4000).suffix('nodes'),
  showCameraRoute: f.boolean(false).switch().label('Show camera route'),
  routeColor: f.enum('sweep', ['sweep', 'depth']).label('Route color'),
  minimap: f.boolean(true).switch(),
  minimapSize: f.number(280).range(80, 600).label('Minimap size'),
  pickHud: f.boolean(true).switch().label('Pick HUD'),
  pickOutlines: f.boolean(true).switch().label('Pick outlines'),
  markOverlay: f.boolean(false).switch().label('Mark overlay'),
});

/** The shape a lab's sidebar draws: `layout="inline"` paired two to a row, in a
 *  narrow column. Every row kind meets here — slider, select, switch, text —
 *  and they have to share one base height, or the column reads as ragged. */
export const Inline: Story = {
  args: { layout: 'inline', align: 'center' },
  render: (args) => {
    const schema = resolveConfigSchema(inline, []);
    const [config, setConfig] = useState<Record<string, unknown>>(inline.defaults());
    return (
      <div className="lk-story-w360">
        <ControlPanel
          {...args}
          schema={schema}
          config={config}
          setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
        />
      </div>
    );
  },
};

const shownIn = (suffix: string): PrefNumberUnit => ({
  toDisplay: (v) => v,
  fromDisplay: (v) => v,
  suffix,
});

/** Every slider in astv's right sidebar, for sizing readouts against real ranges, steps and units. */
const sidebarSliders = f.schema({
  aimNoise: f.number(0).range(0, 0.6).step(0.02).label('Aim noise'),
  transition: f.number(600).range(0, 1200).step(50).unit(shownIn('ms')).label('Transition'),
  sweep: f.number(12).range(0, 40).step(0.5).label('Text motion'),
  beat: f.number(1600).range(400, 6000).step(100).unit(shownIn('ms')).label('Beat'),
  tourSeed: f.number(1).range(1, 99).step(1).label('Tour seed'),
  hold: f.number(1200).range(0, 4000).step(10).unit(shownIn('ms')).label('Demo hold'),
  scrollRows: f.number(3).range(1, 12).step(1).label('Lines'),
  pad: f.number(0.5).range(0, 4).step(0.25).label('Window pad'),
  folderPad: f.number(1).range(0, 4).step(0.1).label('Folder pad'),
  levels: f.number(2).range(0, 6).step(1).label('Levels'),
  glyphs: f.number(1_000_000).range(0, 2_000_000).step(2000).display(compact()).label('Glyphs'),
  names: f.number(40).range(0, 200).step(5).label('Names'),
  labels: f.number(0).range(0, 30).step(1).label('Labels'),
  text: f.number(100).range(50, 250).step(5).unit(shownIn('%')).label('Text'),
  lift: f.number(0.8).range(0, 4).step(0.1).label('Lift'),
  opacity: f.number(0.6).range(0.1, 1).step(0.05).label('Opacity'),
  detail: f.number(300).range(20, 4000).step(20).label('Nodes'),
  reachStep: f.number(600).range(200, 2000).step(100).unit(shownIn('ms')).label('Reach step'),
  width: f.number(2).range(1, 24).step(0.5).unit(shownIn('px')).label('Width'),
  minimapSize: f.number(280).range(120, 600).step(20).label('Minimap size'),
});

/** astv's sidebar sliders paired two to a row in a 300px sidebar. A label that would leave its track narrower
 *  than `--wzl-prop-track-min` puts the track and its readout under the label. */
export const SidebarSliders: Story = {
  args: { layout: 'inline', align: 'center', pack: 'pairs' },
  render: (args) => {
    const schema = resolveConfigSchema(sidebarSliders, []);
    const [config, setConfig] = useState<Record<string, unknown>>(sidebarSliders.defaults());
    return (
      <div className="lk-story-w300">
        <ControlPanel
          {...args}
          schema={schema}
          config={config}
          setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
        />
      </div>
    );
  },
};

const dialogSchema: PrefGroup = {
  name: 'Preferences',
  children: {
    view: {
      name: 'View',
      children: {
        grid: { kind: 'boolean', name: 'Show grid', description: '', default: true },
        spacing: {
          kind: 'number',
          name: 'Spacing',
          description: '',
          default: 8,
          min: 1,
          enableIf: { path: 'view.grid' },
        },
      },
    },
  },
};
const shortcuts = f.schema({ grid: f.alias('view.grid'), spacing: f.alias('view.spacing') });

/** `over`: a panel of aliases into another schema, the one a preferences dialog is drawn from. Each row is that
 *  schema's leaf, reads and writes its path in the config, and follows its conditions: Spacing is disabled
 *  while Show grid is off. */
export const AliasesIntoAnotherSchema: Story = {
  render: (args) => {
    const schema = resolveConfigSchema(shortcuts, []);
    const [config, setConfig] = useState<Record<string, unknown>>({});
    return (
      <div className="lk-story-w300">
        <ControlPanel
          {...args}
          schema={schema}
          over={dialogSchema}
          config={config}
          setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
        />
      </div>
    );
  },
};

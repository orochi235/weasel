import type { Meta, StoryObj } from '@weasel-js/forge';
import {
  configValueAt,
  f,
  isAuto,
  resolveConfigSchema,
  withConfigValueAt,
} from '@weasel-js/labkit/config';
import { ControlMatrix, type ControlMatrixColumn, ControlPanel } from '@weasel-js/labkit/controls';
import type { PrefValueBase } from '@weasel-js/prefs';
import { PropertyRow } from '@weasel-js/ui/components/Properties';
import { Select } from '@weasel-js/ui/components/Select';
import { useMemo, useState } from 'react';
import './ControlMatrix.stories.less';

const meta: Meta<typeof ControlMatrix> = {
  title: 'labkit/Controls/ControlMatrix',
  component: ControlMatrix,
  parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj<typeof ControlMatrix>;

const look = () => ({
  background: f.boolean(true).describe('Paint the box behind the primitive.'),
  fill: f.color('#2f5d8a'),
  border: f.number(1).range(0, 4).step(0.5).input().suffix('px'),
  shading: f.enum('flat', [
    { value: 'flat', label: 'Flat' },
    { value: 'soft', label: 'Soft' },
    { value: 'bevel', label: 'Bevel' },
  ]),
  glow: f.number(0).range(0, 1).step(0.05).describe('Halo strength around the primitive.'),
});

const primitives = ['window', 'page', 'slab', 'row', 'tile', 'arrow'] as const;
const LOOK_KEYS = Object.keys(look()) as (keyof ReturnType<typeof look>)[];

const config = f.schema({
  looks: f.group({
    defaults: f.group(look()),
    window: f.group(look()),
    page: f.group(look()),
    slab: f.group(look()),
    row: f.group(look()),
    tile: f.group(look()),
    // An arrow is a line: it has nothing to fill and no box behind it.
    arrow: f.group({ border: look().border, shading: look().shading, glow: look().glow }),
  }),
});

const DEFAULTS = config.defaults();

const columns: ControlMatrixColumn[] = [
  { key: 'looks.defaults', label: 'Def', title: 'Defaults' },
  { key: 'looks.window', label: 'Win', title: 'Window' },
  { key: 'looks.page', label: 'Page', title: 'Page' },
  { key: 'looks.slab', label: 'Slab', title: 'Slab' },
  { key: 'looks.row', label: 'Row', title: 'Row' },
  { key: 'looks.tile', label: 'Tile', title: 'Tile' },
  { key: 'looks.arrow', label: 'Arr', title: 'Arrow' },
];
const rows = LOOK_KEYS.map((key) => ({ key }));

/**
 * The store the consumer keeps: Defaults always, a primitive's setting only
 * once it is pinned. A missing value inherits, or with `inherit` off reads as
 * the primitive's own default.
 */
function useLooks(inherit = true) {
  const schema = useMemo(() => resolveConfigSchema(config, []), []);
  const [stored, setStored] = useState<Record<string, unknown>>(() => ({
    looks: {
      defaults: DEFAULTS.looks.defaults,
      window: { fill: '#6b3f8f', glow: 0.35 },
      arrow: { border: 2 },
    },
  }));
  const autoPaths = new Set<string>();
  let shown: Record<string, unknown> = stored;
  for (const p of primitives) {
    for (const key of LOOK_KEYS) {
      const path = `looks.${p}.${key}`;
      if (configValueAt(stored, path) !== undefined) continue;
      if (!inherit) {
        shown = withConfigValueAt(shown, path, configValueAt(DEFAULTS, path));
        continue;
      }
      autoPaths.add(path);
      shown = withConfigValueAt(shown, path, configValueAt(stored, `looks.defaults.${key}`));
    }
  }
  const setConfig = (path: string, value: unknown) =>
    setStored((prev) => withConfigValueAt(prev, path, isAuto(value) ? undefined : value));
  return { schema, shown, autoPaths, setConfig };
}

/** Six primitives and their Defaults in a 360px sidebar. Click a cell to edit
 *  it, Option-click a primitive's pinned cell to hand it back to Defaults. The
 *  Defaults column is the fallback, so its cells stay pinned. */
export const Looks: Story = {
  render: function Render(args) {
    const { schema, shown, autoPaths, setConfig } = useLooks(args.inherit !== false);
    const [focused, setFocused] = useState<string | null>(null);
    return (
      <div className="lk-control-matrix-story">
        <ControlMatrix
          {...args}
          title="Looks"
          schema={schema}
          columns={columns}
          rows={rows}
          config={shown}
          auto={autoPaths}
          setConfig={setConfig}
          onColumnClick={(c) => setFocused(c.title ?? c.label)}
        />
        {focused ? <p className="lk-control-matrix-story__note">Clicked {focused}</p> : null}
      </div>
    );
  },
};

/** The matrix under the panel it sits beside, to check the two read as one family. */
export const BesideControlPanel: Story = {
  render: function Render(args) {
    const { schema, shown, autoPaths, setConfig } = useLooks(args.inherit !== false);
    return (
      <div className="lk-control-matrix-story">
        <ControlPanel
          title="Defaults"
          schema={resolveConfigSchema(f.schema(look()), [])}
          config={configValueAt(shown, 'looks.defaults') as Record<string, unknown>}
          setConfig={(path, value) => setConfig(`looks.defaults.${path}`, value)}
        />
        <ControlMatrix
          {...args}
          title="Per primitive"
          schema={schema}
          columns={columns}
          rows={rows}
          config={shown}
          auto={autoPaths}
          setConfig={setConfig}
        />
      </div>
    );
  },
};

type Ease = { steps: number } | string;

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    ease: PrefValueBase<'ease', Ease>;
  }
}
const eases = [
  { value: 'linear', label: 'linear' },
  { value: 'easeIn', label: 'easeIn' },
  { value: 'easeOut', label: 'easeOut' },
  { value: 'steps:4', label: '4 steps' },
  { value: 'steps:8', label: '8 steps' },
];
const easeKey = (ease: Ease): string => (typeof ease === 'string' ? ease : `steps:${ease.steps}`);
const easeOf = (key: string): Ease =>
  key.startsWith('steps:') ? { steps: Number(key.slice('steps:'.length)) } : key;

const channel = () => ({
  delay: f.number(0).range(0, 1000).step(10).input().suffix('ms'),
  ease: f.custom('ease', 'linear').render((ctx) => (
    <PropertyRow label="Ease">
      <Select
        aria-label="Ease"
        selectedKey={easeKey(ctx.value as Ease)}
        options={eases}
        disabled={ctx.disabled === true}
        onSelectionChange={(key) => key !== null && ctx.setValue(easeOf(key))}
      />
    </PropertyRow>
  )),
});
const channels = ['x', 'y', 'opacity'] as const;
const timing = f.schema(Object.fromEntries(channels.map((c) => [c, f.group(channel())])));

/** A plain grid: every column its own, none inheriting. The `ease` row is a custom leaf, read through the
 *  row's summary and edited by its own `.render`. */
export const PlainGrid: Story = {
  render: function Render(args) {
    const schema = useMemo(() => resolveConfigSchema(timing, []), []);
    const [values, setValues] = useState<Record<string, unknown>>(() => ({
      x: { delay: 0, ease: 'easeOut' },
      y: { delay: 40, ease: { steps: 4 } },
      opacity: { delay: 120, ease: 'linear' },
    }));
    return (
      <div className="lk-control-matrix-story">
        <ControlMatrix
          {...args}
          title="Timing"
          inherit={false}
          schema={schema}
          columns={channels.map((c) => ({ key: c, label: c }))}
          rows={[
            { key: 'delay' },
            {
              key: 'ease',
              summary: (v) =>
                typeof v === 'string' ? v : `${(v as { steps: number }).steps} steps`,
            },
          ]}
          config={values}
          setConfig={(path, value) => setValues((prev) => withConfigValueAt(prev, path, value))}
        />
      </div>
    );
  },
};
